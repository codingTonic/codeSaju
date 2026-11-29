// 풀이 저장소 함수(순수 데이터 접근). 상태 전이 규칙은 부르는 쪽(web API·worker)이 정하고, 여기서는 줄 잠금과 조건만 보장한다.
// 규칙: docs/rules/04-privacy-input.md 2.3(24시간 보관·바로 지우기·지운 풀이를 되살리지 않음)·2.4(토큰 해시·상수 시간 비교).
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { and, eq, gt, inArray, lte, sql } from "drizzle-orm";
import type { Database } from "./index.ts";
import { type ReadingRow, readings, type StoredBookPart, type StoredVideo } from "./schema.ts";

export type Db = Database["db"];

/** 풀이 보관 기간(04 2.3) */
export const READING_TTL_MS = 24 * 60 * 60_000;
/** 풀이 하나의 AI 요청 상한(T14, 영상·책 공유). @paseo/writer READING_BUDGET과 같은 값(worker 테스트가 맞춰 본다) */
export const READING_BUDGET_LIMIT = 10;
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

export interface ReadingPatch {
  video?: StoredVideo;
  bookBasic?: StoredBookPart;
  bookDeep?: StoredBookPart;
  renderPath?: string | null;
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
    const [updated] = await tx.update(readings).set(patch).where(eq(readings.id, id)).returning();
    return { row: updated ?? row, changed: true };
  });
}

/** 상태를 덮어쓴다. 풀이가 지워졌으면 false(지운 풀이를 되살리지 않는다). */
export async function patchReading(db: Db, id: string, patch: ReadingPatch): Promise<boolean> {
  if (Object.keys(patch).length === 0) return true;
  const rows = await db.update(readings).set(patch).where(eq(readings.id, id)).returning({ id: readings.id });
  return rows.length > 0;
}

/** 쓴 AI 요청 수를 더하고 새 합계를 돌려준다. 풀이가 지워졌으면 null. */
export async function addBudgetSpent(db: Db, id: string, calls = 1): Promise<number | null> {
  const [row] = await db
    .update(readings)
    .set({ budgetSpent: sql`${readings.budgetSpent} + ${calls}` })
    .where(eq(readings.id, id))
    .returning({ spent: readings.budgetSpent });
  return row?.spent ?? null;
}

/** 풀이를 지운다(이 풀이 지우기). 지운 줄의 렌더 경로를 돌려준다(파일은 부르는 쪽이 지움). 없으면 null. */
export async function deleteReading(db: Db, id: string): Promise<{ renderPath: string | null } | null> {
  if (!READING_ID_PATTERN.test(id)) return null;
  const [row] = await db
    .delete(readings)
    .where(eq(readings.id, id))
    .returning({ renderPath: readings.renderPath });
  return row ?? null;
}

/** 보관 기간이 지난 풀이를 지우고 id·렌더 경로를 돌려준다. */
export async function deleteExpiredReadings(
  db: Db,
  now: Date,
): Promise<{ id: string; renderPath: string | null }[]> {
  return db
    .delete(readings)
    .where(lte(readings.expiresAt, now))
    .returning({ id: readings.id, renderPath: readings.renderPath });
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
