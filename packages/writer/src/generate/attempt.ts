// 시도 하나: 예산 차감 → 공급자 요청 → 오류 분류. 영상·책 생성기가 함께 쓴다(P04·P06·P07).
import type { z } from "zod";
import type { CheckContext, CheckResult, Violation } from "../check/types.ts";
import { MAX_ATTEMPTS } from "./budget.ts";
import { type JsonSchema, ProviderError, type ThinkingLevel, type Usage } from "./provider.ts";
import { type Located, problemLine } from "./repair.ts";
import type { AttemptRecord, WriterDeps } from "./types.ts";

export type AttemptOutcome =
  | { kind: "ok"; json: unknown; model: string; usage: Usage; latencyMs: number }
  | { kind: "budget" }
  | { kind: "error"; error: ProviderError; latencyMs: number };

export function maxAttempts(deps: WriterDeps): number {
  return Math.max(1, deps.maxAttempts ?? MAX_ATTEMPTS);
}

/** 요청 전에 예산을 하나 차감한다. 다 썼으면 보내지 않는다. */
export async function sendRequest(
  deps: WriterDeps,
  request: { system: string; prompt: string; schema: JsonSchema; thinking?: ThinkingLevel },
): Promise<AttemptOutcome> {
  if (!deps.budget.take()) return { kind: "budget" };
  const started = performance.now();
  const elapsed = () => Math.round(performance.now() - started);
  try {
    const result = await deps.provider.generateJson({
      ...request,
      ...(deps.model === undefined ? {} : { model: deps.model }),
    });
    return { kind: "ok", ...result, latencyMs: elapsed() };
  } catch (error) {
    if (error instanceof ProviderError) return { kind: "error", error, latencyMs: elapsed() };
    throw error;
  }
}

export function attemptRecord(
  attempt: number,
  requested: string[],
  outcome: AttemptOutcome,
  problems: string[],
  mode: AttemptRecord["mode"] = "write",
): AttemptRecord {
  return {
    attempt,
    mode,
    requested,
    model: outcome.kind === "ok" ? outcome.model : outcome.kind === "error" ? outcome.error.model : null,
    usage: outcome.kind === "ok" ? outcome.usage : null,
    latencyMs: outcome.kind === "budget" ? null : outcome.latencyMs,
    problems,
    error: outcome.kind === "error" ? { kind: outcome.error.kind, message: outcome.error.message } : null,
  };
}

/** 공급자가 읽을 수 없는 응답을 냈을 때 다음 시도에 붙이는 고칠 점(W13). */
export const UNREADABLE_FEEDBACK =
  "응답을 JSON 객체로 읽지 못했어요. 응답 형식에 맞는 JSON 객체 하나만 내 주세요.";

/** 스키마 위반 → 고칠 점(최대 여덟 개). */
export function issueFeedback(error: z.ZodError, max = 8): string[] {
  return error.issues.slice(0, max).map((issue) => {
    const path = issue.path.map(String).join(".") || "(전체)";
    return `응답 형식: '${path}' 칸이 계약과 달라요(${issue.message}). 모든 칸을 정해진 형식으로 채워 주세요.`;
  });
}

const PROBLEMS_PER_PLACE = 5;

/** P03: 어디를(장·장면 이름) + 무엇을(사전 문구 + 걸린 문장 전체). 한 조각에 다섯 개까지. */
export function violationFeedback(where: string, text: string, located: readonly Located[]): string[] {
  return located.slice(0, PROBLEMS_PER_PLACE).map((l) => problemLine(where, text, l));
}

/** 문자열 길이(공백 포함, 코드포인트 — 03 공통 원칙). */
export function charCount(text: string): number {
  return [...text].length;
}

export interface CheckedText {
  text: string;
  hard: Violation[];
  soft: Violation[];
  result: CheckResult;
}

/** 텍스트 조각 하나를 검사한다(앞뒤 공백을 자른 뒤). auto 수정은 result.text에 반영된다. */
export function checkFragment(check: WriterDeps["check"], text: string, context: CheckContext): CheckedText {
  const result = check(text.trim(), context);
  return {
    text: result.text.trim(),
    hard: result.violations.filter((v) => v.severity === "hard"),
    soft: result.violations.filter((v) => v.severity === "soft"),
    result,
  };
}
