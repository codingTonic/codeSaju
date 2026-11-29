// 풀이 작업 대기열(pg-boss) 이름·입력·설정. web(작업 넣기)과 worker(작업 처리)가 같은 정의를 쓴다.
// 작업 입력에는 불투명한 풀이 id만 넣는다(개인정보는 readings 줄에만, 04 2.5).
import { PgBoss, type Queue, type QueueOptions } from "pg-boss";
import { READING_ID_PATTERN } from "./readings.ts";

export const READING_VIDEO_QUEUE = "reading.video";
export const READING_BOOK_QUEUE = "reading.book";

export type BookPart = "basic" | "deep";

export interface ReadingVideoJob {
  readingId: string;
}

export interface ReadingBookJob {
  readingId: string;
  part: BookPart;
}

export const READING_QUEUE_OPTIONS = {
  // 책 한 편은 호출 여러 번(호출마다 최대 180초 + 대체 모델·기다림)이라 넉넉히 둔다.
  expireInSeconds: 30 * 60,
  // 프로세스가 죽었을 때만 다시 돈다(작업 안의 실패는 작업이 상태에 남기고 끝낸다).
  retryLimit: 1,
  retryDelay: 10,
  retentionSeconds: 60 * 60,
  deleteAfterSeconds: 24 * 60 * 60,
} satisfies QueueOptions;

/** 같은 풀이의 같은 작업은 대기·진행 중에 하나씩만(stately). 상태 전이(updateReadingIf)가 먼저 막고, 이것은 두 번째 울타리다. */
const QUEUE_DEFINITION: Omit<Queue, "name"> = { ...READING_QUEUE_OPTIONS, policy: "stately" };

/** 큐를 만들거나(있으면 그대로) 설정을 맞춘다. */
export async function ensureReadingQueues(boss: PgBoss): Promise<void> {
  for (const name of [READING_VIDEO_QUEUE, READING_BOOK_QUEUE]) {
    if (!(await boss.getQueue(name))) await boss.createQueue(name, QUEUE_DEFINITION);
    else await boss.updateQueue(name, READING_QUEUE_OPTIONS);
  }
}

function assertId(readingId: string) {
  if (!READING_ID_PATTERN.test(readingId)) throw new Error("잘못된 풀이 id");
}

export function enqueueReadingVideo(boss: PgBoss, readingId: string): Promise<string | null> {
  assertId(readingId);
  return boss.send(READING_VIDEO_QUEUE, { readingId } satisfies ReadingVideoJob, { singletonKey: readingId });
}

export function enqueueReadingBook(boss: PgBoss, readingId: string, part: BookPart): Promise<string | null> {
  assertId(readingId);
  return boss.send(READING_BOOK_QUEUE, { readingId, part } satisfies ReadingBookJob, {
    singletonKey: `${readingId}:${part}`,
  });
}

/** 작업을 넣기만 하는 쪽(web)의 pg-boss: 유지보수·일정 기능을 끄고 연결 수를 줄인다. */
export function createProducerBoss(connectionString: string): PgBoss {
  const boss = new PgBoss({ connectionString, max: 2, supervise: false, schedule: false });
  boss.on("error", (error) => console.error("[queue] pg-boss error:", error.message));
  return boss;
}
