// reading.book: 책 기본편 또는 심화편("더 깊이 읽기", P10)을 쓴다. 이어서 쓰기(P11·T15): 저장한 결과를 resume으로 넘겨
// 끝난 장은 다시 쓰지 않고 남은 장만 쓴다. 가짜 글로 채우지 않고 남은 장은 failed/pending으로 남긴다.
// 심화편은 기본편이 모두 끝나야 하고, 기본편의 용어·행동과 영상 맺음 줄을 이어받는다.
// 호출 하나가 끝날 때마다 다 쓴 장을 저장해(상태는 running 그대로) 화면이 "다 쓴 장부터" 보여 줄 수 있게 한다.
import { getReading, patchReading, type ReadingRow, type StoredBookPart } from "@paseo/db";
import { type BookPart, READING_BOOK_QUEUE, type ReadingBookJob } from "@paseo/db/queue";
import {
  type BookPartResult,
  type VideoScript,
  type VideoScriptResult,
  writeBookBasic,
  writeBookDeep,
} from "@paseo/writer";
import type { PgBoss } from "pg-boss";
import { ReadingBudget } from "../ai/budget.ts";
import { bookChapterViews } from "./book-view.ts";
import { errorSummary, JOB_MESSAGES } from "./messages.ts";
import { checkOf, failureMessage, nowOf, type ReadingJobDeps, readingOf } from "./reading-common.ts";
import { withReadingLock } from "./reading-lock.ts";

export type BookJobOutcome = "gone" | "done" | "failed";

export interface ReadingBookDeps extends ReadingJobDeps {
  /** 한 편을 다 썼을 때(P23: 영상 B 자동 시작). 실패해도 책 상태에는 영향이 없다. */
  onBookDone?: (readingId: string, part: BookPart) => Promise<unknown>;
}

const partOf = (row: ReadingRow, part: BookPart) => (part === "basic" ? row.bookBasic : row.bookDeep);
const patchPart = (part: BookPart, state: StoredBookPart) =>
  part === "basic" ? { bookBasic: state } : { bookDeep: state };

/** 저장한 결과가 이 편의 것이면 이어서 쓰기용으로 돌려준다. */
function resumeOf(state: StoredBookPart, part: BookPart): BookPartResult | undefined {
  const result = state.result as BookPartResult | null;
  return result && result.part === part ? result : undefined;
}

/** 심화편이 받는 영상 결과: 맺음 줄만 쓰므로 저장한 자막으로 다시 만든다. */
function videoResult(script: unknown): VideoScriptResult | null {
  if (!script) return null;
  return {
    status: "done",
    script: script as VideoScript,
    storyboard: null,
    call: { key: "video", status: "done", attempts: [], failure: null, notes: [] },
    halted: false,
  };
}

export async function runReadingBook(
  deps: ReadingBookDeps,
  readingId: string,
  part: BookPart,
): Promise<BookJobOutcome> {
  const { db } = deps.database;
  const first = await getReading(db, readingId, nowOf(deps));
  if (!first) return "gone";
  if (partOf(first, part).status === "done") return "done";

  return withReadingLock(deps.database, readingId, async () => {
    const row = await getReading(db, readingId, nowOf(deps));
    if (!row) return "gone";
    const before = partOf(row, part);
    if (before.status === "done") return "done";
    const running: StoredBookPart = { ...before, status: "running", error: null };
    const fail = async (error: string): Promise<BookJobOutcome> => {
      await patchReading(db, readingId, patchPart(part, { ...running, status: "failed", error }));
      return "failed";
    };
    if (!(await patchReading(db, readingId, patchPart(part, running)))) return "gone";

    const basic = resumeOf(row.bookBasic, "basic");
    if (part === "deep" && (row.bookBasic.status !== "done" || basic?.status !== "complete")) {
      return fail(JOB_MESSAGES.deepNeedsBasic);
    }

    const { reading, concern } = readingOf(row);
    const provider = deps.providerFor(reading, concern);
    if (!provider) return fail(JOB_MESSAGES.unavailable);
    const budget = new ReadingBudget(db, row, "book");
    const writerDeps = { provider, check: checkOf(deps), budget };
    const resume = resumeOf(before, part);
    // 중간 저장: 지워진 풀이는 되살리지 않는다(patchReading이 false). 실패해도 글쓰기는 이어 간다(마지막 저장이 맡음).
    const onCallComplete = async (partial: BookPartResult) => {
      const progress: StoredBookPart = {
        status: "running",
        chapters: bookChapterViews(partial, reading),
        error: null,
        result: partial,
      };
      await patchReading(db, readingId, patchPart(part, progress)).catch(() => false);
    };
    const options = { nickname: row.name, onCallComplete, ...(resume ? { resume } : {}) };
    const result =
      part === "basic" || !basic
        ? await writeBookBasic(reading, concern, writerDeps, options)
        : await writeBookDeep(reading, concern, writerDeps, basic, {
            ...options,
            video: videoResult(row.video.script),
          });
    await budget.flush();
    if (budget.readingDeleted) return "gone";
    console.log(
      `[worker] ${READING_BOOK_QUEUE} reading=${readingId} part=${part} ${result.status} calls=${budget.spent}`,
    );

    const complete = result.status === "complete";
    const state: StoredBookPart = {
      status: complete ? "done" : "failed",
      chapters: bookChapterViews(result, reading),
      error: complete ? null : failureMessage(result.calls, result.halted, JOB_MESSAGES.bookCheck),
      result,
    };
    if (!(await patchReading(db, readingId, patchPart(part, state)))) return "gone";
    return complete ? "done" : "failed";
  }).then(async (outcome) => {
    if (outcome === "done" && deps.onBookDone) {
      await deps.onBookDone(readingId, part).catch((error: unknown) => {
        console.error(
          `[worker] ${READING_BOOK_QUEUE} reading=${readingId} after-book error ${errorSummary(error)}`,
        );
      });
    }
    return outcome;
  });
}

/** 예상하지 못한 오류: 상태를 실패로 남긴다(이어서 쓰기 가능). 재시도는 하지 않는다(reading-video와 같은 이유). */
async function markFailed(deps: ReadingJobDeps, readingId: string, part: BookPart, error: unknown) {
  console.error(
    `[worker] ${READING_BOOK_QUEUE} reading=${readingId} part=${part} error ${errorSummary(error)}`,
  );
  const row = await getReading(deps.database.db, readingId, nowOf(deps));
  if (!row) return;
  const state = partOf(row, part);
  if (state.status === "done") return;
  await patchReading(
    deps.database.db,
    readingId,
    patchPart(part, { ...state, status: "failed", error: JOB_MESSAGES.internal }),
  );
}

export async function registerReadingBook(
  boss: PgBoss,
  deps: ReadingBookDeps,
  options: { concurrency?: number; pollingIntervalSeconds?: number } = {},
): Promise<string> {
  return boss.work<ReadingBookJob>(
    READING_BOOK_QUEUE,
    {
      localConcurrency: options.concurrency ?? 2,
      batchSize: 1,
      pollingIntervalSeconds: options.pollingIntervalSeconds ?? 1,
    },
    async ([job]) => {
      if (!job) return;
      const { readingId, part } = job.data;
      if (part !== "basic" && part !== "deep") return;
      try {
        await runReadingBook(deps, readingId, part);
      } catch (error) {
        await markFailed(deps, readingId, part, error).catch(() => undefined);
      }
    },
  );
}
