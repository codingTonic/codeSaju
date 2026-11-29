// 풀이 API 처리(라우트 파일은 이 함수들을 부르기만 한다). 규칙: docs/rules/04-privacy-input.md
// - 입력 검사(동의 필수) → 하루 상한 → 저장 순서. 검사를 통과한 요청만 센다(04 3장).
// - 권한: Authorization: Bearer <토큰>, 해시와 상수 시간 비교, 틀리면·없으면·만료면 모두 404(2.4).
// - 시작 요청은 같은 풀이에 겹쳐도 작업이 하나만 들어간다(줄 잠금 상태 전이 + 큐 stately).
// - 로그에는 풀이 id·상태만. 이름·생년월일·고민·토큰은 남기지 않는다(2.5).
import { createReadStream } from "node:fs";
import { rm, stat } from "node:fs/promises";
import { basename, dirname } from "node:path";
import { Readable } from "node:stream";
import { koreanToday } from "@paseo/content";
import {
  type CreateReadingResponse,
  type ReadingStateResponse,
  readingInputView,
  type StartBookRequest,
  validateReading,
} from "@paseo/contract";
import {
  deleteReading,
  findReadingByToken,
  insertReading,
  patchReading,
  READING_BUDGET_LIMIT,
  type ReadingPatch,
  type ReadingRow,
  remainingBudget,
  type StoredBookPart,
  takeDailyQuota,
  updateReadingIf,
} from "@paseo/db";
import { clientIp, ipKey } from "./client-ip";
import { serverContext } from "./context";
import {
  apiError,
  bearerToken,
  ERROR_MESSAGES,
  internalError,
  json,
  logError,
  NO_STORE,
  notFound,
  readJson,
} from "./http";

const RENDER_FILE = /^[0-9a-f]{16}\.mp4$/;

/**
 * 저장한 줄 → 화면 응답(운영자 기록·토큰 없음). 입력은 주인이 같은 기기에서 다시 볼 때 카드를 다시 계산하려고
 * 돌려준다(P18 — 토큰을 가진 사람에게만, no-store). 동의 여부·주소·작업 원본(result·script)은 내보내지 않는다.
 */
export function readingState(row: ReadingRow): ReadingStateResponse {
  const part = (state: StoredBookPart) => ({
    status: state.status,
    chapters: state.chapters,
    error: state.error,
  });
  return {
    id: row.id,
    expiresAt: row.expiresAt.toISOString(),
    referenceDate: row.referenceDate,
    input: readingInputView(row.name, row.birth, row.concern),
    video: {
      status: row.video.status,
      stage: row.video.stage,
      props: row.video.props,
      fileReady: row.video.status === "done" && row.renderPath !== null,
      error: row.video.error,
    },
    book: { basic: part(row.bookBasic), deep: part(row.bookDeep) },
    budget: { spent: row.budgetSpent, limit: READING_BUDGET_LIMIT },
  };
}

/** 다음 한국 자정까지 남은 초(하루 상한의 Retry-After). */
export function secondsUntilKoreanMidnight(now: Date): number {
  const kst = new Date(now.getTime() + 9 * 3600_000);
  const next = Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate() + 1) - 9 * 3600_000;
  return Math.max(1, Math.ceil((next - now.getTime()) / 1000));
}

/** POST /api/readings */
export async function createReading(request: Request): Promise<Response> {
  const context = serverContext();
  const now = context.now();
  const today = koreanToday(now);
  const body = await readJson(request);
  if (!body.ok) return apiError(400, "invalid", ERROR_MESSAGES.invalid);
  const result = validateReading(body.value, { today, requireConsent: true });
  if (!result.ok) return apiError(422, "invalid", result.message);
  try {
    const { db } = context.database;
    const quota = await takeDailyQuota(db, {
      day: today,
      ipKey: ipKey(clientIp(request.headers, context.config.trustProxy), context.config.ipHashSecret),
      perIp: context.config.dailyLimitPerIp,
      global: context.config.dailyLimitGlobal,
    });
    if (!quota.ok) {
      console.warn(`[api] readings rate limited scope=${quota.scope}`);
      return apiError(429, "rate_limited", ERROR_MESSAGES.rateLimited, {
        "Retry-After": String(secondsUntilKoreanMidnight(now)),
      });
    }
    const { name, birth, concern } = result.value;
    const created = await insertReading(db, { name, birth, concern, referenceDate: today, now });
    const response: CreateReadingResponse = {
      id: created.id,
      token: created.token,
      expiresAt: created.expiresAt.toISOString(),
    };
    return json(response, 201);
  } catch (error) {
    logError("POST /api/readings", error);
    return internalError();
  }
}

/** 권한 확인. 실패하면 null(→ 404). */
async function authorized(request: Request, id: string): Promise<ReadingRow | null> {
  const token = bearerToken(request);
  if (!token) return null;
  const context = serverContext();
  return findReadingByToken(context.database.db, id, token, context.now());
}

/** GET /api/readings/:id */
export async function getReadingState(request: Request, id: string): Promise<Response> {
  try {
    const row = await authorized(request, id);
    return row ? json(readingState(row)) : notFound();
  } catch (error) {
    logError("GET /api/readings/:id", error);
    return internalError();
  }
}

type StartDecision = { patch: ReadingPatch } | { error: Response } | null;

/**
 * 시작 요청 공통: 줄을 잠그고 decide로 바꿀지 정한 뒤, 바뀌었을 때만 작업을 넣는다.
 * 이미 대기·진행·완료면 그대로 202(같은 요청을 여러 번 보내도 작업은 하나).
 */
async function start(
  request: Request,
  id: string,
  where: string,
  decide: (row: ReadingRow) => StartDecision,
  enqueue: () => Promise<unknown>,
  rollback: (row: ReadingRow) => ReadingPatch,
): Promise<Response> {
  const context = serverContext();
  try {
    if (!(await authorized(request, id))) return notFound();
    let refusal = null as Response | null;
    const outcome = await updateReadingIf(context.database.db, id, context.now(), (row) => {
      const decision = decide(row);
      if (decision && "error" in decision) {
        refusal = decision.error;
        return null;
      }
      return decision?.patch ?? null;
    });
    if (!outcome) return notFound();
    if (refusal) return refusal;
    if (outcome.changed) {
      try {
        await enqueue();
      } catch (error) {
        logError(`${where} enqueue`, error);
        await patchReading(context.database.db, id, rollback(outcome.row));
        return apiError(503, "unavailable", ERROR_MESSAGES.internal);
      }
    }
    return json(readingState(outcome.row), 202);
  } catch (error) {
    logError(where, error);
    return internalError();
  }
}

// 층별 몫(영상 2, 책 8 — @paseo/db BUDGET 상수): 영상을 여러 번 다시 만들어도 책 몫은 줄지 않는다.
const budgetLeft = (row: ReadingRow, layer: "video" | "book") => remainingBudget(row, layer) > 0;
const budgetRefusal = () => ({ error: apiError(409, "budget", ERROR_MESSAGES.budget) });
const unavailable = () => ({ error: apiError(503, "unavailable", ERROR_MESSAGES.unavailable) });
const busyOrDone = (status: string) => status === "queued" || status === "running" || status === "done";

/** POST /api/readings/:id/video */
export function startVideo(request: Request, id: string): Promise<Response> {
  const { queue, config } = serverContext();
  return start(
    request,
    id,
    "POST /api/readings/:id/video",
    (row) => {
      if (busyOrDone(row.video.status)) return null;
      // 자막이 이미 있으면 렌더만 다시 하므로 AI·예산이 없어도 된다.
      if (!row.video.props && !config.writerAvailable) return unavailable();
      if (!row.video.props && !budgetLeft(row, "video")) return budgetRefusal();
      return { patch: { video: { ...row.video, status: "queued", stage: null, error: null } } };
    },
    () => queue.startVideo(id),
    (row) => ({ video: { ...row.video, status: "failed", error: ERROR_MESSAGES.internal } }),
  );
}

/** POST /api/readings/:id/book  body: { part: "basic" | "deep" } */
export async function startBook(request: Request, id: string): Promise<Response> {
  const body = await readJson(request);
  const part = body.ok ? parsePart(body.value) : null;
  if (!part) {
    // 권한이 없으면 본문과 상관없이 404(존재 여부를 숨김)
    if (!(await authorized(request, id).catch(() => null))) return notFound();
    return apiError(422, "invalid", ERROR_MESSAGES.invalid);
  }
  const { queue, config } = serverContext();
  const key = part === "basic" ? "bookBasic" : "bookDeep";
  return start(
    request,
    id,
    "POST /api/readings/:id/book",
    (row) => {
      const state = row[key];
      if (busyOrDone(state.status)) return null;
      if (part === "deep" && row.bookBasic.status !== "done") {
        return { error: apiError(409, "invalid", ERROR_MESSAGES.deepNeedsBasic) };
      }
      if (!config.writerAvailable) return unavailable();
      if (!budgetLeft(row, "book")) return budgetRefusal();
      return { patch: { [key]: { ...state, status: "queued", error: null } } };
    },
    () => queue.startBook(id, part),
    (row) => ({ [key]: { ...row[key], status: "failed", error: ERROR_MESSAGES.internal } }),
  );
}

function parsePart(value: unknown): StartBookRequest["part"] | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const keys = Object.keys(value);
  if (keys.length !== 1 || keys[0] !== "part") return null;
  const part = (value as { part: unknown }).part;
  return part === "basic" || part === "deep" ? part : null;
}

/** 저장된 렌더 경로가 이 풀이의 폴더 안 영상 파일 모양인지(경로 탈출 방지). */
function ownRenderPath(row: ReadingRow): string | null {
  const path = row.renderPath;
  if (!path) return null;
  return RENDER_FILE.test(basename(path)) && basename(dirname(path)) === row.id ? path : null;
}

/** GET /api/readings/:id/video — MP4 내려받기. 파일 이름에 개인정보를 넣지 않는다. */
export async function downloadVideo(request: Request, id: string): Promise<Response> {
  try {
    const row = await authorized(request, id);
    if (!row) return notFound();
    const path = row.video.status === "done" ? ownRenderPath(row) : null;
    const info = path ? await stat(path).catch(() => null) : null;
    if (!path || !info?.isFile()) return apiError(404, "not_found", ERROR_MESSAGES.videoNotReady);
    const stream = Readable.toWeb(createReadStream(path)) as ReadableStream<Uint8Array>;
    return new Response(stream, {
      status: 200,
      headers: {
        ...NO_STORE,
        "Content-Type": "video/mp4",
        "Content-Length": String(info.size),
        "Content-Disposition": 'attachment; filename="saju-video.mp4"',
      },
    });
  } catch (error) {
    logError("GET /api/readings/:id/video", error);
    return internalError();
  }
}

/**
 * DELETE /api/readings/:id — 풀이 줄, 렌더 폴더, 대기열의 작업 기록(세 큐, 끝난 기록 포함)을 지운다. 이후 같은 토큰은 404.
 * 줄을 먼저 지운다: 그 뒤에 잡힌 작업은 풀이가 없어 아무것도 하지 않고, 진행 중인 렌더는 지움을 보고 멈춘다.
 */
export async function removeReading(request: Request, id: string): Promise<Response> {
  try {
    const row = await authorized(request, id);
    if (!row) return notFound();
    const context = serverContext();
    const deleted = await deleteReading(context.database.db, id);
    const path = ownRenderPath(row) ?? (deleted?.renderPath ? ownRenderPath({ ...row, ...deleted }) : null);
    if (path) await rm(dirname(path), { recursive: true, force: true });
    try {
      await context.queue.purge(id);
    } catch (error) {
      // 작업 기록에는 풀이 id만 있다(개인정보 없음). 지우지 못해도 pg-boss가 24시간 뒤 지운다.
      logError("DELETE /api/readings/:id purge", error);
    }
    return new Response(null, { status: 204, headers: NO_STORE });
  } catch (error) {
    logError("DELETE /api/readings/:id", error);
    return internalError();
  }
}
