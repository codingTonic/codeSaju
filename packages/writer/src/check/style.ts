// 4단계 실측(claudedocs/phase4-live-run.md 7장)에서 검사기가 못 잡던 품질 문제를 잡는 규칙. 03 W18~W20, W11 확장.
// - W18 일반론(hard, 문장 안): '누구나 ~하기 마련', '많은 분이' — W17-6과 품질 가이드 Q4(바넘 방지)를 기계 검사로.
// - W19 추상어(soft): '에너지', '기회가 열린다' — W17-8 목록. 기록만 한다.
// - W20 표기: 겹친 공백은 auto로 줄이고, 바로 이어 되풀이한 낱말·구절은 hard(문장 안). 장 분량 상한은 생성기(book.ts)가 본다.
// - W11 확장(soft): 앞 장 문장과 SequenceMatcher 비율 0.8 이상인 문장. 기록만 한다.
// 6단계 리뷰 뒤 추가(soft, 기록만): W10 plain-jargon('위 글자·아래 글자')·gi-dense(한 문단 '기운' 넷 이상), W18 two-sided(양면 기질 문장).
// 외부 편집 평가 뒤 추가(2026-11-29, P21): W10 star-names·classic-names(soft), W06 irreversible(hard), W15 childhood-guess(soft).
import { around, fill, firstQuotes, MESSAGES, quotesOf, violation } from "./messages.ts";
import { charCount, sentences } from "./normalize.ts";
import {
  ABSTRACT_WORD,
  CHILDHOOD_GUESS,
  CLASSIC_NAMES,
  DISCLAIMER,
  DOUBLE_SPACE,
  EVENT_CLAIM,
  EVENT_EXEMPT,
  GENERAL_LAW,
  GI_PER_PARAGRAPH,
  GI_WORD,
  HEDGE_PER_PARAGRAPH,
  HEDGE_WORD,
  IRREVERSIBLE,
  LONG_SENTENCE_CHARS,
  PAST_EXPERIENCE,
  PLAIN_JARGON,
  REPEAT_ALLOWED,
  REPEATED_PHRASE,
  STAR_NAMES,
  TWO_SIDED,
} from "./patterns.ts";
import { sequenceRatio } from "./sequence-matcher.ts";
import type { Violation } from "./types.ts";

/** W18: 사람 일반에 대한 법칙처럼 말하는 문장. */
export function checkGeneralLaw(text: string): Violation[] {
  const quotes = quotesOf(GENERAL_LAW, text);
  if (quotes.length === 0) return [];
  return [
    violation(
      "W18",
      "hard",
      "general-law",
      fill(MESSAGES.generalLaw, { quotes: quotes.join(" / ") }),
      quotes[0],
    ),
  ];
}

/** W19: 추상어(soft). */
export function checkAbstractWords(text: string): Violation[] {
  const quotes = quotesOf(ABSTRACT_WORD, text);
  if (quotes.length === 0) return [];
  return [
    violation(
      "W19",
      "soft",
      "abstract-word",
      fill(MESSAGES.abstractWord, { quotes: quotes.join(" / ") }),
      quotes[0],
    ),
  ];
}

/** W20 auto: 글자 사이의 겹친 공백을 하나로('하루  님' → '하루 님'). 줄바꿈은 그대로. */
export function collapseSpaces(text: string): string {
  return text.replace(DOUBLE_SPACE, " ");
}

/** 되풀이된 구절이 일부러 쓰는 첩어거나 한 글자 낱말 하나면 넘긴다. */
function allowedRepeat(phrase: string): boolean {
  const words = phrase.split(/ +/u);
  if (words.length === 1 && charCount(phrase) < 2) return true;
  return REPEAT_ALLOWED.test(phrase);
}

/** W20 hard: 같은 낱말·구절을 바로 이어 두 번('마르지 않는 마르지 않는'). */
export function checkRepeatedPhrase(text: string): Violation[] {
  const found = [...text.matchAll(REPEATED_PHRASE)].filter((m) => !allowedRepeat(m[1] ?? ""));
  if (found.length === 0) return [];
  const quotes = firstQuotes(found.map((m) => around(text, m.index, m.index + m[0].length)));
  return [
    violation(
      "W20",
      "hard",
      "repeated-phrase",
      fill(MESSAGES.repeatedPhrase, { quotes: quotes.join(" / ") }),
      quotes[0],
    ),
  ];
}

/** W11 확장: 비교할 문장의 최소 길이(코드포인트)와 비율. 짧은 문장은 우연히 닮기 쉬워 뺀다. */
export const SIMILAR_MIN_CHARS = 20;
export const SIMILAR_RATIO = 0.8;

/** 앞 장 문장 목록(검사 맥락 priorSentences)을 만들 때 쓰는 문장 나누기 — 비교 길이에 못 미치는 문장은 뺀다. */
export function comparableSentences(text: string): string[] {
  return sentences(text).filter((s) => charCount(s) >= SIMILAR_MIN_CHARS);
}

/**
 * W11 확장(soft): 이 글의 문장 가운데 앞 장 문장과 비율 0.8 이상인 것. 앞 장 글은 문장이든 문단이든 받아 문장으로 나눈다.
 * 길이만으로 0.8에 못 미치는 짝(2·짧은 쪽 / 합)은 비율을 계산하지 않는다.
 */
export function checkSimilarSentences(text: string, priorTexts: readonly string[]): Violation[] {
  if (priorTexts.length === 0) return [];
  const priorSentences = priorTexts.flatMap(comparableSentences);
  const similar = comparableSentences(text).filter((sentence) => {
    const n = charCount(sentence);
    return priorSentences.some((before) => {
      const m = charCount(before);
      if ((2 * Math.min(n, m)) / (n + m) < SIMILAR_RATIO) return false;
      return sequenceRatio(sentence, before) >= SIMILAR_RATIO;
    });
  });
  if (similar.length === 0) return [];
  const quotes = firstQuotes(similar.map((s) => `‘${s}’`));
  return [
    violation(
      "W11",
      "soft",
      "similar-sentence",
      fill(MESSAGES.similarSentence, { quotes: quotes.join(" / ") }),
      quotes[0],
    ),
  ];
}

/** W10 plain-jargon(soft, 본문): 풀이 없는 '위 글자·아래 글자·위아래 기운'. */
export function checkPlainJargon(text: string): Violation[] {
  const quotes = quotesOf(PLAIN_JARGON, text);
  if (quotes.length === 0) return [];
  return [
    violation(
      "W10",
      "soft",
      "plain-jargon",
      fill(MESSAGES.plainJargon, { quotes: quotes.join(" / ") }),
      quotes[0],
    ),
  ];
}

/** W10 gi-dense(soft, 본문): 한 문단(글 조각)에 '기운'이 GI_PER_PARAGRAPH번 이상. */
export function checkGiDensity(text: string): Violation[] {
  const count = [...text.matchAll(GI_WORD)].length;
  if (count < GI_PER_PARAGRAPH) return [];
  const quote = `‘${[...text].slice(0, 12).join("")}…’`;
  return [violation("W10", "soft", "gi-dense", fill(MESSAGES.giDense, { count, quotes: quote }), quote)];
}

/** W18 two-sided(soft, 본문): 한 문장의 양면 기질('~면서도 … 내면에는'). */
export function checkTwoSided(text: string): Violation[] {
  const quotes = quotesOf(TWO_SIDED, text);
  if (quotes.length === 0) return [];
  return [
    violation("W18", "soft", "two-sided", fill(MESSAGES.twoSided, { quotes: quotes.join(" / ") }), quotes[0]),
  ];
}

type SoftRule = {
  rule: "W06" | "W10" | "W15" | "W19" | "W20";
  severity: "hard" | "soft";
  code: string;
  pattern: RegExp;
  message: string;
};

function patternRule({ rule, severity, code, pattern, message }: SoftRule, text: string): Violation[] {
  const quotes = quotesOf(pattern, text);
  if (quotes.length === 0) return [];
  return [violation(rule, severity, code, fill(message, { quotes: quotes.join(" / ") }), quotes[0])];
}

/** W10 star-names·classic-names(soft, 본문): 본문의 별 이름·고전 책 이름(P21 — 이름은 근거 칸에). */
export function checkReferenceNames(text: string): Violation[] {
  return [
    ...patternRule(
      { rule: "W10", severity: "soft", code: "star-names", pattern: STAR_NAMES, message: MESSAGES.starNames },
      text,
    ),
    ...patternRule(
      {
        rule: "W10",
        severity: "soft",
        code: "classic-names",
        pattern: CLASSIC_NAMES,
        message: MESSAGES.classicNames,
      },
      text,
    ),
  ];
}

/** W06 irreversible(hard, 두 모드): 기록 지우기·해지·연락 끊기 권유(P21). */
export function checkIrreversible(text: string): Violation[] {
  return patternRule(
    {
      rule: "W06",
      severity: "hard",
      code: "irreversible",
      pattern: IRREVERSIBLE,
      message: MESSAGES.irreversible,
    },
    text,
  );
}

/**
 * W15 past-experience(hard, P24 — P22에서 soft로 넣은 것을 올림)·childhood-guess(soft): 독자가 알려 주지 않은 과거를
 * 사실처럼('예전처럼'·'겪었던') · 어린 시절 가정·마음 짐작(P21).
 */
export function checkChildhoodGuess(text: string): Violation[] {
  return [
    ...patternRule(
      {
        rule: "W15",
        severity: "hard",
        code: "past-experience",
        pattern: PAST_EXPERIENCE,
        message: MESSAGES.pastExperience,
      },
      text,
    ),
    ...childhoodRule(text),
  ];
}

function childhoodRule(text: string): Violation[] {
  return patternRule(
    {
      rule: "W15",
      severity: "soft",
      code: "childhood-guess",
      pattern: CHILDHOOD_GUESS,
      message: MESSAGES.childhoodGuess,
    },
    text,
  );
}

/** 문장 경계(마침표·물음표·느낌표 뒤 공백, 줄바꿈). */
const SENTENCE_SPLIT = /(?<=[.!?…])\s+|\n/u;

/** W05 event-claim(hard, 두 모드, P24): 구체적 사건 확정. 가정·부정·고민 문장은 넘긴다. */
export function checkEventClaim(text: string): Violation[] {
  const quotes = text
    .split(SENTENCE_SPLIT)
    .filter((sentence) => !EVENT_EXEMPT.test(sentence))
    .flatMap((sentence) => quotesOf(EVENT_CLAIM, sentence));
  if (quotes.length === 0) return [];
  return [
    violation(
      "W05",
      "hard",
      "event-claim",
      fill(MESSAGES.eventClaim, { quotes: quotes.join(" / ") }),
      quotes[0],
    ),
  ];
}

/** W19 disclaimer·hedge-dense, W20 long-sentences(soft, 본문, P24): 본문 면책 문장, 흐리는 말·긴 문장이 몰린 문단. */
export function checkHedging(text: string): Violation[] {
  const out = patternRule(
    { rule: "W19", severity: "soft", code: "disclaimer", pattern: DISCLAIMER, message: MESSAGES.disclaimer },
    text,
  );
  const long = text
    .split(SENTENCE_SPLIT)
    .filter((sentence) => [...sentence].length > LONG_SENTENCE_CHARS).length;
  if (long >= 2) {
    const quote = `‘${[...text].slice(0, 12).join("")}…’`;
    out.push(
      violation(
        "W20",
        "soft",
        "long-sentences",
        fill(MESSAGES.longSentences, { count: long, quotes: quote }),
        quote,
      ),
    );
  }
  const count = [...text.matchAll(HEDGE_WORD)].length;
  if (count >= HEDGE_PER_PARAGRAPH) {
    const quote = `‘${[...text].slice(0, 12).join("")}…’`;
    out.push(
      violation("W19", "soft", "hedge-dense", fill(MESSAGES.hedgeDense, { count, quotes: quote }), quote),
    );
  }
  return out;
}
