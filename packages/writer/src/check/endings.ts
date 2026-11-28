// W01 해요체(결정 P1: 숏폼·책 모두). 문장마다 본다 — 원본 자막 검사는 줄 끝만 보아 줄 안의 합니다체를 놓쳤다(add-w01-03).

import { fill, firstQuotes, formalTail, MESSAGES, violation } from "./messages.ts";
import { sentences } from "./normalize.ts";
import { FORMAL_ENDING } from "./patterns.ts";
import type { Violation } from "./types.ts";

/** 합니다체(~니다, ~니까)로 끝나는 문장. ~답니다·~랍니다는 허용. */
export function formalSentences(text: string): string[] {
  return sentences(text).filter((s) => FORMAL_ENDING.test(s));
}

/** 알려진 오탐: 인용으로 끝나는 문장(먼저 ‘고맙습니다’, add-w01-05)도 잡는다(원본과 같음). */
export function checkEndings(text: string, place?: string): Violation[] {
  const found = formalSentences(text);
  if (found.length === 0) return [];
  const quotes = firstQuotes(found.map(formalTail));
  return [
    violation(
      "W01",
      "hard",
      "formal-ending",
      fill(MESSAGES.formal, { places: place ?? "", quotes: quotes.join(" / ") }),
      quotes[0],
    ),
  ];
}
