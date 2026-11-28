// W11 행동 줄 반복(A gemini.py:949-983). 정규화한 행동 줄이 앞에서 쓴 줄과 SequenceMatcher 비율 0.94 이상이면 반복.
// 기간만 바꾼 같은 행동(7일 ↔ 14일)도 숫자를 #로 바꿔 비교하므로 반복이다. 앞 장·앞 층의 줄은 생성기가 priorActions로 넘긴다.

import { fill, firstQuotes, MESSAGES, violation } from "./messages.ts";
import { charCount } from "./normalize.ts";
import { ACTION_LINE } from "./patterns.ts";
import { sequenceRatio } from "./sequence-matcher.ts";
import type { Violation } from "./types.ts";

export const ACTION_MIN_CHARS = 14;
export const REPEAT_RATIO = 0.94;

/** Python str.splitlines가 나누는 줄 경계(\r\n은 하나로). */
const LINE_BREAKS = new Set(["\n", "\r", "\v", "\f", "\x1c", "\x1d", "\x1e", "\u0085", "\u2028", "\u2029"]);

function splitLines(text: string): string[] {
  const lines: string[] = [];
  let line = "";
  for (let i = 0; i < text.length; i++) {
    const char = text.charAt(i);
    if (!LINE_BREAKS.has(char)) {
      line += char;
      continue;
    }
    if (char === "\r" && text.charAt(i + 1) === "\n") i++;
    lines.push(line);
    line = "";
  }
  if (line !== "") lines.push(line);
  return lines;
}

/** 행동 줄 정규화: 목록 기호 제거 → #*`> 제거 → 숫자(1.5·1,200·10:30 포함)를 # 하나로 → 공백 하나 → trim. lexicon `aActionLine.normalize` */
export function normalizeAction(line: string): string {
  return line
    .replace(ACTION_LINE, "")
    .replace(/[#*`>]/gu, "")
    .replace(/\p{Nd}+(?:[.,:]\p{Nd}+)*/gu, "#")
    .replace(/\s+/gu, " ")
    .trim();
}

/** 글의 목록 줄(`- `, `* `, `1. `, `1) `)을 정규화해 14자 이상인 것만. */
export function actionLines(text: string): string[] {
  return splitLines(text)
    .filter((line) => ACTION_LINE.test(line))
    .map(normalizeAction)
    .filter((line) => charCount(line) >= ACTION_MIN_CHARS);
}

/** 글 전체가 행동 칸(doOne·doNot·stopCondition 등)일 때의 행동 줄. */
export function wholeAction(text: string): string[] {
  const line = normalizeAction(text);
  return charCount(line) >= ACTION_MIN_CHARS ? [line] : [];
}

/** 앞에서 쓴 줄과 비율 0.94 이상인 지금 줄. 앞의 줄도 같은 방식으로 정규화해 비교한다. */
export function repeatedActions(current: readonly string[], prior: readonly string[]): string[] {
  const previous = prior.map(normalizeAction);
  return current.filter((line) => previous.some((before) => sequenceRatio(line, before) >= REPEAT_RATIO));
}

export function checkRepetition(actions: readonly string[], priorActions: readonly string[]): Violation[] {
  const repeated = repeatedActions(actions, priorActions);
  if (repeated.length === 0) return [];
  const quotes = firstQuotes(repeated.map((line) => `‘${line}’`));
  return [
    violation(
      "W11",
      "hard",
      "repeated-action",
      fill(MESSAGES.repeated, { quotes: quotes.join(" / ") }),
      quotes[0],
    ),
  ];
}
