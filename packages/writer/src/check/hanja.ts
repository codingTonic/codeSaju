// W02 한자 · W03 한자 풀이는 용어마다 한 번. 결정 P2(본문: 첫 언급 괄호 풀이만, 자막: 0자), T13(\p{Script=Han}).
import { around, fill, firstQuotes, MESSAGES, violation } from "./messages.ts";
import { GLOSS, GLOSSED_TERM, HAN, HAN_RUN, has, SPACED_LABEL } from "./patterns.ts";
import type { TextMode, Violation } from "./types.ts";

/** 고전 책 이름: 한자를 붙이지 않는다(붙어 오면 auto로 지움). lexicon `lists.classicsNoHanja` */
export const CLASSICS = ["연해자평", "삼명통회", "적천수", "자평진전", "궁통보감"] as const;

/** 괄호 풀이를 뜻풀이까지 지운 글(lexicon `bareRecommended`). */
export function bare(text: string): string {
  return text.replace(GLOSS, "");
}

/** 자료 이름표의 밑줄을 공백으로(W16, lexicon `spacedLabel`). 영문 snake_case는 그대로. */
export function spaced(text: string): string {
  return text.replace(SPACED_LABEL, " ");
}

/** 영상 자막으로도 쓰는 한 줄: 앞선 풀이와 상관없이 괄호 풀이를 모두 지운다(B report.rs:1751-1756). */
export function stripGlosses(text: string): string {
  return spaced(bare(text));
}

/** 글에서 한자를 붙인 용어(처음 나온 순서, 한 번씩). */
export function glossedTermsIn(text: string): string[] {
  return [...new Set([...text.matchAll(GLOSSED_TERM)].map((m) => m[1] ?? ""))];
}

export interface TidyResult {
  text: string;
  /** 두 번째 풀이를 지운 용어(고전 이름 제외, 지운 순서) */
  fixed: string[];
  /** 지운 고전 이름 풀이 */
  classics: string[];
  /** 이 글에서 처음 풀이를 붙여 남긴 용어 */
  kept: string[];
}

/**
 * W03 auto: 이미 풀이를 붙인 용어(seen)와 이 글 안의 두 번째 풀이를 지운다. 닫는 따옴표는 남긴다(‘정관’(正官) → ‘정관’).
 * 고전 이름은 처음부터 seen으로 보아 풀이를 지운다. B report.rs:1743-1790 tidy_glosses.
 */
export function tidyText(text: string, seen: readonly string[]): TidyResult {
  const known = new Set(seen);
  const fixed: string[] = [];
  const classics: string[] = [];
  const kept: string[] = [];
  const out = text.replace(GLOSSED_TERM, (whole: string, term: string, quote: string) => {
    if ((CLASSICS as readonly string[]).includes(term)) {
      if (!classics.includes(term)) classics.push(term);
      return `${term}${quote}`;
    }
    if (known.has(term)) {
      if (!fixed.includes(term)) fixed.push(term);
      return `${term}${quote}`;
    }
    known.add(term);
    kept.push(term);
    return whole;
  });
  return { text: out, fixed, classics, kept };
}

/**
 * 여러 문단을 순서대로 정리(B tidy_glosses 그대로: 앞 호출의 풀이 + 앞 문단의 풀이를 이어 받음, 밑줄도 공백으로).
 * 생성기가 응답 전체를 한 번에 고칠 때 쓴다.
 */
export function tidyGlosses(
  paragraphs: readonly string[],
  glossedBefore: readonly string[],
): { paragraphs: string[]; fixed: string[] } {
  const seen = [...glossedBefore];
  const fixed: string[] = [];
  const out = paragraphs.map((paragraph) => {
    const result = tidyText(paragraph, seen);
    seen.push(...result.kept);
    for (const term of result.fixed) if (!fixed.includes(term)) fixed.push(term);
    return spaced(result.text);
  });
  return { paragraphs: out, fixed };
}

/** W03 auto 기록(두 번째 풀이를 지웠을 때). */
export function glossRepeatViolation(terms: readonly string[]): Violation {
  return violation(
    "W03",
    "auto",
    "hanja-gloss-repeat",
    fill(MESSAGES.hanjaRepeat, { terms: terms.join(", ") }),
  );
}

/** 고전 이름 풀이를 지운 기록(W02 auto). */
export function classicGlossViolation(names: readonly string[]): Violation {
  return violation("W02", "auto", "classic-gloss", fill(MESSAGES.classicGloss, { names: names.join(", ") }));
}

/**
 * W02 hard. 자막: 한자 한 글자도 금지. 본문: 괄호 풀이를 지운 뒤 남은 한자가 있으면 위반.
 * 본문 모드의 '첫 언급만' 조건은 W03(tidyText)이 맡는다.
 */
export function checkHanja(text: string, mode: TextMode, place?: string): Violation[] {
  if (mode === "caption") {
    if (!has(HAN, text)) return [];
    const quotes = firstQuotes(
      [...text.matchAll(HAN_RUN)].map((m) => around(text, m.index, m.index + m[0].length)),
    );
    return [
      violation("W02", "hard", "hanja", fill(MESSAGES.hanjaStrict, { places: place ?? "" }), quotes[0]),
    ];
  }
  const plain = bare(text);
  if (!has(HAN, plain)) return [];
  const quotes = firstQuotes(
    [...plain.matchAll(HAN_RUN)].map((m) => around(plain, m.index, m.index + m[0].length)),
  );
  return [
    violation(
      "W02",
      "hard",
      "hanja",
      fill(MESSAGES.hanjaGloss, { places: place ?? "", quotes: quotes.join(" / ") }),
      quotes[0],
    ),
  ];
}
