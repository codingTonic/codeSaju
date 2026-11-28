// Gemini 공급자(@google/genai). 구조화 출력(responseJsonSchema) + P07 기다림·대체 모델.
// 키는 SDK가 헤더(x-goog-api-key)로 보낸다(URL에 넣지 않음, 04 2.1). 요청마다 store: false.
import {
  ApiError,
  type Fetch,
  type GenerateContentParameters,
  type GenerateContentResponse,
  GoogleGenAI,
  ThinkingLevel as SdkThinkingLevel,
} from "@google/genai";
import {
  type GenerateJsonRequest,
  type GenerateJsonResult,
  type Provider,
  ProviderError,
  parseJsonText,
  type ThinkingLevel,
} from "./provider.ts";

/** 실제 SDK 클라이언트 중 생성기가 쓰는 부분(테스트에서 바꿔 끼운다). */
export interface GeminiClient {
  models: { generateContent(params: GenerateContentParameters): Promise<GenerateContentResponse> };
}

export interface GeminiProviderOptions {
  apiKey: string;
  model: string;
  /** 주 모델이 없거나(404) 바쁠 때 차례로 넘어갈 모델 */
  fallbackModels?: readonly string[];
  /** 출력 상한(추론 토큰 포함). 기본 14,000(03 P07 세부) */
  maxOutputTokens?: number;
  temperature?: number;
  /** 요청 하나의 시간 제한(ms). 기본 180초 */
  timeoutMs?: number;
  /** 마지막 모델이 바쁠 때 다시 묻는 횟수. 기본 3 */
  maxBusyRetries?: number;
  /** 테스트용: 기다림 함수와 클라이언트 */
  sleep?: (ms: number) => Promise<void>;
  client?: GeminiClient;
}

export const GEMINI_DEFAULTS = {
  // 결정 P12: Flash급. 실패 시 GEMINI_FALLBACK_MODELS(기본 .env.example: 3.7 → 3.5 flash)
  model: "gemini-3.8-flash",
  maxOutputTokens: 14_000,
  temperature: 0.7,
  timeoutMs: 180_000,
  maxBusyRetries: 3,
  /** Retry-After가 없을 때(초) / 자르는 범위(초) / 전송 오류 고정 기다림(초) — P07 세부 */
  retryAfterDefault: 20,
  retryAfterMin: 2,
  retryAfterMax: 60,
  transportWait: 5,
} as const;

const BUSY_STATUS = new Set([408, 429, 500, 502, 503, 504]);

/** 요청의 추론 깊이 → SDK thinkingConfig.thinkingLevel(@google/genai 3.6 ThinkingConfig). 3.5 이후 모델은 thinkingBudget 대신 이 값을 쓴다. */
const THINKING_LEVELS: Record<ThinkingLevel, SdkThinkingLevel> = {
  minimal: SdkThinkingLevel.MINIMAL,
  low: SdkThinkingLevel.LOW,
  medium: SdkThinkingLevel.MEDIUM,
  high: SdkThinkingLevel.HIGH,
};

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** "17s" · "1.5s" → 초. 못 읽으면 null. */
function durationSeconds(text: string): number | null {
  const match = /^(\d+(?:\.\d+)?)s$/u.exec(text.trim());
  return match ? Number(match[1]) : null;
}

/** 429 본문의 RetryInfo.retryDelay(초)와 하루 한도 여부. 본문은 SDK가 JSON 문자열로 message에 담는다. */
function readQuotaBody(message: string): { retryDelay: number | null; daily: boolean } {
  const delay = /"retryDelay"\s*:\s*"([^"]+)"/u.exec(message);
  return {
    retryDelay: delay?.[1] ? durationSeconds(delay[1]) : null,
    daily: /"quotaId"\s*:\s*"[^"]*PerDay/u.test(message),
  };
}

function clampSeconds(seconds: number): number {
  return Math.min(GEMINI_DEFAULTS.retryAfterMax, Math.max(GEMINI_DEFAULTS.retryAfterMin, seconds));
}

/** Retry-After 헤더(초 또는 HTTP 날짜) → 초. */
function headerSeconds(header: string | null, now = Date.now()): number | null {
  if (!header) return null;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return seconds;
  const date = Date.parse(header);
  return Number.isNaN(date) ? null : Math.max(0, (date - now) / 1000);
}

interface Classified {
  error: ProviderError;
  /** busy일 때 다시 묻기 전 기다릴 시간(ms) */
  waitMs: number;
}

function classify(cause: unknown, model: string, retryAfterHeader: string | null): Classified {
  if (cause instanceof ProviderError) return { error: cause, waitMs: 0 };
  if (cause instanceof ApiError) {
    const status = cause.status;
    if (status === 429) {
      const quota = readQuotaBody(cause.message);
      if (quota.daily) {
        return {
          error: new ProviderError("exhausted", "daily quota exhausted", { status, model, cause }),
          waitMs: 0,
        };
      }
      const seconds =
        headerSeconds(retryAfterHeader) ?? quota.retryDelay ?? GEMINI_DEFAULTS.retryAfterDefault;
      return {
        error: new ProviderError("busy", "rate limited", { status, model, cause }),
        waitMs: clampSeconds(seconds) * 1000,
      };
    }
    if (BUSY_STATUS.has(status)) {
      const seconds = headerSeconds(retryAfterHeader) ?? GEMINI_DEFAULTS.retryAfterDefault;
      return {
        error: new ProviderError("busy", `server busy (${status})`, { status, model, cause }),
        waitMs: clampSeconds(seconds) * 1000,
      };
    }
    if (status === 401 || status === 403 || status === 404) {
      return {
        error: new ProviderError("refused", `refused (${status})`, { status, model, cause }),
        waitMs: 0,
      };
    }
    return {
      error: new ProviderError("rejected", `rejected (${status})`, { status, model, cause }),
      waitMs: 0,
    };
  }
  // 전송 오류(시간 초과·연결 실패): Retry-After가 없으므로 고정 기다림.
  const name = cause instanceof Error ? cause.name : "";
  if (name === "AbortError" || name === "TimeoutError" || cause instanceof TypeError) {
    return {
      error: new ProviderError("busy", `transport error (${name})`, { model, cause }),
      waitMs: GEMINI_DEFAULTS.transportWait * 1000,
    };
  }
  return { error: new ProviderError("rejected", "unexpected provider error", { model, cause }), waitMs: 0 };
}

function readResponse(response: GenerateContentResponse, model: string): GenerateJsonResult {
  const blocked = response.promptFeedback?.blockReason;
  if (blocked) throw new ProviderError("bad-output", `prompt blocked (${blocked})`, { model });
  const finish = response.candidates?.[0]?.finishReason;
  if (finish && finish !== "STOP")
    throw new ProviderError("bad-output", `finish reason ${finish}`, { model });
  const usage = response.usageMetadata;
  return {
    json: parseJsonText(response.text, model),
    model: response.modelVersion ?? model,
    usage: {
      inputTokens: usage?.promptTokenCount ?? 0,
      outputTokens: usage?.candidatesTokenCount ?? 0,
      thinkingTokens: usage?.thoughtsTokenCount ?? 0,
    },
  };
}

export class GeminiProvider implements Provider {
  readonly name = "gemini";
  readonly model: string;
  readonly fallbackModels: readonly string[];
  private readonly client: GeminiClient;
  private readonly options: Required<
    Pick<GeminiProviderOptions, "maxOutputTokens" | "temperature" | "timeoutMs" | "maxBusyRetries">
  >;
  private readonly sleep: (ms: number) => Promise<void>;

  constructor(options: GeminiProviderOptions) {
    if (!options.apiKey) throw new Error("GeminiProvider: apiKey is required");
    this.model = options.model;
    this.fallbackModels = (options.fallbackModels ?? []).filter((m) => m !== options.model);
    this.client = options.client ?? new GoogleGenAI({ apiKey: options.apiKey });
    this.options = {
      maxOutputTokens: options.maxOutputTokens ?? GEMINI_DEFAULTS.maxOutputTokens,
      temperature: options.temperature ?? GEMINI_DEFAULTS.temperature,
      timeoutMs: options.timeoutMs ?? GEMINI_DEFAULTS.timeoutMs,
      maxBusyRetries: options.maxBusyRetries ?? GEMINI_DEFAULTS.maxBusyRetries,
    };
    this.sleep = options.sleep ?? defaultSleep;
  }

  /**
   * 모델을 차례로 시도한다(P07). 404는 다음 모델로, 바쁨은 다음 모델이 있으면 넘기고
   * 마지막 모델이면 Retry-After(2~60초)만큼 기다렸다 최대 maxBusyRetries번 다시 묻는다.
   * 401·403·소진·400류·깨진 응답은 바로 던진다(생성기가 멈춤/그 시도 실패로 나눈다).
   */
  async generateJson(request: GenerateJsonRequest): Promise<GenerateJsonResult> {
    const first = request.model ?? this.model;
    const models = [first, ...this.fallbackModels.filter((m) => m !== first)];
    let lastError: ProviderError | null = null;
    for (const [index, model] of models.entries()) {
      const isLast = index === models.length - 1;
      try {
        return await this.callModel(model, request, isLast ? this.options.maxBusyRetries : 0);
      } catch (cause) {
        const error = cause instanceof ProviderError ? cause : classify(cause, model, null).error;
        const movesOn = error.kind === "busy" || (error.kind === "refused" && error.status === 404);
        if (!movesOn || isLast) throw error;
        lastError = error;
      }
    }
    throw lastError ?? new ProviderError("refused", "no model configured");
  }

  private async callModel(model: string, request: GenerateJsonRequest, busyRetries: number) {
    for (let attempt = 0; ; attempt++) {
      // 요청마다 따로 받은 Retry-After 헤더(동시 요청끼리 섞이지 않게 지역 변수로).
      let retryAfter: string | null = null;
      const capture: Fetch = async (input, init) => {
        const response = await fetch(input, init);
        retryAfter = response.headers.get("retry-after");
        return response;
      };
      try {
        const response = await this.client.models.generateContent({
          model,
          contents: request.prompt,
          config: {
            systemInstruction: request.system,
            responseMimeType: "application/json",
            responseJsonSchema: request.schema,
            maxOutputTokens: this.options.maxOutputTokens,
            temperature: this.options.temperature,
            store: false,
            ...(request.thinking
              ? { thinkingConfig: { thinkingLevel: THINKING_LEVELS[request.thinking] } }
              : {}),
            httpOptions: { timeout: this.options.timeoutMs, fetch: capture },
          },
        });
        return readResponse(response, model);
      } catch (cause) {
        const { error, waitMs } = classify(cause, model, retryAfter);
        if (error.kind !== "busy" || attempt >= busyRetries) throw error;
        await this.sleep(waitMs);
      }
    }
  }
}

export interface GeminiEnv {
  GEMINI_API_KEY?: string | undefined;
  GEMINI_MODEL?: string | undefined;
  GEMINI_FALLBACK_MODELS?: string | undefined;
}

/** 환경변수로 만든다. 키가 없으면 null(AI 없는 상태 — 카드만 동작, 04 3장 '키 없음'). */
export function geminiProviderFromEnv(
  env: GeminiEnv = process.env,
  overrides: Partial<GeminiProviderOptions> = {},
): GeminiProvider | null {
  const apiKey = env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  const fallbackModels = (env.GEMINI_FALLBACK_MODELS ?? "")
    .split(",")
    .map((m) => m.trim())
    .filter((m) => m.length > 0);
  return new GeminiProvider({
    apiKey,
    model: env.GEMINI_MODEL?.trim() || GEMINI_DEFAULTS.model,
    fallbackModels,
    ...overrides,
  });
}
