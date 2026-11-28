// W09 합·충·형·파·해 이름(결정 T10: B 방식 — 관계는 계산하고 본문은 이름 대신 '부딪히는 기운'처럼 뜻으로).
// 합·충·파는 lexicon `pairNamesRecommended`(T11). 형·해는 T10이 더한 것: 원본 패턴에 없어 실제 이름만 나열하고
// 일상어와 겹치는 '인사해'(인사해요·인사해도·인사해 보세요)는 조사·괄호·구분자가 바로 붙을 때만 이름으로 본다(03 C12).
import { fill, firstQuotes, MESSAGES, violation } from "./messages.ts";
import { PAIR_NAMES } from "./patterns.ts";
import type { Violation } from "./types.ts";

/** 형(刑)·해(害) 이름: 삼형(인사·사신·인신, 축술·술미·축미), 자묘형, 자형(진진·오오·유유·해해), 육해. */
export const PUNISH_HARM_NAMES =
  /(?<![가-힣])(?!인사해(?![이가은는을를과와의로에만(,·]|처럼))(인사형|사신형|인신형|축술형|술미형|축미형|자묘형|묘자형|진진형|오오형|유유형|해해형|자미해|축오해|인사해|묘진해|신해해|유술해)(?=[^가-힣]|[을를이가은는과와의도로으에만]|처럼|인\s|일\s|$)/gu;

/** 글에 나온 관계 이름(나온 순서, 중복 포함). */
export function tieNamesIn(text: string): string[] {
  const found = [...text.matchAll(PAIR_NAMES), ...text.matchAll(PUNISH_HARM_NAMES)];
  return found.sort((a, b) => a.index - b.index).map((m) => m[1] ?? "");
}

export function checkTieNames(text: string): Violation[] {
  const names = firstQuotes(tieNamesIn(text));
  if (names.length === 0) return [];
  return [
    violation("W09", "hard", "pair-name", fill(MESSAGES.pairNames, { names: names.join(", ") }), names[0]),
  ];
}
