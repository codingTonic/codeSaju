// 보관 기간 정리: 시작할 때 한 번 + 5분마다(04 2.3, 방문자가 없어도 지운다). 렌더 폴더는 노드마다 따로라
// 큐 일정이 아니라 프로세스 안 타이머로 돈다.
// 1) 24시간 지난 풀이 줄을 지우고 그 렌더 폴더도 지운다
// 2) 주인(살아 있는 풀이)이 없는 렌더 폴더를 지운다 — 이름이 풀이 id 모양인 폴더만(경로 탈출·남의 폴더 방지)
// 3) 남은 폴더와 맨 위 폴더에서 24시간 지난 영상·쓰다 만 파일을 지운다(@paseo/video sweepRenders)
// 4) 어제보다 앞선 요청 상한 카운터(주소 해시)를 지운다
// 5) 멈춘 작업(진행 중 15분·대기 65분 넘게 그대로)을 실패로 바꾼다 — 화면의 '이어서 쓰기'·다시 시도가 동작하게
// 만료로 지운 풀이의 대기열 기록(풀이 id뿐)도 purgeJobs를 주면 함께 지운다.
import { readdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { koreanToday } from "@paseo/content";
import {
  type Database,
  deleteExpiredReadings,
  failStaleJobs,
  liveReadingIds,
  pruneRateCounters,
  READING_ID_PATTERN,
} from "@paseo/db";
import { RENDER_RETENTION_MS, sweepRenders } from "@paseo/video/render";
import { errorSummary, JOB_MESSAGES } from "./messages.ts";
import { readingRenderDir } from "./video-render.ts";

export const SWEEP_INTERVAL_MS = 5 * 60_000;

export interface RetentionOptions {
  dir: string;
  /** 없으면 파일 정리(3)만 한다 */
  database?: Database;
  retentionMs?: number;
  now?: () => Date;
  /** 지운 풀이의 대기열 기록을 지운다(worker: purgeReadingJobs) */
  purgeJobs?: (readingId: string) => Promise<unknown>;
}

export interface RetentionResult {
  /** 지운 만료 풀이 수 */
  readings: number;
  /** 지운 렌더 폴더 수(만료 풀이 + 주인 없는 폴더) */
  folders: number;
  /** 지운 파일 수 / 남긴 파일 수 */
  deleted: number;
  kept: number;
  /** 지운 요청 상한 카운터 줄 수 */
  counters: number;
  /** 실패로 바꾼 멈춘 작업 수 */
  stalled: number;
}

async function readingFolders(dir: string): Promise<string[]> {
  try {
    const entries = await readdir(dir, { withFileTypes: true });
    return entries.filter((e) => e.isDirectory() && READING_ID_PATTERN.test(e.name)).map((e) => e.name);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

export async function sweepRetention(options: RetentionOptions): Promise<RetentionResult> {
  const now = options.now?.() ?? new Date();
  const retentionMs = options.retentionMs ?? RENDER_RETENTION_MS;
  const result: RetentionResult = { readings: 0, folders: 0, deleted: 0, kept: 0, counters: 0, stalled: 0 };
  let folders = await readingFolders(options.dir);

  if (options.database) {
    const { db } = options.database;
    const expired = await deleteExpiredReadings(db, now);
    result.readings = expired.length;
    if (options.purgeJobs) for (const { id } of expired) await options.purgeJobs(id);
    const live = await liveReadingIds(db, folders, now);
    const doomed = new Set([...expired.map((r) => r.id), ...folders.filter((id) => !live.has(id))]);
    for (const id of doomed) {
      const path = readingRenderDir(options.dir, id);
      const existed = folders.includes(id);
      await rm(path, { recursive: true, force: true });
      if (existed) result.folders += 1;
    }
    folders = folders.filter((id) => !doomed.has(id));
    const yesterday = koreanToday(new Date(now.getTime() - 24 * 60 * 60_000));
    result.counters = await pruneRateCounters(db, yesterday);
    result.stalled = await failStaleJobs(db, now, JOB_MESSAGES.stalled);
  }

  for (const dir of [options.dir, ...folders.map((id) => join(options.dir, id))]) {
    const files = await sweepRenders({ dir, retentionMs, now: now.getTime() });
    result.deleted += files.deleted;
    result.kept += files.kept;
  }
  return result;
}

export interface RetentionSweeper {
  /** 시작할 때 한 번 돈 정리의 결과 */
  first: Promise<RetentionResult>;
  stop(): void;
}

export function startRetentionSweeper(options: RetentionOptions & { intervalMs?: number }): RetentionSweeper {
  const sweep = async () => {
    const result = await sweepRetention(options);
    if (result.readings + result.folders + result.deleted + result.counters + result.stalled > 0) {
      console.log(
        `[worker] retention sweep readings=${result.readings} folders=${result.folders} files=${result.deleted} kept=${result.kept} counters=${result.counters} stalled=${result.stalled}`,
      );
    }
    return result;
  };
  const report = (error: unknown) => console.error(`[worker] retention sweep failed: ${errorSummary(error)}`);
  const first = sweep();
  first.catch(report);
  const timer = setInterval(() => void sweep().catch(report), options.intervalMs ?? SWEEP_INTERVAL_MS);
  timer.unref();
  return { first, stop: () => clearInterval(timer) };
}
