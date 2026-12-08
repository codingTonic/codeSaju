// video.render 작업을 실제 큐(TEST_DATABASE_URL)와 테스트 전용 작은 컴포지션으로 돌려 본다.
// Chrome Headless Shell이 필요하다(없으면 beforeAll에서 packages/video 아래로 내려받는다).
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readdir, rm, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  createDatabase,
  deleteReading,
  getReading,
  IDLE_BOOK_PART,
  insertReading,
  newReadingId,
  patchReading,
  READING_TTL_MS,
  requireEnv,
} from "@paseo/db";
import { migrate } from "@paseo/db/migrate";
import { purgeReadingJobs } from "@paseo/db/queue";
import type { StoryVideoProps, VideoProps } from "@paseo/video";
import { ensureRenderBrowser, probeVideo } from "@paseo/video/render";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createBoss } from "../src/boss.ts";
import { startRetentionSweeper, sweepRetention } from "../src/jobs/render-sweep.ts";
import {
  enqueueVideoRender,
  readingRenderDir,
  registerVideoRender,
  VIDEO_RENDER_QUEUE,
  type VideoRenderResult,
} from "../src/jobs/video-render.ts";

const url = requireEnv("TEST_DATABASE_URL");
const tinyEntry = resolve(import.meta.dirname, "../../../packages/video/test/fixtures/tiny/index.ts");
const boss = createBoss(url, { schema: "pgboss_test_render" });
const database = createDatabase(url, { max: 4 });
let renderDir = "";
const created: string[] = [];
const storyUpgrades: string[] = [];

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

async function reading(now = new Date()) {
  const { id } = await insertReading(database.db, {
    name: "하루",
    birth,
    concern: null,
    referenceDate: "2026-11-29",
    now,
  });
  created.push(id);
  return id;
}

beforeAll(async () => {
  await migrate(url);
  renderDir = await mkdtemp(join(tmpdir(), "paseo-worker-render-"));
  await ensureRenderBrowser();
  await boss.start();
  await registerVideoRender(boss, {
    renderDir,
    entryPath: tinyEntry,
    compositionId: "Tiny",
    concurrency: 1,
    pollingIntervalSeconds: 0.5,
    database,
    onStoryNeedsUpgrade: async (readingId) => {
      storyUpgrades.push(readingId);
    },
  });
  // 이전 실행이 남긴 작업이 이번 테스트 작업보다 먼저 잡히지 않게 비운다(테스트 DB 전용).
  await boss.deleteQueuedJobs(VIDEO_RENDER_QUEUE);
}, 600_000);

afterAll(async () => {
  await boss.stop({ graceful: false });
  for (const id of created) await deleteReading(database.db, id);
  await database.close();
  if (renderDir) await rm(renderDir, { recursive: true, force: true });
});

async function waitForJob(id: string, timeoutMs = 120_000) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const job = await boss.getJobById<unknown>(VIDEO_RENDER_QUEUE, id);
    if (job && (job.state === "completed" || job.state === "failed")) return job;
    if (Date.now() > deadline) throw new Error(`job ${id} still ${job?.state ?? "missing"}`);
    await new Promise((r) => setTimeout(r, 250));
  }
}

describe("video.render job", () => {
  it("renders into the reading's own folder and marks the video done", async () => {
    const id = await reading();
    const props = { label: "worker" } as unknown as VideoProps;
    await patchReading(database.db, id, {
      video: { status: "running", stage: "rendering", props, script: { closing: "x" }, error: null },
    });
    const jobId = await enqueueVideoRender(boss, id);
    const job = await waitForJob(jobId as string);
    // 작업 기록에는 풀이 id만 있다(영상 입력은 풀이 줄에서 읽었다)
    expect(job.data).toEqual({ readingId: id, kind: "short" });
    expect(job.state).toBe("completed");
    const output = job.output as VideoRenderResult;
    expect(output.path.startsWith(join(renderDir, id))).toBe(true);
    expect(existsSync(output.path)).toBe(true);
    expect(output.durationSeconds).toBe(1);
    expect((await probeVideo(output.path)).durationSeconds).toBeCloseTo(1, 1);
    const row = await getReading(database.db, id, new Date());
    expect(row?.renderPath).toBe(output.path);
    expect(row?.video).toMatchObject({ status: "done", stage: null, error: null, script: { closing: "x" } });

    // 풀이를 지우면 그 작업 기록(끝난 것 포함)도 지운다 → 이 스키마 어디에도 풀이 id가 남지 않는다
    await deleteReading(database.db, id);
    expect(await purgeReadingJobs(boss, id)).toBeGreaterThanOrEqual(1);
    const [left] = await database.sql.unsafe<{ n: number }[]>(
      `select count(*)::int as n from pgboss_test_render.job where data::text like $1 or output::text like $1`,
      [`%${id}%`],
    );
    expect(left?.n).toBe(0);
  }, 180_000);

  it("renders video B (story) from the new version, promotes it, and removes the replaced file", async () => {
    const id = await reading();
    const version = (label: string, parts: ("basic" | "deep")[]) => ({
      props: { label } as unknown as StoryVideoProps,
      plan: { label },
      source: { parts, bookHash: label.padEnd(32, "0") },
    });
    await patchReading(database.db, id, {
      story: {
        status: "running",
        stage: "rendering",
        current: null,
        next: version("story-a", ["basic"]),
        error: null,
      },
    });
    const first = await waitForJob((await enqueueVideoRender(boss, id, "story")) as string);
    expect(first.data).toEqual({ readingId: id, kind: "story" });
    expect(first.state).toBe("completed");
    const firstPath = (first.output as VideoRenderResult).path;
    let row = await getReading(database.db, id, new Date());
    expect(row?.storyRenderPath).toBe(firstPath);
    expect(row?.story).toMatchObject({ status: "done", stage: null, next: null, error: null });
    expect(row?.story.current?.source.parts).toEqual(["basic"]);
    // 영상 A 상태는 건드리지 않는다
    expect(row?.video.status).toBe("idle");
    expect(row?.renderPath).toBeNull();

    // 같은 판으로 렌더 작업이 또 들어와도(중복) 그릴 것이 없다
    const duplicate = await waitForJob((await enqueueVideoRender(boss, id, "story")) as string);
    expect(duplicate.output).toBeNull();

    // 심화편으로 새 판 → 그린 뒤 지금 판으로 올리고 예전 파일은 지운다
    await patchReading(database.db, id, {
      story: {
        status: "running",
        stage: "rendering",
        current: row?.story.current ?? null,
        next: version("story-b", ["basic", "deep"]),
        error: null,
      },
    });
    const second = await waitForJob((await enqueueVideoRender(boss, id, "story")) as string);
    const secondPath = (second.output as VideoRenderResult).path;
    expect(secondPath).not.toBe(firstPath);
    row = await getReading(database.db, id, new Date());
    expect(row?.storyRenderPath).toBe(secondPath);
    expect(row?.story.current?.source.parts).toEqual(["basic", "deep"]);
    expect(existsSync(secondPath)).toBe(true);
    expect(existsSync(firstPath)).toBe(false);
    expect(storyUpgrades).not.toContain(id);

    // 기본편 영상 B 렌더 중 심화편이 먼저 끝난 경우: 렌더 완료 시 onStoryNeedsUpgrade가 호출된다
    const racedId = await reading();
    await patchReading(database.db, racedId, {
      bookBasic: { ...IDLE_BOOK_PART, status: "done" },
      bookDeep: { ...IDLE_BOOK_PART, status: "done" },
      story: {
        status: "running",
        stage: "rendering",
        current: null,
        next: version("story-race", ["basic"]),
        error: null,
      },
    });
    const raced = await waitForJob((await enqueueVideoRender(boss, racedId, "story")) as string);
    expect(raced.state).toBe("completed");
    expect(storyUpgrades).toContain(racedId);
  }, 240_000);

  it("skips a reading that no longer exists and leaves no file", async () => {
    const id = newReadingId();
    const jobId = await enqueueVideoRender(boss, id);
    const job = await waitForJob(jobId as string);
    expect(job.state).toBe("completed");
    expect(job.output).toBeNull();
    expect(existsSync(join(renderDir, id))).toBe(false);
  }, 180_000);

  it("rejects a reading id that is not an opaque id", () => {
    expect(() => enqueueVideoRender(boss, "홍길동 1990-01-01")).toThrow();
    expect(() => readingRenderDir(renderDir, "../../etc")).toThrow();
  });
});

describe("retention sweeper", () => {
  it("deletes renders older than 24h and stale partials, keeps fresh and foreign files", async () => {
    const dir = await mkdtemp(join(tmpdir(), "paseo-sweep-"));
    try {
      const now = Date.now();
      const files: Record<string, number> = {
        "0123456789abcdef.mp4": now - 25 * 3600_000, // 지난 영상 → 삭제
        "fedcba9876543210.mp4": now - 23 * 3600_000, // 24시간 안 → 유지
        "0123456789abcdef.0a1b2c3d.partial.mp4": now - 60 * 60_000, // 죽은 렌더가 남긴 것 → 삭제
        "fedcba9876543210.0a1b2c3d.partial.mp4": now - 60_000, // 지금 쓰는 중 → 유지
        "notes.txt": now - 48 * 3600_000, // 이 모듈이 만든 이름이 아님 → 유지
      };
      for (const [name, mtime] of Object.entries(files)) {
        await writeFile(join(dir, name), "x");
        await utimes(join(dir, name), mtime / 1000, mtime / 1000);
      }
      const sweeper = startRetentionSweeper({ dir });
      const result = await sweeper.first;
      sweeper.stop();
      expect(result).toEqual({ readings: 0, folders: 0, deleted: 2, kept: 2, counters: 0, stalled: 0 });
      expect((await readdir(dir)).sort()).toEqual([
        "fedcba9876543210.0a1b2c3d.partial.mp4",
        "fedcba9876543210.mp4",
        "notes.txt",
      ]);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("deletes expired readings with their folders and folders nobody owns, keeps live ones", async () => {
    const dir = await mkdtemp(join(tmpdir(), "paseo-sweep-db-"));
    try {
      const expired = await reading(new Date(Date.now() - READING_TTL_MS - 60_000));
      const live = await reading();
      const orphan = newReadingId();
      for (const id of [expired, live, orphan]) {
        await mkdir(join(dir, id));
        await writeFile(join(dir, id, "0123456789abcdef.mp4"), "x");
      }
      await mkdir(join(dir, "not-a-reading"));
      const result = await sweepRetention({ dir, database });
      expect(result.readings).toBeGreaterThanOrEqual(1);
      expect(result.folders).toBe(2);
      expect(await getReading(database.db, expired, new Date(0))).toBeNull();
      expect((await readdir(dir)).sort()).toEqual([live, "not-a-reading"].sort());
      expect(await readdir(join(dir, live))).toEqual(["0123456789abcdef.mp4"]);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("does nothing when the render directory does not exist yet", async () => {
    const result = await sweepRetention({ dir: join(tmpdir(), `paseo-missing-${process.pid}`) });
    expect(result).toEqual({ readings: 0, folders: 0, deleted: 0, kept: 0, counters: 0, stalled: 0 });
  });
});
