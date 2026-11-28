// W15 입력하지 않은 사정·증상·수치. 실제 사고 몇 건을 막는 좁은 목록이고 본체는 프롬프트 규칙이다.
// - '솔로' 추론 금지(A aSoloOverreach)는 옮기지 않는다: 관계 상태를 받지 않는다(결정 P4).
// - 금액·비율 숫자는 '예시 기준'·'가정' 표시가 있어도 위반이다(결정 T12, 03 C5) — A의 예외 표시는 옮기지 않는다.
import { fill, MESSAGES, quotesOf, violation } from "./messages.ts";
import { FINANCE_NUMBER, HEALTH_SYMPTOM } from "./patterns.ts";
import type { Violation } from "./types.ts";

/** 입력하지 않은 건강 증상 단정(극심한 두통 등). */
export function checkHealthSymptom(text: string): Violation[] {
  const quotes = quotesOf(HEALTH_SYMPTOM, text);
  if (quotes.length === 0) return [];
  return [
    violation(
      "W15",
      "hard",
      "health-symptom",
      fill(MESSAGES.health, { quotes: quotes.join(" / ") }),
      quotes[0],
    ),
  ];
}

/** `N%`·`N원`·`N만 원`. 계산값 집합에 우연히 든 수라도 금액·비율로는 쓰지 않는다(docs/content/design.md 5.3). */
export function checkFinanceNumber(text: string): Violation[] {
  const quotes = quotesOf(FINANCE_NUMBER, text);
  if (quotes.length === 0) return [];
  return [
    violation(
      "W15",
      "hard",
      "finance-number",
      fill(MESSAGES.finance, { quotes: quotes.join(" / ") }),
      quotes[0],
    ),
  ];
}
