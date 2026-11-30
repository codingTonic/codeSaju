// 풀이 저장소 함수(TEST_DATABASE_URL). 다른 패키지 테스트와 같은 DB를 나란히 쓰므로 자기가 만든 줄만 보고 지운다.
import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  addBudgetSpent,
  BOOK_BUDGET_LIMIT,
  createDatabase,
  deleteExpiredReadings,
  deleteReading,
  failStaleJobs,
  findReadingByToken,
  getReading,
  hashToken,
  IDLE_BOOK_PART,
  IDLE_VIDEO,
  insertReading,
  liveReadingIds,
  newReadingId,
  patchReading,
  pruneRateCounters,
  READING_BUDGET_LIMIT,
  READING_ID_PATTERN,
  READING_TTL_MS,
  remainingBudget,
  requireEnv,
  STALE_QUEUED_MS,
  STALE_RUNNING_MS,
  STORY_BUDGET_LIMIT,
  takeDailyQuota,
  tokenMatches,
  updateReadingIf,
  VIDEO_BUDGET_LIMIT,
} from "../src/index.ts";
import { migrate } from "../src/migrate.ts";

const url = requireEnv("TEST_DATABASE_URL");
const database = createDatabase(url, { max: 4 });
const { db } = database;
const created: string[] = [];

const birth = {
  calendar: "solar" as const,
  year: 1990,
  month: 7,
  day: 21,
  isLeapMonth: false,
  hour: 14,
  minute: 30,
  gender: "female" as const,
};

async function make(now = new Date()) {
  const result = await insertReading(db, {
    name: "하루",
    birth,
    concern: { kind: "work", text: "이직을 할지 말지 고민이 많아요" },
    referenceDate: "2026-11-29",
    now,
  });
  created.push(result.id);
  return result;
}

beforeAll(async () => {
  await migrate(url);
});

afterAll(async () => {
  for (const id of created) await deleteReading(db, id);
  await database.close();
});

describe("migrate", () => {
  it("can run again (already applied, concurrent callers wait for the lock)", async () => {
    await expect(Promise.all([migrate(url), migrate(url)])).resolves.toBeDefined();
  });
});

describe("ids and tokens", () => {
  it("makes 22-char URL-safe ids and stores only the token hash", async () => {
    const { id, token, expiresAt } = await make();
    expect(id).toMatch(READING_ID_PATTERN);
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(expiresAt.getTime() - Date.now()).toBeGreaterThan(READING_TTL_MS - 60_000);
    const row = await getReading(db, id, new Date());
    expect(row?.tokenHash).toBe(hashToken(token));
    expect(JSON.stringify(row)).not.toContain(token);
    expect(row?.video).toEqual(IDLE_VIDEO);
    expect(row?.bookBasic).toEqual(IDLE_BOOK_PART);
    expect(row?.budgetSpent).toBe(0);
  });

  it("compares tokens in constant time and rejects other values", () => {
    const hash = hashToken("a".repeat(43));
    expect(tokenMatches(hash, "a".repeat(43))).toBe(true);
    expect(tokenMatches(hash, "b".repeat(43))).toBe(false);
    expect(tokenMatches("not-hex", "a".repeat(43))).toBe(false);
  });
});

describe("findReadingByToken", () => {
  it("finds a live reading only with its own token", async () => {
    const { id, token } = await make();
    const other = await make();
    const now = new Date();
    expect((await findReadingByToken(db, id, token, now))?.id).toBe(id);
    expect(await findReadingByToken(db, id, other.token, now)).toBeNull();
    expect(await findReadingByToken(db, id, "short", now)).toBeNull();
    expect(await findReadingByToken(db, "../../etc/passwd", token, now)).toBeNull();
    expect(await findReadingByToken(db, newReadingId(), token, now)).toBeNull();
  });

  it("treats an expired reading as missing", async () => {
    const { id, token } = await make(new Date(Date.now() - READING_TTL_MS - 1000));
    expect(await findReadingByToken(db, id, token, new Date())).toBeNull();
    expect(await getReading(db, id, new Date())).toBeNull();
  });
});

describe("updateReadingIf", () => {
  it("lets exactly one of two concurrent claims win", async () => {
    const { id } = await make();
    const claim = () =>
      updateReadingIf(db, id, new Date(), (row) =>
        row.video.status === "idle" ? { video: { ...row.video, status: "queued" } } : null,
      );
    const results = await Promise.all([claim(), claim(), claim()]);
    expect(results.filter((r) => r?.changed)).toHaveLength(1);
    expect(results.every((r) => r?.row.video.status === "queued")).toBe(true);
  });

  it("returns null for a missing or expired reading", async () => {
    expect(await updateReadingIf(db, newReadingId(), new Date(), () => ({}))).toBeNull();
    const { id } = await make(new Date(Date.now() - READING_TTL_MS - 1000));
    expect(await updateReadingIf(db, id, new Date(), () => ({ renderPath: "x" }))).toBeNull();
  });
});

describe("patchReading · addBudgetSpent · deleteReading", () => {
  it("updates state and budget, and never revives a deleted reading", async () => {
    const { id } = await make();
    expect(await patchReading(db, id, { bookBasic: { ...IDLE_BOOK_PART, status: "running" } })).toBe(true);
    expect(await addBudgetSpent(db, id)).toBe(1);
    expect(await addBudgetSpent(db, id, 2)).toBe(3);
    expect((await getReading(db, id, new Date()))?.bookBasic.status).toBe("running");

    expect(await deleteReading(db, id)).toEqual({ renderPath: null, storyRenderPath: null });
    expect(await patchReading(db, id, { renderPath: "/tmp/x.mp4" })).toBe(false);
    expect(await addBudgetSpent(db, id)).toBeNull();
    expect(await getReading(db, id, new Date())).toBeNull();
    expect(await deleteReading(db, id)).toBeNull();
  });
});

describe("budget layers (video 2, book 8, story 4, total 14)", () => {
  it("keeps the book's share when the video is retried, and the video's share when the book runs long", async () => {
    expect(VIDEO_BUDGET_LIMIT + BOOK_BUDGET_LIMIT + STORY_BUDGET_LIMIT).toBe(READING_BUDGET_LIMIT);
    expect(BOOK_BUDGET_LIMIT).toBe(8);
    const { id } = await make();
    expect(await addBudgetSpent(db, id, 2, "video")).toBe(2);
    let row = await getReading(db, id, new Date());
    expect(row && remainingBudget(row, "video")).toBe(0);
    expect(row && remainingBudget(row, "book")).toBe(BOOK_BUDGET_LIMIT);
    expect(await addBudgetSpent(db, id, 7)).toBe(9);
    row = await getReading(db, id, new Date());
    expect(row?.videoBudgetSpent).toBe(2);
    expect(row && remainingBudget(row, "book")).toBe(1);
    // 전체 상한도 함께 본다(옛 줄처럼 영상 몫이 기록되지 않았어도 넘지 않는다)
    expect(remainingBudget({ budgetSpent: 14, videoBudgetSpent: 0, storyBudgetSpent: 0 }, "video")).toBe(0);
    expect(remainingBudget({ budgetSpent: 12, videoBudgetSpent: 0, storyBudgetSpent: 0 }, "book")).toBe(0);
  });

  it("gives the story video its own share that the book cannot use up (P23)", async () => {
    const { id } = await make();
    expect(await addBudgetSpent(db, id, 8)).toBe(8);
    let row = await getReading(db, id, new Date());
    expect(row && remainingBudget(row, "book")).toBe(0);
    expect(row && remainingBudget(row, "story")).toBe(STORY_BUDGET_LIMIT);
    expect(await addBudgetSpent(db, id, 3, "story")).toBe(11);
    row = await getReading(db, id, new Date());
    expect(row?.storyBudgetSpent).toBe(3);
    expect(row && remainingBudget(row, "story")).toBe(1);
    expect(row && remainingBudget(row, "book")).toBe(0);
    expect(row && remainingBudget(row, "video")).toBe(2);
  });
});

describe("stale jobs", () => {
  // 실제 시계로 돌린다(다른 패키지 테스트의 진행 중 줄을 건드리지 않게) — 이 줄의 시각만 과거로 돌려 둔다.
  const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
  const backdate = (id: string, key: "video" | "book_basic" | "book_deep", iso: string) =>
    database.sql.unsafe(
      `update readings set ${key} = jsonb_set(${key}, '{updatedAt}', to_jsonb($1::text)) where id = $2`,
      [iso, id],
    );

  it("stamps every state change and fails only states left running or queued too long", async () => {
    const { id } = await make();
    const before = Date.now();
    await patchReading(db, id, {
      video: { ...IDLE_VIDEO, status: "running", stage: "writing" },
      bookBasic: { ...IDLE_BOOK_PART, status: "queued" },
      bookDeep: { ...IDLE_BOOK_PART, status: "done" },
    });
    const row = await getReading(db, id, new Date());
    expect(Date.parse(row?.video.updatedAt ?? "")).toBeGreaterThanOrEqual(before - 1000);
    expect(row?.bookBasic.updatedAt).toBe(row?.video.updatedAt);

    // 진행 중 15분 안·대기 65분 안이면 그대로
    await backdate(id, "video", ago(STALE_RUNNING_MS - 60_000));
    await backdate(id, "book_basic", ago(STALE_QUEUED_MS - 60_000));
    await failStaleJobs(db, new Date(), "멈춤");
    expect((await getReading(db, id, new Date()))?.video.status).toBe("running");

    // 진행 중만 넘음
    await backdate(id, "video", ago(STALE_RUNNING_MS + 60_000));
    await failStaleJobs(db, new Date(), "멈춤");
    let after = await getReading(db, id, new Date());
    expect(after?.video).toMatchObject({ status: "failed", stage: null, error: "멈춤" });
    expect(after?.bookBasic.status).toBe("queued");

    // 대기도 넘음, 끝난 편은 그대로
    await backdate(id, "book_basic", ago(STALE_QUEUED_MS + 60_000));
    await backdate(id, "book_deep", ago(STALE_QUEUED_MS + 60_000));
    await failStaleJobs(db, new Date(), "멈춤");
    after = await getReading(db, id, new Date());
    expect(after?.bookBasic).toMatchObject({ status: "failed", error: "멈춤" });
    expect(after?.bookDeep.status).toBe("done");
  });
});

describe("retention", () => {
  it("deletes expired readings with their render paths and keeps live ones", async () => {
    const old = await make(new Date(Date.now() - READING_TTL_MS - 60_000));
    await patchReading(db, old.id, { renderPath: `/renders/${old.id}/0123456789abcdef.mp4` });
    const fresh = await make();
    const deleted = await deleteExpiredReadings(db, new Date());
    expect(deleted).toContainEqual({
      id: old.id,
      renderPath: `/renders/${old.id}/0123456789abcdef.mp4`,
      storyRenderPath: null,
    });
    expect(deleted.map((d) => d.id)).not.toContain(fresh.id);
    const live = await liveReadingIds(db, [old.id, fresh.id, "bad id"], new Date());
    expect([...live]).toEqual([fresh.id]);
  });
});

describe("daily quota", () => {
  // 실제 날짜와 겹치지 않는 먼 날(이 테스트 전용 — worker 정리가 지우는 '지난 날'도 아님)을 쓰고 끝나면 지운다.
  const day = "2999-01-01";
  const ip = () => randomBytes(8).toString("hex");
  const clear = () => database.sql`delete from rate_counters where day = ${day}`;

  afterAll(async () => {
    await clear();
  });

  it("allows up to the per-address limit", async () => {
    const ipKey = ip();
    const quota = { day, ipKey, perIp: 2, global: 1000 };
    expect(await takeDailyQuota(db, quota)).toEqual({ ok: true });
    expect(await takeDailyQuota(db, quota)).toEqual({ ok: true });
    expect(await takeDailyQuota(db, quota)).toEqual({ ok: false, scope: "ip" });
    // 다른 주소는 따로 센다
    expect(await takeDailyQuota(db, { ...quota, ipKey: ip() })).toEqual({ ok: true });
  });

  it("stops at the global limit without counting the refused address", async () => {
    await clear();
    const a = ip();
    const b = ip();
    expect(await takeDailyQuota(db, { day, ipKey: a, perIp: 5, global: 1 })).toEqual({ ok: true });
    expect(await takeDailyQuota(db, { day, ipKey: b, perIp: 5, global: 1 })).toEqual({
      ok: false,
      scope: "global",
    });
    // b의 주소 카운터는 되돌려졌으므로 상한이 1이어도 전체가 풀리면 통과한다
    expect(await takeDailyQuota(db, { day, ipKey: b, perIp: 1, global: 10 })).toEqual({ ok: true });
  });

  it("never exceeds the limit under concurrency", async () => {
    const ipKey = ip();
    const results = await Promise.all(
      Array.from({ length: 8 }, () => takeDailyQuota(db, { day, ipKey, perIp: 3, global: 1000 })),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(3);
  });

  it("prunes counters of earlier days only", async () => {
    await takeDailyQuota(db, { day: "1990-01-01", ipKey: ip(), perIp: 5, global: 5 });
    expect(await pruneRateCounters(db, "1990-01-02")).toBeGreaterThanOrEqual(0);
    const old = await database.sql`select 1 from rate_counters where day = '1990-01-01'`;
    expect(old.length).toBe(0);
    const left = await database.sql`select 1 from rate_counters where day = ${day} limit 1`;
    expect(left.length).toBe(1);
  });

  it("refuses everything when a limit is zero", async () => {
    expect(await takeDailyQuota(db, { day, ipKey: ip(), perIp: 0, global: 10 })).toEqual({
      ok: false,
      scope: "ip",
    });
  });
});
