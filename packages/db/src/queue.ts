// 풀이 작업 대기열(pg-boss) 이름·입력·설정. web(작업 넣기·지우기)과 worker(작업 처리)가 같은 정의를 쓴다.
// 작업 입력에는 불투명한 풀이 id만 넣는다(개인정보는 readings 줄에만, 04 2.5). 렌더 입력(VideoProps)도 실행할 때 DB에서 읽는다 —
// 그래서 풀이 줄을 지우면 데이터가 모두 사라지고, 남은 작업 기록(id뿐)도 purgeReadingJobs로 함께 지운다.
import { PgBoss, type Queue, type QueueOptions } from "pg-boss";
import { READING_ID_PATTERN } from "./readings.ts";

export const READING_VIDEO_QUEUE = "reading.video";
export const READING_BOOK_QUEUE = "reading.book";
/** 영상 B(P23): 완성된 책에서 장면·자막을 고르고 검증한 뒤 video.render(kind story)에 넘긴다 */
export const READING_STORY_QUEUE = "reading.story";
export const VIDEO_RENDER_QUEUE = "video.render";

export type BookPart = "basic" | "deep";

export interface ReadingVideoJob {
  readingId: string;
}

export interface ReadingBookJob {
  readingId: string;
  part: BookPart;
}

export interface ReadingStoryJob {
  readingId: string;
}

/** 렌더할 영상: short = 영상 A(사주 여행, readings.video), story = 영상 B(내 인생 이야기, readings.story) */
export type RenderKind = "short" | "story";

/**
 * 렌더 작업 입력: 풀이 id와 영상 종류만. 영상 입력은 worker가 실행할 때 풀이 줄(video.props · story.next/current)에서 읽는다.
 * kind가 없으면 short(P22 이전에 넣은 작업과 같은 뜻).
 */
export interface VideoRenderJob {
  readingId: string;
  kind?: RenderKind;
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

export const VIDEO_RENDER_QUEUE_OPTIONS = {
  // 렌더 제한 10분 + 첫 번들·브라우저 준비 여유. 넘기면 pg-boss가 job.signal을 끊어 렌더를 멈춘다.
  expireInSeconds: 15 * 60,
  // 한 번만 다시 시도(브라우저가 잠깐 죽는 경우). 같은 입력이면 같은 파일 이름이라 중복 파일은 생기지 않는다.
  retryLimit: 1,
  retryDelay: 30,
  // 한 시간 안에 시작하지 못한 작업은 버린다(사용자는 이미 기다리지 않는다).
  retentionSeconds: 60 * 60,
  // 끝난 작업 기록은 보관 기간 24시간에 맞춰 지운다(04 2.3). 풀이를 지우면 그때 바로 지운다(purgeReadingJobs).
  deleteAfterSeconds: 24 * 60 * 60,
} satisfies QueueOptions;

/** 같은 풀이의 같은 작업은 대기·진행 중에 하나씩만(stately). 상태 전이(updateReadingIf)가 먼저 막고, 이것은 두 번째 울타리다. */
const QUEUE_DEFINITION: Omit<Queue, "name"> = { ...READING_QUEUE_OPTIONS, policy: "stately" };

/** 렌더 큐를 만들거나 설정을 맞춘다. */
export async function ensureVideoRenderQueue(boss: PgBoss): Promise<void> {
  if (!(await boss.getQueue(VIDEO_RENDER_QUEUE))) {
    await boss.createQueue(VIDEO_RENDER_QUEUE, VIDEO_RENDER_QUEUE_OPTIONS);
  } else await boss.updateQueue(VIDEO_RENDER_QUEUE, VIDEO_RENDER_QUEUE_OPTIONS);
}

/** 풀이 작업 큐(영상 A 자막·책·영상 B 계획·렌더)를 만들거나(있으면 그대로) 설정을 맞춘다. */
export async function ensureReadingQueues(boss: PgBoss): Promise<void> {
  for (const name of [READING_VIDEO_QUEUE, READING_BOOK_QUEUE, READING_STORY_QUEUE]) {
    if (!(await boss.getQueue(name))) await boss.createQueue(name, QUEUE_DEFINITION);
    else await boss.updateQueue(name, READING_QUEUE_OPTIONS);
  }
  await ensureVideoRenderQueue(boss);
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

/** 영상 B 계획 작업을 넣는다(같은 풀이는 대기·진행 중 하나씩). */
export function enqueueReadingStory(boss: PgBoss, readingId: string): Promise<string | null> {
  assertId(readingId);
  return boss.send(READING_STORY_QUEUE, { readingId } satisfies ReadingStoryJob, { singletonKey: readingId });
}

/** 렌더 작업을 넣는다. 돌려주는 값은 작업 id(넣지 못하면 null). 같은 입력이면 같은 파일이라 두 번 들어와도 한 번만 그린다. */
export function enqueueVideoRender(
  boss: PgBoss,
  readingId: string,
  kind: RenderKind = "short",
): Promise<string | null> {
  assertId(readingId);
  return boss.send(VIDEO_RENDER_QUEUE, { readingId, kind } satisfies VideoRenderJob);
}

export const READING_QUEUES = [
  READING_VIDEO_QUEUE,
  READING_BOOK_QUEUE,
  READING_STORY_QUEUE,
  VIDEO_RENDER_QUEUE,
] as const;

/**
 * 한 풀이의 작업 기록을 네 큐에서 모두 지운다(대기·진행·끝난 기록 모두). 지운 수를 돌려준다.
 * 진행 중이던 작업은 풀이가 지워진 것을 보고 스스로 멈춘다(렌더는 지움 감시, 글쓰기는 예산 기록이 실패).
 */
export async function purgeReadingJobs(boss: PgBoss, readingId: string): Promise<number> {
  assertId(readingId);
  let removed = 0;
  for (const name of READING_QUEUES) {
    if (!(await boss.getQueue(name))) continue;
    const jobs = await boss.findJobs<{ readingId: string }>(name, { data: { readingId }, limit: 1000 });
    if (jobs.length === 0) continue;
    const response = await boss.deleteJob(
      name,
      jobs.map((job) => job.id),
    );
    removed += response.affected;
  }
  return removed;
}

/** 작업을 넣기만 하는 쪽(web)의 pg-boss: 유지보수·일정 기능을 끄고 연결 수를 줄인다. */
export function createProducerBoss(connectionString: string): PgBoss {
  const boss = new PgBoss({ connectionString, max: 2, supervise: false, schedule: false });
  boss.on("error", (error) => console.error("[queue] pg-boss error:", error.message));
  return boss;
}
