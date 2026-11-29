// 처음부터 끝까지: 풀이 저장 → 작업 넣기(web과 같은 상태 전이·큐 함수) → worker의 reading.video · video.render(실제
// ShortVideo 렌더 한 번) · reading.book(기본편 → 심화편) → 보관 기간이 지나면 정리. 대본 공급자(실제 검사 통과)를 쓴다.
// 다른 테스트 파일과 작업이 섞이지 않게 pg-boss 스키마를 따로 쓴다. Chrome Headless Shell이 필요하다.
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import {
  createDatabase,
  deleteReading,
  getReading,
  insertReading,
  READING_BUDGET_LIMIT,
  type ReadingRow,
  requireEnv,
  updateReadingIf,
} from "@paseo/db";
import { migrate } from "@paseo/db/migrate";
import {
  enqueueReadingBook,
  enqueueReadingVideo,
  ensureReadingQueues,
  READING_BOOK_QUEUE,
  READING_VIDEO_QUEUE,
} from "@paseo/db/queue";
import { totalFrames, VIDEO_FPS, VIDEO_HEIGHT, VIDEO_WIDTH } from "@paseo/video";
import { ensureRenderBrowser, probeVideo } from "@paseo/video/render";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { scriptedProvider } from "../src/ai/scripted.ts";
import { createBoss } from "../src/boss.ts";
import { registerReadingBook } from "../src/jobs/reading-book.ts";
import { registerReadingVideo } from "../src/jobs/reading-video.ts";
import { sweepRetention } from "../src/jobs/render-sweep.ts";
import { enqueueVideoRender, registerVideoRender, VIDEO_RENDER_QUEUE } from "../src/jobs/video-render.ts";

const url = requireEnv("TEST_DATABASE_URL");
const boss = createBoss(url, { schema: "pgboss_test_pipeline" });
const database = createDatabase(url, { max: 8 });
let renderDir = "";
let readingId = "";

beforeAll(async () => {
  await migrate(url);
  renderDir = await mkdtemp(join(tmpdir(), "paseo-pipeline-"));
  await ensureRenderBrowser();
  await boss.start();
  await ensureReadingQueues(boss);
  await registerVideoRender(boss, { renderDir, database, pollingIntervalSeconds: 0.5 });
  for (const queue of [READING_VIDEO_QUEUE, READING_BOOK_QUEUE, VIDEO_RENDER_QUEUE]) {
    await boss.deleteQueuedJobs(queue);
  }
  const deps = { database, providerFor: scriptedProvider };
  await registerReadingVideo(
    boss,
    { ...deps, enqueueRender: (id, props) => enqueueVideoRender(boss, { readingId: id, props }) },
    { pollingIntervalSeconds: 0.5 },
  );
  await registerReadingBook(boss, deps, { pollingIntervalSeconds: 0.5 });
}, 600_000);

afterAll(async () => {
  await boss.stop({ graceful: false });
  if (readingId) await deleteReading(database.db, readingId);
  await database.close();
  if (renderDir) await rm(renderDir, { recursive: true, force: true });
});

async function waitFor(test: (row: ReadingRow) => boolean, timeoutMs: number): Promise<ReadingRow> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const row = await getReading(database.db, readingId, new Date());
    if (!row) throw new Error("reading disappeared");
    if (test(row)) return row;
    if (
      row.video.status === "failed" ||
      row.bookBasic.status === "failed" ||
      row.bookDeep.status === "failed"
    ) {
      throw new Error(`job failed: ${row.video.error ?? row.bookBasic.error ?? row.bookDeep.error}`);
    }
    if (Date.now() > deadline) throw new Error("timed out");
    await new Promise((r) => setTimeout(r, 500));
  }
}

/** web의 시작 요청과 같은 전이: idle이면 queued로 바꾸고 바뀌었을 때만 작업을 넣는다. */
async function startVideo() {
  const outcome = await updateReadingIf(database.db, readingId, new Date(), (row) =>
    row.video.status === "idle" ? { video: { ...row.video, status: "queued" } } : null,
  );
  if (outcome?.changed) await enqueueReadingVideo(boss, readingId);
}

async function startBook(part: "basic" | "deep") {
  const key = part === "basic" ? "bookBasic" : "bookDeep";
  const outcome = await updateReadingIf(database.db, readingId, new Date(), (row) =>
    row[key].status === "idle" ? { [key]: { ...row[key], status: "queued" } } : null,
  );
  if (outcome?.changed) await enqueueReadingBook(boss, readingId, part);
}

describe("reading pipeline", () => {
  it(
    "makes the video (real ShortVideo render) and both book parts, then expires",
    async () => {
      readingId = (
        await insertReading(database.db, {
          name: "하루",
          birth: {
            calendar: "solar",
            year: 1992,
            month: 5,
            day: 17,
            isLeapMonth: false,
            hour: 14,
            minute: 30,
            gender: "female",
          },
          concern: { kind: "work", text: "이직을 할지 말지 고민이 많아요" },
          referenceDate: "2026-11-29",
          now: new Date(),
        })
      ).id;

      await Promise.all([startVideo(), startVideo(), startBook("basic"), startBook("basic")]);

      const basicDone = await waitFor((row) => row.bookBasic.status === "done", 120_000);
      expect(basicDone.bookBasic.chapters.every((c) => c.status === "done")).toBe(true);
      await startBook("deep");

      const finished = await waitFor(
        (row) => row.video.status === "done" && row.renderPath !== null && row.bookDeep.status === "done",
        15 * 60_000,
      );
      expect(finished.budgetSpent).toBeLessThanOrEqual(READING_BUDGET_LIMIT);
      const path = finished.renderPath as string;
      expect(dirname(path)).toBe(join(renderDir, readingId));
      const probe = await probeVideo(path);
      const props = finished.video.props;
      if (!props) throw new Error("no props");
      expect(probe.width).toBe(VIDEO_WIDTH);
      expect(probe.height).toBe(VIDEO_HEIGHT);
      expect(probe.frames).toBe(totalFrames(props));
      expect(probe.fps).toBe(VIDEO_FPS);

      // 영상 작업은 한 번만 돌았다(겹친 시작 요청)
      const videoJobs = await boss.findJobs(READING_VIDEO_QUEUE, { key: readingId });
      expect(videoJobs).toHaveLength(1);

      // 24시간이 지나면 정리가 줄과 폴더를 지운다
      await database.sql`update readings set expires_at = now() - interval '1 second' where id = ${readingId}`;
      const swept = await sweepRetention({ dir: renderDir, database });
      expect(swept.readings).toBeGreaterThanOrEqual(1);
      expect(existsSync(dirname(path))).toBe(false);
      expect(await getReading(database.db, readingId, new Date(0))).toBeNull();
      readingId = "";
    },
    20 * 60_000,
  );
});
