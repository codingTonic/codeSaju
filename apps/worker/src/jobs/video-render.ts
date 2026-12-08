// 숏폼 렌더 작업(video.render). 한 번에 한 편만 그린다(04 3장). 로그에는 작업 id·풀이 id·숫자만 남긴다(04 2.5).
// 작업 입력은 풀이 id뿐이고 영상 입력(VideoProps)은 시작할 때 풀이 줄에서 읽는다 — 대기열 기록에 영상 재료가 남지 않는다.
// 결과는 RENDER_DIR/<풀이 id>/<입력 해시>.mp4 — 풀이마다 폴더를 따로 두어 지울 때 폴더째 지운다(04 2.3).
// 시작 전에 풀이가 있는지 보고, 그리는 동안 풀이가 지워지면 렌더를 멈추고, 끝나면 풀이에 경로·완료를 적는다.
import { rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import { type Database, getReading, READING_ID_PATTERN, type ReadingRow, updateReadingIf } from "@paseo/db";
import {
  enqueueVideoRender as enqueueRenderJob,
  ensureVideoRenderQueue,
  type RenderKind,
  VIDEO_RENDER_QUEUE,
  VIDEO_RENDER_QUEUE_OPTIONS,
  type VideoRenderJob,
} from "@paseo/db/queue";
import { COMPOSITION_ID, STORY_COMPOSITION_ID } from "@paseo/video";
import { DEFAULT_RENDER_TIMEOUT_MS, renderVideo } from "@paseo/video/render";
import type { PgBoss } from "pg-boss";
import { errorSummary, JOB_MESSAGES } from "./messages.ts";

export { VIDEO_RENDER_QUEUE, VIDEO_RENDER_QUEUE_OPTIONS, type VideoRenderJob };
/** 저장소 루트의 renders/(.gitignore에 있음). RENDER_DIR 환경변수로 바꾼다. */
export const DEFAULT_RENDER_DIR = resolve(import.meta.dirname, "../../../../renders");

export interface VideoRenderResult {
  path: string;
  bytes: number;
  durationSeconds: number;
}

export interface VideoRenderConfig {
  renderDir: string;
  /** 테스트용: 다른 Remotion 진입점·컴포지션(주면 영상 A·B 모두 이 컴포지션으로 그린다) */
  entryPath?: string;
  compositionId?: string;
  timeoutMs?: number;
  concurrency?: number | string | null;
  pollingIntervalSeconds?: number;
  /** 풀이 상태(영상 입력 포함)를 읽고 쓰는 DB */
  database: Database;
  /** 그리는 동안 풀이가 지워졌는지 보는 간격(ms). 기본 3초 */
  deletionCheckMs?: number;
  /** 영상 B 렌더가 끝난 뒤 책 심화편이 이미 완료돼 새 판이 필요할 때 호출(경합 방지). 실패해도 렌더 완료에는 영향이 없다. */
  onStoryNeedsUpgrade?: (readingId: string) => Promise<unknown>;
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

/**
 * 영상 종류별로 그릴 입력과 저장 방법(P23: 영상 A short · 영상 B story가 같은 렌더러·같은 큐를 쓴다 — 한 번에 한 편씩).
 * 영상 B는 새 판(next)이 있으면 그것을, 없으면 아직 파일이 없는 지금 판(current)을 그린다.
 */
function renderTarget(row: ReadingRow, kind: RenderKind) {
  if (kind === "story") {
    const props = row.story.next?.props ?? (row.storyRenderPath ? null : (row.story.current?.props ?? null));
    return { props, compositionId: STORY_COMPOSITION_ID, running: row.story.status === "running" };
  }
  return { props: row.video.props, compositionId: COMPOSITION_ID, running: row.video.status === "running" };
}

/** 큐를 만들거나 설정을 맞추고 작업자를 붙인다. 돌려주는 값은 pg-boss 작업자 id. */
export async function registerVideoRender(boss: PgBoss, config: VideoRenderConfig): Promise<string> {
  await ensureVideoRenderQueue(boss);
  return boss.work<VideoRenderJob, VideoRenderResult | null>(
    VIDEO_RENDER_QUEUE,
    { localConcurrency: 1, batchSize: 1, pollingIntervalSeconds: config.pollingIntervalSeconds ?? 2 },
    async ([job]) => {
      if (!job) throw new Error("빈 작업");
      const { readingId } = job.data;
      const kind: RenderKind = job.data.kind === "story" ? "story" : "short";
      if (typeof readingId !== "string" || !READING_ID_PATTERN.test(readingId))
        throw new Error("잘못된 풀이 id");
      const outDir = readingRenderDir(config.renderDir, readingId);
      const { database } = config;
      const row = await getReading(database.db, readingId, new Date());
      const target = row ? renderTarget(row, kind) : null;
      const props = target?.props;
      if (!row || !target || !props) {
        // 지워졌거나(폴더도 지움) 영상 입력이 없다(자막을 다시 쓰는 중 등) → 그릴 것이 없다
        if (!row) await rm(outDir, { recursive: true, force: true });
        return null;
      }
      // 렌더를 시작했음을 남긴다(멈춘 작업 찾기의 기준 시각, render-sweep)
      await updateReadingIf(database.db, readingId, new Date(), (current) =>
        kind === "story"
          ? current.story.status === "running"
            ? { story: current.story }
            : null
          : current.video.status === "running"
            ? { video: current.video }
            : null,
      );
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
          // 테스트는 작은 컴포지션 하나(config.compositionId)로 두 종류를 모두 그린다
          compositionId: config.compositionId ?? target.compositionId,
          ...(config.concurrency !== undefined ? { concurrency: config.concurrency } : {}),
        });
      } catch (error) {
        if (error instanceof ReadingDeletedError) {
          await rm(outDir, { recursive: true, force: true });
          return null;
        }
        console.error(
          `[worker] ${VIDEO_RENDER_QUEUE} ${job.id} reading=${readingId} kind=${kind} error ${errorSummary(error)}`,
        );
        // 마지막 시도였으면 화면에 실패를 알린다(자막·계획은 남아 있어 다시 시도하면 렌더만 다시 한다).
        // 한 영상의 실패는 다른 영상 상태를 건드리지 않는다.
        if (job.retryCount >= VIDEO_RENDER_QUEUE_OPTIONS.retryLimit) {
          await updateReadingIf(database.db, readingId, new Date(), (current) =>
            kind === "story"
              ? current.story.status === "done"
                ? null
                : { story: { ...current.story, status: "failed", stage: null, error: JOB_MESSAGES.render } }
              : current.video.status === "done"
                ? null
                : { video: { ...current.video, status: "failed", stage: null, error: JOB_MESSAGES.render } },
          ).catch(() => undefined);
        }
        throw error;
      } finally {
        watch.stop();
      }
      const seconds = ((Date.now() - started) / 1000).toFixed(1);
      console.log(
        `[worker] ${VIDEO_RENDER_QUEUE} ${job.id} reading=${readingId} kind=${kind} ${result.cached ? "cached" : "rendered"} ${seconds}s ${result.bytes}B`,
      );
      let replaced: string | null = null;
      const saved = await updateReadingIf(database.db, readingId, new Date(), (current) => {
        if (kind === "short")
          return {
            renderPath: result.path,
            video: { ...current.video, status: "done", stage: null, error: null },
          };
        // 영상 B: 새 판을 지금 판으로 올리고(파일과 미리보기가 같은 판), 예전 판 파일은 뒤에서 지운다
        replaced =
          current.storyRenderPath && current.storyRenderPath !== result.path ? current.storyRenderPath : null;
        return {
          storyRenderPath: result.path,
          story: {
            ...current.story,
            current: current.story.next ?? current.story.current,
            next: null,
            status: "done",
            stage: null,
            error: null,
          },
        };
      });
      if (!saved) {
        // 그리는 사이 풀이가 지워졌다 → 만든 파일도 지운다(지운 풀이를 되살리지 않음).
        await rm(outDir, { recursive: true, force: true });
        return null;
      }
      if (replaced) await rm(replaced, { force: true }).catch(() => undefined);
      // 기본편 영상 B를 그리는 사이에 심화편이 끝났으면(autoStartStory가 running이라 건너뛴 경우) 곧바로 새 판을 시작한다.
      if (
        kind === "story" &&
        config.onStoryNeedsUpgrade &&
        saved.row.bookDeep.status === "done" &&
        !saved.row.story.current?.source.parts.includes("deep")
      ) {
        await config.onStoryNeedsUpgrade(readingId).catch((error: unknown) => {
          console.error(
            `[worker] ${VIDEO_RENDER_QUEUE} ${job.id} reading=${readingId} story-upgrade error ${errorSummary(error)}`,
          );
        });
      }
      return { path: result.path, bytes: result.bytes, durationSeconds: result.durationSeconds };
    },
  );
}

/** 렌더 작업을 넣는다(풀이 id·영상 종류만). 돌려주는 값은 작업 id(넣지 못하면 null). */
export function enqueueVideoRender(
  boss: PgBoss,
  readingId: string,
  kind: RenderKind = "short",
): Promise<string | null> {
  return enqueueRenderJob(boss, readingId, kind);
}
