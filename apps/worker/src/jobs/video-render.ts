// 숏폼 렌더 작업(video.render). 한 번에 한 편만 그린다(04 3장). 로그에는 작업 id·풀이 id·숫자만 남긴다(04 2.5).
// 결과는 RENDER_DIR/<풀이 id>/<입력 해시>.mp4 — 풀이마다 폴더를 따로 두어 지울 때 폴더째 지운다(04 2.3).
// DB를 주면: 시작 전에 풀이가 있는지 보고, 그리는 동안 풀이가 지워지면 렌더를 멈추고, 끝나면 풀이에 경로·완료를 적는다.
import { rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import { type Database, getReading, READING_ID_PATTERN, updateReadingIf } from "@paseo/db";
import type { VideoProps } from "@paseo/video";
import { DEFAULT_RENDER_TIMEOUT_MS, renderVideo } from "@paseo/video/render";
import type { PgBoss, QueueOptions } from "pg-boss";
import { errorSummary, JOB_MESSAGES } from "./messages.ts";

export const VIDEO_RENDER_QUEUE = "video.render";
/** 저장소 루트의 renders/(.gitignore에 있음). RENDER_DIR 환경변수로 바꾼다. */
export const DEFAULT_RENDER_DIR = resolve(import.meta.dirname, "../../../../renders");

export interface VideoRenderJob {
  /** 풀이의 불투명 id(개인정보 아님). 로그·결과 연결용 */
  readingId: string;
  props: VideoProps;
}

export interface VideoRenderResult {
  path: string;
  bytes: number;
  durationSeconds: number;
}

export const VIDEO_RENDER_QUEUE_OPTIONS = {
  // 렌더 제한 10분 + 첫 번들·브라우저 준비 여유. 넘기면 pg-boss가 job.signal을 끊어 렌더를 멈춘다.
  expireInSeconds: 15 * 60,
  // 한 번만 다시 시도(브라우저가 잠깐 죽는 경우). 같은 입력이면 같은 파일 이름이라 중복 파일은 생기지 않는다.
  retryLimit: 1,
  retryDelay: 30,
  // 한 시간 안에 시작하지 못한 작업은 버린다(사용자는 이미 기다리지 않는다).
  retentionSeconds: 60 * 60,
  // 끝난 작업 기록(입력 props 포함)은 보관 기간 24시간에 맞춰 지운다(04 2.3).
  deleteAfterSeconds: 24 * 60 * 60,
} satisfies QueueOptions;

export interface VideoRenderConfig {
  renderDir: string;
  /** 테스트용: 다른 Remotion 진입점·컴포지션 */
  entryPath?: string;
  compositionId?: string;
  timeoutMs?: number;
  concurrency?: number | string | null;
  pollingIntervalSeconds?: number;
  /** 풀이 상태를 읽고 쓰는 DB. 없으면 파일만 만든다(렌더 단독 테스트) */
  database?: Database;
  /** 그리는 동안 풀이가 지워졌는지 보는 간격(ms). 기본 3초 */
  deletionCheckMs?: number;
}

/** 풀이 하나의 렌더 폴더. id 모양을 먼저 확인한다(경로 탈출 방지, 04 2.3). */
export function readingRenderDir(renderDir: string, readingId: string): string {
  if (!READING_ID_PATTERN.test(readingId)) throw new Error("잘못된 풀이 id");
  return join(resolve(renderDir), readingId);
}

class ReadingDeletedError extends Error {
  constructor() {
    super("풀이가 지워져 렌더를 멈췄어요");
    this.name = "ReadingDeletedError";
  }
}

/** 그리는 동안 풀이가 지워지면 abort되는 신호(작업 자체의 취소 신호와 합침). */
function deletionWatch(config: VideoRenderConfig, readingId: string, jobSignal: AbortSignal) {
  const controller = new AbortController();
  const database = config.database;
  if (!database) return { signal: jobSignal, stop: () => {} };
  const timer = setInterval(() => {
    void getReading(database.db, readingId, new Date())
      .then((row) => {
        if (!row) controller.abort(new ReadingDeletedError());
      })
      .catch(() => undefined);
  }, config.deletionCheckMs ?? 3000);
  timer.unref();
  return { signal: AbortSignal.any([jobSignal, controller.signal]), stop: () => clearInterval(timer) };
}

/** 큐를 만들거나 설정을 맞추고 작업자를 붙인다. 돌려주는 값은 pg-boss 작업자 id. */
export async function registerVideoRender(boss: PgBoss, config: VideoRenderConfig): Promise<string> {
  await boss.createQueue(VIDEO_RENDER_QUEUE, VIDEO_RENDER_QUEUE_OPTIONS);
  await boss.updateQueue(VIDEO_RENDER_QUEUE, VIDEO_RENDER_QUEUE_OPTIONS);
  return boss.work<VideoRenderJob, VideoRenderResult | null>(
    VIDEO_RENDER_QUEUE,
    { localConcurrency: 1, batchSize: 1, pollingIntervalSeconds: config.pollingIntervalSeconds ?? 2 },
    async ([job]) => {
      if (!job) throw new Error("빈 작업");
      const { readingId, props } = job.data;
      if (typeof readingId !== "string" || !READING_ID_PATTERN.test(readingId))
        throw new Error("잘못된 풀이 id");
      const outDir = readingRenderDir(config.renderDir, readingId);
      const database = config.database;
      if (database && !(await getReading(database.db, readingId, new Date()))) {
        await rm(outDir, { recursive: true, force: true });
        return null;
      }
      const started = Date.now();
      const watch = deletionWatch(config, readingId, job.signal);
      let result: Awaited<ReturnType<typeof renderVideo>>;
      try {
        result = await renderVideo({
          props,
          outDir,
          timeoutMs: config.timeoutMs ?? DEFAULT_RENDER_TIMEOUT_MS,
          signal: watch.signal,
          ...(config.entryPath ? { entryPath: config.entryPath } : {}),
          ...(config.compositionId ? { compositionId: config.compositionId } : {}),
          ...(config.concurrency !== undefined ? { concurrency: config.concurrency } : {}),
        });
      } catch (error) {
        if (error instanceof ReadingDeletedError) {
          await rm(outDir, { recursive: true, force: true });
          return null;
        }
        console.error(
          `[worker] ${VIDEO_RENDER_QUEUE} ${job.id} reading=${readingId} error ${errorSummary(error)}`,
        );
        // 마지막 시도였으면 화면에 실패를 알린다(자막은 남아 있어 다시 시도하면 렌더만 다시 한다).
        if (database && job.retryCount >= VIDEO_RENDER_QUEUE_OPTIONS.retryLimit) {
          await updateReadingIf(database.db, readingId, new Date(), (row) =>
            row.video.status === "done"
              ? null
              : { video: { ...row.video, status: "failed", stage: null, error: JOB_MESSAGES.render } },
          ).catch(() => undefined);
        }
        throw error;
      } finally {
        watch.stop();
      }
      const seconds = ((Date.now() - started) / 1000).toFixed(1);
      console.log(
        `[worker] ${VIDEO_RENDER_QUEUE} ${job.id} reading=${readingId} ${result.cached ? "cached" : "rendered"} ${seconds}s ${result.bytes}B`,
      );
      if (database) {
        const saved = await updateReadingIf(database.db, readingId, new Date(), (row) => ({
          renderPath: result.path,
          video: { ...row.video, status: "done", stage: null, error: null },
        }));
        if (!saved) {
          // 그리는 사이 풀이가 지워졌다 → 만든 파일도 지운다(지운 풀이를 되살리지 않음).
          await rm(outDir, { recursive: true, force: true });
          return null;
        }
      }
      return { path: result.path, bytes: result.bytes, durationSeconds: result.durationSeconds };
    },
  );
}

/** 렌더 작업을 넣는다. 돌려주는 값은 작업 id(넣지 못하면 null). */
export function enqueueVideoRender(boss: PgBoss, job: VideoRenderJob): Promise<string | null> {
  if (!READING_ID_PATTERN.test(job.readingId)) throw new Error("잘못된 풀이 id");
  return boss.send(VIDEO_RENDER_QUEUE, job);
}
