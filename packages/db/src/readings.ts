// 풀이 저장소 함수(순수 데이터 접근). 상태 전이 규칙은 부르는 쪽(web API·worker)이 정하고, 여기서는 줄 잠금과 조건만 보장한다.
// 규칙: docs/rules/04-privacy-input.md 2.3(24시간 보관·바로 지우기·지운 풀이를 되살리지 않음)·2.4(토큰 해시·상수 시간 비교).
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { and, type Column, eq, gt, inArray, lte, or, sql } from "drizzle-orm";
import type { Database } from "./index.ts";
import {
  type ReadingRow,
  readings,
  type StoredBookPart,
  type StoredStory,
  type StoredVideo,
} from "./schema.ts";

export type Db = Database["db"];

/** 풀이 보관 기간(04 2.3) */
export const READING_TTL_MS = 24 * 60 * 60_000;
/**
 * 풀이 하나의 AI 요청 상한(T14). 영상 A·책 몫의 합(10)은 @paseo/writer READING_BUDGET과 같다(worker 테스트가 맞춰 본다).
 * P23: 영상 B(책 기반 이야기) 몫 4를 따로 더했다 — 한 판에 최대 2번(쓰기 + 고치기), 심화편이 끝나 다시 만드는 판까지.
 */
export const READING_BUDGET_LIMIT = 14;
/**
 * 층별 몫(03 C14가 남긴 선택지, 리뷰 Fable A3): 영상 자막은 호출 하나에 최대 2번 시도라 2, 나머지 8은 책(기본편·심화편)이 쓴다.
 * 영상을 여러 번 다시 만들어도 책 몫이 줄지 않아, 심화편 도중 실패해도 이어서 쓸 여유가 남는다.
 */
export const VIDEO_BUDGET_LIMIT = 2;
/** 영상 B 몫(P23): 판 하나에 최대 2번, 기본편 판과 심화편 판 */
export const STORY_BUDGET_LIMIT = 4;
export const BOOK_BUDGET_LIMIT = READING_BUDGET_LIMIT - VIDEO_BUDGET_LIMIT - STORY_BUDGET_LIMIT;
export type BudgetLayer = "video" | "book" | "story";
/** 풀이 id 모양: 16바이트 URL-safe base64 */
export const READING_ID_PATTERN = /^[A-Za-z0-9_-]{22}$/;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export const newReadingId = () => randomBytes(16).toString("base64url");
export const newToken = () => randomBytes(32).toString("base64url");
export const hashToken = (token: string) => createHash("sha256").update(token, "utf8").digest("hex");

/** 저장한 해시와 토큰을 상수 시간으로 비교한다. */
export function tokenMatches(storedHash: string, token: string): boolean {
  const expected = Buffer.from(storedHash, "hex");
  const actual = createHash("sha256").update(token, "utf8").digest();
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

const DUMMY_HASH = hashToken("paseo-no-such-reading");

export interface NewReading {
  name: string;
  birth: ReadingRow["birth"];
  concern: ReadingRow["concern"];
  referenceDate: string;
  now: Date;
  ttlMs?: number;
}

/** 새 풀이를 저장하고 id·토큰 원문(이때 한 번만 돌려준다)·만료 시각을 돌려준다. */
export async function insertReading(
  db: Db,
  input: NewReading,
): Promise<{ id: string; token: string; expiresAt: Date }> {
  const id = newReadingId();
  const token = newToken();
  const expiresAt = new Date(input.now.getTime() + (input.ttlMs ?? READING_TTL_MS));
  await db.insert(readings).values({
    id,
    tokenHash: hashToken(token),
    createdAt: input.now,
    expiresAt,
    name: input.name,
    birth: input.birth,
    concern: input.concern,
    referenceDate: input.referenceDate,
  });
  return { id, token, expiresAt };
}

/** 만료되지 않은 풀이(권한 확인 없이 — worker용). */
export async function getReading(db: Db, id: string, now: Date): Promise<ReadingRow | null> {
  if (!READING_ID_PATTERN.test(id)) return null;
  const [row] = await db
    .select()
    .from(readings)
    .where(and(eq(readings.id, id), gt(readings.expiresAt, now)));
  return row ?? null;
}

/**
 * 토큰이 맞고 만료되지 않은 풀이. 없는 풀이·틀린 토큰·만료를 구분하지 않고 null(화면에는 모두 404).
 * 풀이가 없어도 해시 비교를 한 번 해 응답 시간으로 존재 여부가 드러나지 않게 한다.
 */
export async function findReadingByToken(
  db: Db,
  id: string,
  token: string,
  now: Date,
): Promise<ReadingRow | null> {
  const shaped = READING_ID_PATTERN.test(id) && TOKEN_PATTERN.test(token);
  const row = shaped ? await getReading(db, id, now) : null;
  const matches = tokenMatches(row?.tokenHash ?? DUMMY_HASH, shaped ? token : "");
  return row && matches ? row : null;
}

/** 이 층이 더 쓸 수 있는 AI 요청 수: 층 몫과 전체 상한 가운데 작은 쪽(0 아래로 내려가지 않음). */
export function remainingBudget(
  row: Pick<ReadingRow, "budgetSpent" | "videoBudgetSpent" | "storyBudgetSpent">,
  layer: BudgetLayer,
): number {
  const total = READING_BUDGET_LIMIT - row.budgetSpent;
  const own =
    layer === "video"
      ? VIDEO_BUDGET_LIMIT - row.videoBudgetSpent
      : layer === "story"
        ? STORY_BUDGET_LIMIT - row.storyBudgetSpent
        : BOOK_BUDGET_LIMIT - (row.budgetSpent - row.videoBudgetSpent - row.storyBudgetSpent);
  return Math.max(0, Math.min(total, own));
}

export interface ReadingPatch {
  video?: StoredVideo;
  bookBasic?: StoredBookPart;
  bookDeep?: StoredBookPart;
  renderPath?: string | null;
  story?: StoredStory;
  storyRenderPath?: string | null;
}

/** 바꾸는 상태마다 updatedAt을 붙인다(멈춘 작업 찾기용). */
function stamped(patch: ReadingPatch, now: Date): ReadingPatch {
  const updatedAt = now.toISOString();
  const out: ReadingPatch = { ...patch };
  if (patch.video) out.video = { ...patch.video, updatedAt };
  if (patch.bookBasic) out.bookBasic = { ...patch.bookBasic, updatedAt };
  if (patch.bookDeep) out.bookDeep = { ...patch.bookDeep, updatedAt };
  if (patch.story) out.story = { ...patch.story, updatedAt };
  return out;
}

/**
 * 줄을 잠그고(SELECT … FOR UPDATE) 지금 상태를 보고 바꿀지 정한다. decide가 null이면 바꾸지 않는다.
 * 같은 풀이에 요청이 겹쳐도 한 번만 바뀐다(작업 중복 방지). 만료된 풀이는 null.
 */
export async function updateReadingIf(
  db: Db,
  id: string,
  now: Date,
  decide: (row: ReadingRow) => ReadingPatch | null,
): Promise<{ row: ReadingRow; changed: boolean } | null> {
  if (!READING_ID_PATTERN.test(id)) return null;
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(readings)
      .where(and(eq(readings.id, id), gt(readings.expiresAt, now)))
      .for("update");
    if (!row) return null;
    const patch = decide(row);
    if (!patch || Object.keys(patch).length === 0) return { row, changed: false };
    const [updated] = await tx
      .update(readings)
      .set(stamped(patch, new Date()))
      .where(eq(readings.id, id))
      .returning();
    return { row: updated ?? row, changed: true };
  });
}

/** 상태를 덮어쓴다. 풀이가 지워졌으면 false(지운 풀이를 되살리지 않는다). */
export async function patchReading(db: Db, id: string, patch: ReadingPatch): Promise<boolean> {
  if (Object.keys(patch).length === 0) return true;
  const rows = await db
    .update(readings)
    .set(stamped(patch, new Date()))
    .where(eq(readings.id, id))
    .returning({ id: readings.id });
  return rows.length > 0;
}

/** 쓴 AI 요청 수를 더하고(영상이면 영상 몫에도) 새 합계를 돌려준다. 풀이가 지워졌으면 null. */
export async function addBudgetSpent(
  db: Db,
  id: string,
  calls = 1,
  layer: BudgetLayer = "book",
): Promise<number | null> {
  const [row] = await db
    .update(readings)
    .set({
      budgetSpent: sql`${readings.budgetSpent} + ${calls}`,
      ...(layer === "video" ? { videoBudgetSpent: sql`${readings.videoBudgetSpent} + ${calls}` } : {}),
      ...(layer === "story" ? { storyBudgetSpent: sql`${readings.storyBudgetSpent} + ${calls}` } : {}),
    })
    .where(eq(readings.id, id))
    .returning({ spent: readings.budgetSpent });
  return row?.spent ?? null;
}

/** 풀이를 지운다(이 풀이 지우기). 지운 줄의 렌더 경로(영상 A·B)를 돌려준다(파일은 부르는 쪽이 지움). 없으면 null. */
export async function deleteReading(
  db: Db,
  id: string,
): Promise<{ renderPath: string | null; storyRenderPath: string | null } | null> {
  if (!READING_ID_PATTERN.test(id)) return null;
  const [row] = await db
    .delete(readings)
    .where(eq(readings.id, id))
    .returning({ renderPath: readings.renderPath, storyRenderPath: readings.storyRenderPath });
  return row ?? null;
}

/** 보관 기간이 지난 풀이를 지우고 id·렌더 경로를 돌려준다. */
export async function deleteExpiredReadings(
  db: Db,
  now: Date,
): Promise<{ id: string; renderPath: string | null; storyRenderPath: string | null }[]> {
  return db.delete(readings).where(lte(readings.expiresAt, now)).returning({
    id: readings.id,
    renderPath: readings.renderPath,
    storyRenderPath: readings.storyRenderPath,
  });
}

/** 주어진 id 가운데 아직 있는(만료 전) 풀이 id. 렌더 폴더 정리에서 주인 없는 폴더를 찾는 데 쓴다. */
export async function liveReadingIds(db: Db, ids: readonly string[], now: Date): Promise<Set<string>> {
  const shaped = ids.filter((id) => READING_ID_PATTERN.test(id));
  if (shaped.length === 0) return new Set();
  const rows = await db
    .select({ id: readings.id })
    .from(readings)
    .where(and(inArray(readings.id, shaped), gt(readings.expiresAt, now)));
  return new Set(rows.map((r) => r.id));
}

/** 멈춘 작업으로 보는 기준: 진행 중 15분(책 한 편·영상 자막·렌더 10분보다 길게), 대기 65분(큐가 1시간 안에 시작하지 못한 작업을 버린 뒤). */
export const STALE_RUNNING_MS = 15 * 60_000;
export const STALE_QUEUED_MS = 65 * 60_000;

type PartKey = "video" | "bookBasic" | "bookDeep" | "story";
const PART_KEYS: PartKey[] = ["video", "bookBasic", "bookDeep", "story"];

function isStale(state: { status: string; updatedAt?: string }, createdAt: Date, now: Date): boolean {
  const limit =
    state.status === "running" ? STALE_RUNNING_MS : state.status === "queued" ? STALE_QUEUED_MS : null;
  if (limit === null) return false;
  const since = state.updatedAt ? Date.parse(state.updatedAt) : createdAt.getTime();
  return Number.isFinite(since) && now.getTime() - since > limit;
}

/**
 * 프로세스가 죽거나 큐가 작업을 버려 queued/running에 멈춘 상태를 failed로 바꾼다(화면의 '이어서 쓰기'·다시 시도가 동작하게).
 * 끝난 장·자막은 그대로 둔다. 바꾼 상태 수를 돌려준다.
 */
export async function failStaleJobs(db: Db, now: Date, message: string): Promise<number> {
  const active = (column: Column) => sql`${column}->>'status' in ('queued', 'running')`;
  const candidates = await db
    .select({ id: readings.id })
    .from(readings)
    .where(
      and(
        gt(readings.expiresAt, now),
        or(
          active(readings.video),
          active(readings.bookBasic),
          active(readings.bookDeep),
          active(readings.story),
        ),
      ),
    );
  let changed = 0;
  for (const { id } of candidates) {
    await updateReadingIf(db, id, now, (row) => {
      const patch: ReadingPatch = {};
      for (const key of PART_KEYS) {
        const state = row[key];
        if (!isStale(state, row.createdAt, now)) continue;
        if (key === "video") patch.video = { ...row.video, status: "failed", stage: null, error: message };
        else if (key === "story")
          patch.story = { ...row.story, status: "failed", stage: null, next: null, error: message };
        else patch[key] = { ...row[key], status: "failed", error: message };
        changed += 1;
      }
      return Object.keys(patch).length > 0 ? patch : null;
    });
  }
  return changed;
}
