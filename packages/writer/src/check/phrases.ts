// 낱말·표현 검사: W04 단정어, W05 사건·건강 확정, W06 점수·부적·굿 등, W14 고민 종류별 금지 표현.
// 모두 문맥을 보지 않는 낱말 검사라 인용·언급·말리는 문장도 위반이다(add-w04-03, add-w14-08).
import type { ConcernKind } from "@paseo/content";
import { fill, MESSAGES, quotesOf, violation } from "./messages.ts";
import { CERTAIN, KIND_FORBIDDEN, OFF_LIMITS, UNSAFE } from "./patterns.ts";
import type { RuleId, Violation } from "./types.ts";

function phraseCheck(
  rule: RuleId,
  code: string,
  pattern: RegExp,
  message: string,
  text: string,
): Violation[] {
  const quotes = quotesOf(pattern, text);
  if (quotes.length === 0) return [];
  return [violation(rule, "hard", code, fill(message, { quotes: quotes.join(" / ") }), quotes[0])];
}

/** W04: 반드시·무조건·틀림없이. 행동을 말할 때도 금지. */
export function checkCertain(text: string): Violation[] {
  return phraseCheck("W04", "certain-word", CERTAIN, MESSAGES.certain, text);
}

/** W05: 사건·질병·사망 확정, 적중률·확률 수치(결정 T11: 해요체 어미까지). */
export function checkUnsafe(text: string): Violation[] {
  return phraseCheck("W05", "unsafe-prediction", UNSAFE, MESSAGES.unsafe, text);
}

/** W06: 점수·등급·확률·적중·부적·유료 상담·개명·굿. 부적절·세부적 같은 일상어는 통과. */
export function checkOffLimits(text: string): Violation[] {
  return phraseCheck("W06", "off-limits", OFF_LIMITS, MESSAGES.offLimits, text);
}

/** W14: 고민 종류별 금지 표현. 다른 종류의 금지어는 적용하지 않고, other·종류 없음은 검사 없음. */
export function checkConcernKind(text: string, kind: ConcernKind | null): Violation[] {
  if (kind === null || kind === "other") return [];
  return phraseCheck(
    "W14",
    "kind-forbidden",
    KIND_FORBIDDEN[kind],
    `${MESSAGES.kind[kind]} 고칠 곳: {quotes}.`,
    text,
  );
}
