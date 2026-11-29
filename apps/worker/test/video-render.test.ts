// video.render 작업을 실제 큐(TEST_DATABASE_URL)와 테스트 전용 작은 컴포지션으로 돌려 본다.
// Chrome Headless Shell이 필요하다(없으면 beforeAll에서 packages/video 아래로 내려받는다).
import { existsSync } from "node:fs";
import { mkdtemp, readdir, rm, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { requireEnv } from "@paseo/db";
import type { VideoProps } from "@paseo/video";
import { ensureRenderBrowser, probeVideo } from "@paseo/video/render";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createBoss } from "../src/boss.ts";
import { startRenderSweeper } from "../src/jobs/render-sweep.ts";
import {
  enqueueVideoRender,
  registerVideoRender,
  VIDEO_RENDER_QUEUE,
  type VideoRenderResult,
} from "../src/jobs/video-render.ts";

const tinyEntry = resolve(import.meta.dirname, "../../../packages/video/test/fixtures/tiny/index.ts");
const boss = createBoss(requireEnv("TEST_DATABASE_URL"));
let renderDir = "";

beforeAll(async () => {
  renderDir = await mkdtemp(join(tmpdir(), "paseo-worker-render-"));
  await ensureRenderBrowser();
  await boss.start();
  await registerVideoRender(boss, {
    renderDir,
    entryPath: tinyEntry,
    compositionId: "Tiny",
    concurrency: 1,
    pollingIntervalSeconds: 0.5,
  });
  // 이전 실행이 남긴 작업이 이번 테스트 작업보다 먼저 잡히지 않게 비운다(테스트 DB 전용).
  await boss.deleteQueuedJobs(VIDEO_RENDER_QUEUE);
}, 600_000);

afterAll(async () => {
  await boss.stop({ graceful: false });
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
  it("renders the enqueued props to an MP4 in RENDER_DIR", async () => {
    const props = { label: "worker" } as unknown as VideoProps;
    const id = await enqueueVideoRender(boss, { readingId: "reading_test_0001", props });
    expect(id).toBeTruthy();
    const job = await waitForJob(id as string);
    expect(job.state).toBe("completed");
    const output = job.output as VideoRenderResult;
    expect(output.path.startsWith(renderDir)).toBe(true);
    expect(existsSync(output.path)).toBe(true);
    expect(output.bytes).toBeGreaterThan(0);
    expect(output.durationSeconds).toBe(1);
    expect((await probeVideo(output.path)).durationSeconds).toBeCloseTo(1, 1);
  }, 180_000);

  it("rejects a reading id that is not an opaque id", () => {
    const props = { label: "x" } as unknown as VideoProps;
    expect(() => enqueueVideoRender(boss, { readingId: "홍길동 1990-01-01", props })).toThrow();
  });
});

describe("render retention sweeper", () => {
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
      const sweeper = startRenderSweeper({ dir });
      const result = await sweeper.first;
      sweeper.stop();
      expect(result).toEqual({ deleted: 2, kept: 2 });
      expect((await readdir(dir)).sort()).toEqual([
        "fedcba9876543210.0a1b2c3d.partial.mp4",
        "fedcba9876543210.mp4",
        "notes.txt",
      ]);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("does nothing when the render directory does not exist yet", async () => {
    const sweeper = startRenderSweeper({ dir: join(tmpdir(), `paseo-missing-${process.pid}`) });
    await expect(sweeper.first).resolves.toEqual({ deleted: 0, kept: 0 });
    sweeper.stop();
  });
});
