// 숏폼 렌더 작업(video.render). 한 번에 한 편만 그린다(04 3장). 로그에는 작업 id·풀이 id·숫자만 남긴다(04 2.5).
import { resolve } from "node:path";
import type { VideoProps } from "@paseo/video";
import { DEFAULT_RENDER_TIMEOUT_MS, renderVideo } from "@paseo/video/render";
import type { PgBoss, QueueOptions } from "pg-boss";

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

/** 풀이 id 모양: URL-safe 문자 8~64자. 로그에 그대로 찍어도 되는 값만 받는다. */
const READING_ID = /^[A-Za-z0-9_-]{8,64}$/;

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
}

/** 큐를 만들거나 설정을 맞추고 작업자를 붙인다. 돌려주는 값은 pg-boss 작업자 id. */
export async function registerVideoRender(boss: PgBoss, config: VideoRenderConfig): Promise<string> {
  await boss.createQueue(VIDEO_RENDER_QUEUE, VIDEO_RENDER_QUEUE_OPTIONS);
  await boss.updateQueue(VIDEO_RENDER_QUEUE, VIDEO_RENDER_QUEUE_OPTIONS);
  return boss.work<VideoRenderJob, VideoRenderResult>(
    VIDEO_RENDER_QUEUE,
    { localConcurrency: 1, batchSize: 1, pollingIntervalSeconds: config.pollingIntervalSeconds ?? 2 },
    async ([job]) => {
      if (!job) throw new Error("빈 작업");
      const { readingId, props } = job.data;
      if (typeof readingId !== "string" || !READING_ID.test(readingId)) throw new Error("잘못된 풀이 id");
      const started = Date.now();
      const result = await renderVideo({
        props,
        outDir: config.renderDir,
        timeoutMs: config.timeoutMs ?? DEFAULT_RENDER_TIMEOUT_MS,
        signal: job.signal,
        ...(config.entryPath ? { entryPath: config.entryPath } : {}),
        ...(config.compositionId ? { compositionId: config.compositionId } : {}),
        ...(config.concurrency !== undefined ? { concurrency: config.concurrency } : {}),
      });
      const seconds = ((Date.now() - started) / 1000).toFixed(1);
      console.log(
        `[worker] ${VIDEO_RENDER_QUEUE} ${job.id} reading=${readingId} ${result.cached ? "cached" : "rendered"} ${seconds}s ${result.bytes}B`,
      );
      return { path: result.path, bytes: result.bytes, durationSeconds: result.durationSeconds };
    },
  );
}

/** 렌더 작업을 넣는다. 돌려주는 값은 작업 id(넣지 못하면 null). */
export function enqueueVideoRender(boss: PgBoss, job: VideoRenderJob): Promise<string | null> {
  if (!READING_ID.test(job.readingId)) throw new Error("잘못된 풀이 id");
  return boss.send(VIDEO_RENDER_QUEUE, job);
}
