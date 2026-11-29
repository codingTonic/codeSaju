// reading.video: 숏폼 자막을 쓰고(검사 통과까지, 호출당 최대 2번) 영상 입력(VideoProps)을 만든 뒤 video.render에 넘긴다.
// 상태: queued → running/writing → running/rendering → done(렌더 작업이 마침) · 실패하면 failed + 한국어 문구.
// 자막이 이미 있으면(렌더만 실패한 경우) 다시 쓰지 않고 렌더만 다시 넣는다. 로그에는 풀이 id·숫자만(04 2.5).
import { getReading, patchReading, type StoredVideo } from "@paseo/db";
import { READING_VIDEO_QUEUE, type ReadingVideoJob } from "@paseo/db/queue";
import { buildVideoProps, type VideoProps } from "@paseo/video";
import { writeVideoScript } from "@paseo/writer";
import type { PgBoss } from "pg-boss";
import { ReadingBudget } from "../ai/budget.ts";
import { errorSummary, JOB_MESSAGES } from "./messages.ts";
import {
  checkOf,
  failureMessage,
  nowOf,
  type ReadingJobDeps,
  readingOf,
  remainingBudget,
} from "./reading-common.ts";
import { withReadingLock } from "./reading-lock.ts";

export interface ReadingVideoDeps extends ReadingJobDeps {
  /** 렌더 작업을 넣는다(video.render) */
  enqueueRender: (readingId: string, props: VideoProps) => Promise<unknown>;
}

export type VideoJobOutcome = "gone" | "done" | "rendering" | "failed";

const failed = (video: StoredVideo, error: string): StoredVideo => ({
  ...video,
  status: "failed",
  stage: null,
  error,
});

export async function runReadingVideo(deps: ReadingVideoDeps, readingId: string): Promise<VideoJobOutcome> {
  const { db } = deps.database;
  const first = await getReading(db, readingId, nowOf(deps));
  if (!first) return "gone";
  if (first.video.status === "done") return "done";

  // 자막은 이미 있음 → 렌더만 다시
  if (first.video.props) {
    const video: StoredVideo = { ...first.video, status: "running", stage: "rendering", error: null };
    if (!(await patchReading(db, readingId, { video }))) return "gone";
    await deps.enqueueRender(readingId, first.video.props);
    return "rendering";
  }

  return withReadingLock(deps.database, readingId, async () => {
    // 잠금을 얻는 동안 책 작업이 예산을 썼을 수 있어 다시 읽는다.
    const row = await getReading(db, readingId, nowOf(deps));
    if (!row) return "gone";
    const writing: StoredVideo = { ...row.video, status: "running", stage: "writing", error: null };
    if (!(await patchReading(db, readingId, { video: writing }))) return "gone";

    const { reading, concern } = readingOf(row);
    const provider = deps.providerFor(reading, concern);
    if (!provider) {
      await patchReading(db, readingId, { video: failed(writing, JOB_MESSAGES.unavailable) });
      return "failed";
    }
    const budget = new ReadingBudget(db, readingId, remainingBudget(row));
    const result = await writeVideoScript(reading, concern, { provider, check: checkOf(deps), budget });
    await budget.flush();
    if (budget.readingDeleted) return "gone";
    console.log(
      `[worker] ${READING_VIDEO_QUEUE} reading=${readingId} ${result.status} attempts=${result.call.attempts.length} calls=${budget.spent}`,
    );

    if (result.status === "unavailable") {
      await patchReading(db, readingId, { video: failed(writing, JOB_MESSAGES.videoNoCast) });
      return "failed";
    }
    if (result.status === "failed" || !result.script || !result.storyboard) {
      const message = failureMessage([result.call], result.halted, JOB_MESSAGES.videoCheck);
      await patchReading(db, readingId, { video: failed(writing, message) });
      return "failed";
    }
    const props = buildVideoProps(reading, concern?.kind ?? null, result.storyboard, result.script);
    const rendering: StoredVideo = {
      status: "running",
      stage: "rendering",
      props,
      script: result.script,
      error: null,
    };
    if (!(await patchReading(db, readingId, { video: rendering }))) return "gone";
    await deps.enqueueRender(readingId, props);
    return "rendering";
  });
}

/**
 * 작업 안에서 예상하지 못한 오류: 상태를 실패로 남긴다(화면의 다시 시도가 동작하게). pg-boss 재시도는 하지 않는다 —
 * 같은 오류로 예산만 다시 쓰게 되므로. 프로세스가 죽은 경우는 pg-boss 만료·재시도(retryLimit 1)가 맡는다.
 */
async function markFailed(deps: ReadingJobDeps, readingId: string, error: unknown) {
  console.error(`[worker] ${READING_VIDEO_QUEUE} reading=${readingId} error ${errorSummary(error)}`);
  const row = await getReading(deps.database.db, readingId, nowOf(deps));
  if (row && row.video.status !== "done") {
    await patchReading(deps.database.db, readingId, { video: failed(row.video, JOB_MESSAGES.internal) });
  }
}

export async function registerReadingVideo(
  boss: PgBoss,
  deps: ReadingVideoDeps,
  options: { concurrency?: number; pollingIntervalSeconds?: number } = {},
): Promise<string> {
  return boss.work<ReadingVideoJob>(
    READING_VIDEO_QUEUE,
    {
      localConcurrency: options.concurrency ?? 2,
      batchSize: 1,
      pollingIntervalSeconds: options.pollingIntervalSeconds ?? 1,
    },
    async ([job]) => {
      if (!job) return;
      const { readingId } = job.data;
      try {
        await runReadingVideo(deps, readingId);
      } catch (error) {
        await markFailed(deps, readingId, error).catch(() => undefined);
      }
    },
  );
}
