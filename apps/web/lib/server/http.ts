// API 응답 도우미: 모든 응답 Cache-Control: no-store(04 2.5), 오류는 ErrorResponse + 한국어 문구.
import type { ErrorResponse } from "@paseo/contract";

export const NO_STORE = { "Cache-Control": "no-store" } as const;

export const ERROR_MESSAGES = {
  invalid: "입력을 확인해주세요.",
  notFound: "풀이를 찾을 수 없어요. 24시간이 지나 지워졌거나 이미 지운 풀이예요.",
  rateLimited: "지금은 요청이 많아요. 잠시 뒤에 다시 시도해주세요.",
  budget: "이 풀이에 쓸 수 있는 AI 요청을 모두 썼어요.",
  deepNeedsBasic: "기본편을 끝까지 쓴 뒤에 심화편을 쓸 수 있어요.",
  unavailable: "풀이를 쓸 준비가 아직 안 됐어요. 운영자에게 알려주세요.",
  videoNotReady: "영상이 아직 준비되지 않았어요.",
  storyNeedsBook: "책 기본편이 완성된 뒤에 '내 인생 이야기' 영상을 만들 수 있어요.",
  internal: "잠시 문제가 생겼어요. 잠시 뒤에 다시 시도해주세요.",
} as const;

export function json<T>(body: T, status = 200, headers: Record<string, string> = {}): Response {
  return Response.json(body, { status, headers: { ...NO_STORE, ...headers } });
}

export function apiError(
  status: number,
  code: ErrorResponse["error"]["code"],
  message: string,
  headers: Record<string, string> = {},
): Response {
  const body: ErrorResponse = { error: { code, message } };
  return json(body, status, headers);
}

export const notFound = () => apiError(404, "not_found", ERROR_MESSAGES.notFound);
export const internalError = () => apiError(500, "internal", ERROR_MESSAGES.internal);

/** Authorization: Bearer <토큰>. 모양이 다르면 null(→ 404, 존재 여부를 숨김). */
export function bearerToken(request: Request): string | null {
  const match = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(request.headers.get("authorization") ?? "");
  return match?.[1] ?? null;
}

const MAX_BODY_BYTES = 16 * 1024;

/** JSON 본문을 읽는다. Content-Type이 JSON이 아니거나, 16KB를 넘거나(스트리밍 중 즉시 중단), 읽을 수 없으면 실패. */
export async function readJson(request: Request): Promise<{ ok: true; value: unknown } | { ok: false }> {
  const type = request.headers.get("content-type") ?? "";
  if (!/^application\/json\b/i.test(type)) return { ok: false };
  const contentLength = request.headers.get("content-length");
  if (contentLength !== null) {
    const declared = Number(contentLength);
    if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) return { ok: false };
  }
  let text: string;
  if (request.body) {
    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > MAX_BODY_BYTES) {
          await reader.cancel().catch(() => undefined);
          return { ok: false };
        }
        chunks.push(value);
      }
    } catch {
      return { ok: false };
    }
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    text = new TextDecoder("utf-8").decode(merged);
  } else {
    text = await request.text();
    if (Buffer.byteLength(text, "utf8") > MAX_BODY_BYTES) return { ok: false };
  }
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch {
    return { ok: false };
  }
}

/** 로그용 오류 요약(이름과 위치만 — 메시지에 입력이 섞일 수 있어 남기지 않는다, 04 2.5). */
export function logError(where: string, error: unknown): void {
  const name = error instanceof Error ? error.name : typeof error;
  const at = error instanceof Error ? (error.stack ?? "").split("\n")[1]?.trim() : undefined;
  console.error(`[api] ${where} failed: ${name}${at ? ` ${at}` : ""}`);
}
