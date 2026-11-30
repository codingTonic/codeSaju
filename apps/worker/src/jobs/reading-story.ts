// reading.story(P23): 완성된 책(기본편, 끝났으면 심화편까지)으로 영상 B 계획을 만들고 검증한 뒤 video.render(kind story)에 넘긴다.
// - 같은 책(내용 해시가 같음)으로 이미 만든 판이 있으면 다시 만들지 않는다(중복 방지). 계획만 있고 렌더가 안 됐으면 렌더만 다시 넣는다.
// - 실패해도 책·영상 A는 그대로, 이미 보이던 영상 B 판(current)도 그대로 둔다(심화편으로 다시 만들다 실패한 경우).
// 상태: queued → running/planning → running/rendering → done(렌더 작업이 마침). 로그에는 풀이 id·숫자만(04 2.5).
import { getReading, patchReading, type ReadingRow, type StoredStory, updateReadingIf } from "@paseo/db";
import { READING_STORY_QUEUE, type ReadingStoryJob } from "@paseo/db/queue";
import { buildStoryProps } from "@paseo/video";
import { type BookPartResult, bookSource, type StoryPlan, writeBookStory } from "@paseo/writer";
import type { PgBoss } from "pg-boss";
import { ReadingBudget } from "../ai/budget.ts";
import { errorSummary, JOB_MESSAGES } from "./messages.ts";
import { checkOf, nowOf, type ReadingJobDeps, readingOf } from "./reading-common.ts";
import { withReadingLock } from "./reading-lock.ts";

export interface ReadingStoryDeps extends ReadingJobDeps {
  /** 렌더 작업을 넣는다(video.render kind story, 풀이 id만) */
  enqueueRender: (readingId: string) => Promise<unknown>;
}

export type StoryJobOutcome = "gone" | "done" | "rendering" | "failed" | "waiting";

/** 이 풀이의 다 쓴 책 편(기본편 필수, 심화편은 끝났을 때만). */
export function bookParts(row: ReadingRow): { part: "basic" | "deep"; result: BookPartResult }[] | null {
  if (row.bookBasic.status !== "done" || !row.bookBasic.result) return null;
  const parts: { part: "basic" | "deep"; result: BookPartResult }[] = [
    { part: "basic", result: row.bookBasic.result as BookPartResult },
  ];
  if (row.bookDeep.status === "done" && row.bookDeep.result)
    parts.push({ part: "deep", result: row.bookDeep.result as BookPartResult });
  return parts;
}

const failed = (story: StoredStory, error: string, lastFailure?: unknown): StoredStory => ({
  ...story,
  status: "failed",
  stage: null,
  next: null,
  error,
  ...(lastFailure === undefined ? {} : { lastFailure }),
});

/** 실패 기록(운영자용): 뺀 장면·검증 문제 수·책-계산 충돌 — 문장 원문은 남기지 않는다. */
function failureSummary(result: Awaited<ReturnType<typeof writeBookStory>>) {
  return {
    failure: result.failure,
    dropped: result.validation?.dropped ?? [],
    problems:
      result.validation?.scenes
        .filter((s) => !s.ok)
        .map((s) => ({ id: s.id, problems: s.problems.length })) ?? [],
    bookConflicts: result.validation?.bookConflicts.length ?? 0,
    attempts: result.attempts.length,
  };
}

export async function runReadingStory(deps: ReadingStoryDeps, readingId: string): Promise<StoryJobOutcome> {
  const { db } = deps.database;
  const first = await getReading(db, readingId, nowOf(deps));
  if (!first) return "gone";
  const parts = bookParts(first);
  if (!parts) {
    await patchReading(db, readingId, { story: failed(first.story, JOB_MESSAGES.storyNeedsBook) });
    return "waiting";
  }
  const { bookHash } = bookSource(parts);
  // 같은 책으로 이미 완성 → 할 일 없음
  if (first.story.current?.source.bookHash === bookHash && first.storyRenderPath && !first.story.next) {
    await patchReading(db, readingId, {
      story: { ...first.story, status: "done", stage: null, error: null },
    });
    return "done";
  }
  // 같은 책으로 계획만 있음 → 렌더만 다시
  if (first.story.next?.source.bookHash === bookHash) {
    const story: StoredStory = { ...first.story, status: "running", stage: "rendering", error: null };
    if (!(await patchReading(db, readingId, { story }))) return "gone";
    await deps.enqueueRender(readingId);
    return "rendering";
  }

  return withReadingLock(deps.database, readingId, async () => {
    const row = await getReading(db, readingId, nowOf(deps));
    if (!row) return "gone";
    const planning: StoredStory = {
      ...row.story,
      status: "running",
      stage: "planning",
      next: null,
      error: null,
    };
    if (!(await patchReading(db, readingId, { story: planning }))) return "gone";
    const { reading, concern } = readingOf(row);
    if (!reading.cast) {
      await patchReading(db, readingId, { story: failed(planning, JOB_MESSAGES.videoNoCast) });
      return "failed";
    }
    const provider = deps.providerFor(reading, concern);
    if (!provider) {
      await patchReading(db, readingId, { story: failed(planning, JOB_MESSAGES.unavailable) });
      return "failed";
    }
    const budget = new ReadingBudget(db, row, "story");
    const latest = bookParts(row) ?? parts;
    const result = await writeBookStory(
      {
        reading,
        concern: concern ? { kind: concern.kind, hasText: concern.text !== null } : null,
        bookId: readingId,
        parts: latest,
      },
      { provider, check: checkOf(deps), budget },
    );
    await budget.flush();
    if (budget.readingDeleted) return "gone";
    console.log(
      `[worker] ${READING_STORY_QUEUE} reading=${readingId} ${result.status}${result.failure ? `(${result.failure})` : ""} scenes=${result.plan?.scenes.length ?? 0} calls=${budget.spent}`,
    );
    if (result.status !== "done" || !result.plan) {
      const message =
        result.halted || result.failure === "provider"
          ? JOB_MESSAGES.provider
          : result.failure === "budget"
            ? JOB_MESSAGES.budget
            : result.failure === "too-few-scenes"
              ? JOB_MESSAGES.storyTooFew
              : JOB_MESSAGES.storyCheck;
      await patchReading(db, readingId, { story: failed(planning, message, failureSummary(result)) });
      return "failed";
    }
    const plan: StoryPlan = result.plan;
    const props = buildStoryProps(reading, plan);
    const rendering: StoredStory = {
      ...planning,
      status: "running",
      stage: "rendering",
      next: { props, plan, source: { parts: plan.parts, bookHash: plan.bookHash } },
      error: null,
    };
    if (!(await patchReading(db, readingId, { story: rendering }))) return "gone";
    await deps.enqueueRender(readingId);
    return "rendering";
  });
}

/**
 * 책 한 편이 끝났을 때 영상 B를 자동으로 시작한다(P23). 이미 대기·진행 중이면 넣지 않는다(작업 하나).
 * 같은 책으로 이미 만든 판이 있으면 작업이 스스로 건너뛴다. 심화편이 끝나면 책이 바뀌므로 새 판을 만든다(예전 판은 그대로 보임).
 */
export async function autoStartStory(
  deps: Pick<ReadingJobDeps, "database" | "now">,
  readingId: string,
  enqueue: (readingId: string) => Promise<unknown>,
): Promise<boolean> {
  const outcome = await updateReadingIf(deps.database.db, readingId, nowOf(deps as ReadingJobDeps), (row) => {
    if (row.story.status === "queued" || row.story.status === "running") return null;
    if (!bookParts(row)) return null;
    return { story: { ...row.story, status: "queued", stage: null, error: null } };
  });
  if (!outcome?.changed) return false;
  try {
    await enqueue(readingId);
  } catch (error) {
    await patchReading(deps.database.db, readingId, {
      story: { ...outcome.row.story, status: "failed", error: JOB_MESSAGES.internal },
    });
    throw error;
  }
  return true;
}

async function markFailed(deps: ReadingJobDeps, readingId: string, error: unknown) {
  console.error(`[worker] ${READING_STORY_QUEUE} reading=${readingId} error ${errorSummary(error)}`);
  const row = await getReading(deps.database.db, readingId, nowOf(deps));
  if (row && row.story.status !== "done") {
    await patchReading(deps.database.db, readingId, { story: failed(row.story, JOB_MESSAGES.internal) });
  }
}

export async function registerReadingStory(
  boss: PgBoss,
  deps: ReadingStoryDeps,
  options: { concurrency?: number; pollingIntervalSeconds?: number } = {},
): Promise<string> {
  return boss.work<ReadingStoryJob>(
    READING_STORY_QUEUE,
    {
      localConcurrency: options.concurrency ?? 2,
      batchSize: 1,
      pollingIntervalSeconds: options.pollingIntervalSeconds ?? 1,
    },
    async ([job]) => {
      if (!job) return;
      const { readingId } = job.data;
      try {
        await runReadingStory(deps, readingId);
      } catch (error) {
        await markFailed(deps, readingId, error).catch(() => undefined);
      }
    },
  );
}
