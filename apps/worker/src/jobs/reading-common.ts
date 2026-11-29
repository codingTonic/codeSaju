// reading.video · reading.book 작업이 함께 쓰는 것: 의존성 묶음, 풀이 다시 계산, 예산, 실패 문구 고르기.
import { computeReading, type FullReading } from "@paseo/content";
import { type Database, READING_BUDGET_LIMIT, type ReadingRow } from "@paseo/db";
import { type CallRecord, type CheckText, type ConcernInput, checkText } from "@paseo/writer";
import type { ProviderFactory } from "../ai/provider.ts";
import { JOB_MESSAGES } from "./messages.ts";

export interface ReadingJobDeps {
  database: Database;
  providerFor: ProviderFactory;
  /** 기본: @paseo/writer checkText(실제 글쓰기 검사) */
  check?: CheckText;
  now?: () => Date;
}

export const nowOf = (deps: ReadingJobDeps) => (deps.now ? deps.now() : new Date());
export const checkOf = (deps: ReadingJobDeps) => deps.check ?? checkText;

/** 저장한 입력으로 계산을 다시 한다(만든 날 기준일 고정 — 영상·책이 같은 계산을 쓴다). */
export function readingOf(row: ReadingRow): { reading: FullReading; concern: ConcernInput | null } {
  const reading = computeReading(row.birth, row.referenceDate, row.id);
  const concern = row.concern ? { kind: row.concern.kind, text: row.concern.text } : null;
  return { reading, concern };
}

export const remainingBudget = (row: ReadingRow) => READING_BUDGET_LIMIT - row.budgetSpent;

/** 실패한 호출들 → 화면 문구. 공급자 정지가 가장 앞, 그다음 예산, 나머지는 검사 실패. */
export function failureMessage(calls: readonly CallRecord[], halted: boolean, checkMessage: string): string {
  if (halted || calls.some((c) => c.failure === "provider" && c.status !== "done"))
    return JOB_MESSAGES.provider;
  if (calls.some((c) => c.failure === "budget")) return JOB_MESSAGES.budget;
  return checkMessage;
}
