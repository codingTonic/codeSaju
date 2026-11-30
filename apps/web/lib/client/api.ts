// 화면 → 서버 API. 권한 값은 Authorization 헤더로만 보낸다(URL·쿼리에 넣지 않음, 결정 T17).
// 오류는 서버의 한국어 문구(ErrorResponse.error.message)를 그대로 보여 준다. 콘솔에 입력·토큰을 남기지 않는다.
import type {
  CreateReadingResponse,
  ErrorResponse,
  ReadingRequestBody,
  ReadingStateResponse,
  StartBookRequest,
} from "@paseo/contract";

export type ApiErrorCode = ErrorResponse["error"]["code"] | "network";

export class ApiError extends Error {
  override name = "ApiError";
  constructor(
    readonly status: number,
    readonly code: ApiErrorCode,
    message: string,
  ) {
    super(message);
  }
}

/** 서버가 문구를 주지 못했을 때(연결 끊김·형식이 다른 응답)의 문구. */
export const FALLBACK_MESSAGES: Record<ApiErrorCode, string> = {
  invalid: "입력을 확인해주세요.",
  budget: "이 풀이로 만들 수 있는 횟수를 모두 썼어요.",
  network: "인터넷 연결을 확인한 뒤 다시 시도해 주세요.",
  not_found: "풀이를 찾을 수 없어요. 24시간이 지나 지워졌거나 이미 지운 풀이예요.",
  rate_limited: "지금은 요청이 많아요. 잠시 뒤에 다시 시도해 주세요.",
  unavailable: "지금은 풀이를 만들 수 없어요. 잠시 뒤에 다시 시도해 주세요.",
  internal: "잠시 문제가 생겼어요. 잠시 뒤에 다시 시도해 주세요.",
};

function fallbackCode(status: number): ApiErrorCode {
  if (status === 404) return "not_found";
  if (status === 429) return "rate_limited";
  if (status === 400 || status === 422) return "invalid";
  if (status === 503) return "unavailable";
  return "internal";
}

function isErrorResponse(value: unknown): value is ErrorResponse {
  if (typeof value !== "object" || value === null) return false;
  const error = (value as { error?: unknown }).error;
  return (
    typeof error === "object" &&
    error !== null &&
    typeof (error as { code?: unknown }).code === "string" &&
    typeof (error as { message?: unknown }).message === "string"
  );
}

/** 실패 응답 → ApiError. 서버 문구가 있으면 그대로, 없으면 상태 코드로 고른 문구. */
export async function toApiError(response: Response): Promise<ApiError> {
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  if (isErrorResponse(body)) {
    return new ApiError(response.status, body.error.code, body.error.message);
  }
  const code = fallbackCode(response.status);
  return new ApiError(response.status, code, FALLBACK_MESSAGES[code]);
}

/** 오류를 화면 문구로. ApiError가 아니면 일반 문구(내부 오류 내용은 보여 주지 않는다). */
export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : FALLBACK_MESSAGES.internal;
}

export interface ApiClient {
  createReading(body: ReadingRequestBody): Promise<CreateReadingResponse>;
  getState(id: string, token: string, signal?: AbortSignal): Promise<ReadingStateResponse>;
  startVideo(id: string, token: string): Promise<ReadingStateResponse>;
  startBook(id: string, token: string, part: StartBookRequest["part"]): Promise<ReadingStateResponse>;
  downloadVideo(id: string, token: string): Promise<Blob>;
  /** 영상 B(내 인생 이야기) 시작·다시 시도 */
  startStory(id: string, token: string): Promise<ReadingStateResponse>;
  downloadStory(id: string, token: string): Promise<Blob>;
  deleteReading(id: string, token: string): Promise<void>;
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export function createApiClient(
  fetcher: FetchLike = (input, init) => fetch(input, init),
  base = "",
): ApiClient {
  const path = (id?: string, tail = "") =>
    `${base}/api/readings${id === undefined ? "" : `/${encodeURIComponent(id)}`}${tail}`;

  async function send(url: string, init: RequestInit): Promise<Response> {
    let response: Response;
    try {
      response = await fetcher(url, { ...init, cache: "no-store", credentials: "same-origin" });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") throw error;
      throw new ApiError(0, "network", FALLBACK_MESSAGES.network);
    }
    if (!response.ok) throw await toApiError(response);
    return response;
  }

  const auth = (token: string): Record<string, string> => ({ Authorization: `Bearer ${token}` });
  const json = { "Content-Type": "application/json" };

  return {
    async createReading(body) {
      const response = await send(path(), { method: "POST", headers: json, body: JSON.stringify(body) });
      return (await response.json()) as CreateReadingResponse;
    },
    async getState(id, token, signal) {
      const init: RequestInit = { method: "GET", headers: auth(token) };
      if (signal) init.signal = signal;
      const response = await send(path(id), init);
      return (await response.json()) as ReadingStateResponse;
    },
    async startVideo(id, token) {
      const response = await send(path(id, "/video"), { method: "POST", headers: auth(token) });
      return (await response.json()) as ReadingStateResponse;
    },
    async startBook(id, token, part) {
      const request: StartBookRequest = { part };
      const response = await send(path(id, "/book"), {
        method: "POST",
        headers: { ...auth(token), ...json },
        body: JSON.stringify(request),
      });
      return (await response.json()) as ReadingStateResponse;
    },
    async downloadVideo(id, token) {
      const response = await send(path(id, "/video"), { method: "GET", headers: auth(token) });
      return response.blob();
    },
    async startStory(id, token) {
      const response = await send(path(id, "/story"), { method: "POST", headers: auth(token) });
      return (await response.json()) as ReadingStateResponse;
    },
    async downloadStory(id, token) {
      const response = await send(path(id, "/story"), { method: "GET", headers: auth(token) });
      return response.blob();
    },
    async deleteReading(id, token) {
      await send(path(id), { method: "DELETE", headers: auth(token) });
    },
  };
}
