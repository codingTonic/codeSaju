// AI 공급자 추상화. 생성기는 이 형식만 안다(Gemini·가짜 공급자 모두 이 모양). docs/rules/03-writing.md P01·P07.

/** 공급자에 넘기는 JSON Schema(Gemini responseJsonSchema가 받는 부분집합). */
export type JsonSchema = Record<string, unknown>;

/** 추론(thinking) 깊이. 공급자가 지원하면 그만큼으로 제한하고, 생략하면 모델 기본값. */
export type ThinkingLevel = "minimal" | "low" | "medium" | "high";

export interface GenerateJsonRequest {
  system: string;
  prompt: string;
  schema: JsonSchema;
  /** 생략하면 공급자 기본 모델 */
  model?: string;
  /** 생략하면 모델 기본 추론. 영상 자막 호출은 짧은 글이라 낮춘다(4단계 실측: 추론 0~8천 토큰, 지연 5~64초) */
  thinking?: ThinkingLevel;
}

export interface Usage {
  inputTokens: number;
  outputTokens: number;
  /** 추론(thinking) 토큰 — 공급자가 알려 줄 때만 */
  thinkingTokens: number;
}

export interface GenerateJsonResult {
  /** 응답 텍스트를 JSON으로 읽은 값(``` 울타리는 벗긴 뒤). 형식 검사는 생성기가 한다. */
  json: unknown;
  /** 실제로 답한 모델(대체 모델로 넘어갔으면 그 이름) */
  model: string;
  usage: Usage;
}

export interface Provider {
  readonly name: string;
  generateJson(request: GenerateJsonRequest): Promise<GenerateJsonResult>;
}

/**
 * P07 오류 분류.
 * - busy: 한도·과부하·시간 초과가 기다려도 풀리지 않음(공급자 안에서 기다림·대체를 다 쓴 뒤)
 * - exhausted: 크레딧·하루 한도 소진(기다려도 소용없음)
 * - refused: 키·권한·모델 없음(401·403·404 — 대체 모델까지 모두)
 * - rejected: 그 요청만의 거절(400류)
 * - bad-output: 읽을 수 없는 응답(빈 응답, JSON 아님, 잘림·안전 차단)
 * busy·exhausted·refused는 작업 전체를 멈추고(halt), rejected·bad-output은 그 시도만 실패한다.
 */
export type ProviderErrorKind = "busy" | "exhausted" | "refused" | "rejected" | "bad-output";

export class ProviderError extends Error {
  readonly kind: ProviderErrorKind;
  readonly status: number | null;
  readonly model: string | null;

  constructor(
    kind: ProviderErrorKind,
    message: string,
    options: { status?: number | null; model?: string | null; cause?: unknown } = {},
  ) {
    super(message, options.cause === undefined ? undefined : { cause: options.cause });
    this.name = "ProviderError";
    this.kind = kind;
    this.status = options.status ?? null;
    this.model = options.model ?? null;
  }

  /** 작업 전체를 멈춰야 하는 오류인가(이후 요청은 예산을 쓰지 않고 바로 실패). */
  get halts(): boolean {
    return this.kind === "busy" || this.kind === "exhausted" || this.kind === "refused";
  }
}

/** 응답 텍스트 → JSON. ```json 울타리가 있으면 벗긴다(P01). 읽을 수 없으면 bad-output. */
export function parseJsonText(text: string | undefined, model: string): unknown {
  const trimmed = (text ?? "").trim();
  if (trimmed === "") throw new ProviderError("bad-output", "empty response", { model });
  const fenced = /^```(?:json)?\s*\n?([\s\S]*?)\n?```$/u.exec(trimmed);
  const body = fenced?.[1] ?? trimmed;
  try {
    return JSON.parse(body) as unknown;
  } catch (cause) {
    throw new ProviderError("bad-output", "response is not JSON", { model, cause });
  }
}
