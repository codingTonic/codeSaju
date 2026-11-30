// 라우트 처리기가 쓰는 의존성: DB, 작업 대기열(작업 넣기 전용 pg-boss), 시계, 설정.
// 개발 서버의 핫 리로드에서도 하나만 쓰도록 전역에 둔다. 테스트는 configureServer로 일부를 바꾼다.
import { type Database, requireEnv } from "@paseo/db";
import {
  createProducerBoss,
  enqueueReadingBook,
  enqueueReadingStory,
  enqueueReadingVideo,
  ensureReadingQueues,
  purgeReadingJobs,
} from "@paseo/db/queue";
import type { PgBoss } from "pg-boss";
import { getDatabase } from "@/lib/database";
import { configFromEnv, type ServerConfig } from "./config";

export interface JobQueue {
  startVideo(readingId: string): Promise<unknown>;
  startBook(readingId: string, part: "basic" | "deep"): Promise<unknown>;
  /** 영상 B(내 인생 이야기) 계획 작업 */
  startStory(readingId: string): Promise<unknown>;
  /** 이 풀이의 작업 기록을 네 큐(영상 A 자막·책·영상 B 계획·렌더)에서 모두 지운다(풀이를 지울 때) */
  purge(readingId: string): Promise<unknown>;
}

export interface ServerContext {
  database: Database;
  queue: JobQueue;
  config: ServerConfig;
  now: () => Date;
}

const globalForServer = globalThis as unknown as {
  paseoBoss?: Promise<PgBoss> | undefined;
  paseoServerOverrides?: Partial<ServerContext> | undefined;
};

/** pg-boss를 한 번만 띄우고 큐를 맞춘다(worker가 아직 안 떴어도 작업을 넣을 수 있게). */
function producerBoss(): Promise<PgBoss> {
  globalForServer.paseoBoss ??= (async () => {
    const boss = createProducerBoss(requireEnv("DATABASE_URL"));
    await boss.start();
    await ensureReadingQueues(boss);
    return boss;
  })().catch((error: unknown) => {
    globalForServer.paseoBoss = undefined;
    throw error;
  });
  return globalForServer.paseoBoss;
}

const bossQueue: JobQueue = {
  startVideo: async (readingId) => enqueueReadingVideo(await producerBoss(), readingId),
  startBook: async (readingId, part) => enqueueReadingBook(await producerBoss(), readingId, part),
  startStory: async (readingId) => enqueueReadingStory(await producerBoss(), readingId),
  purge: async (readingId) => purgeReadingJobs(await producerBoss(), readingId),
};

export function serverContext(): ServerContext {
  const overrides = globalForServer.paseoServerOverrides ?? {};
  return {
    database: overrides.database ?? getDatabase(),
    queue: overrides.queue ?? bossQueue,
    config: overrides.config ?? configFromEnv(),
    now: overrides.now ?? (() => new Date()),
  };
}

/** 테스트용: 시계·설정·대기열을 바꾼다. undefined를 주면 기본값으로 돌아간다. */
export function configureServer(overrides: Partial<ServerContext> | undefined): void {
  globalForServer.paseoServerOverrides = overrides;
}

/** 테스트·종료용: 띄운 pg-boss를 멈춘다. */
export async function stopServerQueue(): Promise<void> {
  const boss = globalForServer.paseoBoss;
  globalForServer.paseoBoss = undefined;
  if (boss) await (await boss).stop({ graceful: false });
}
