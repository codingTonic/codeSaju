// 콘텐츠 테스트 공용: 정답 입력 전체의 계산 결과와 글쓰기 규칙 검사(03 문서 lexicon 패턴).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { GOLDEN_DIR, readGolden, readInputs } from "@paseo/golden";
import { pickParticle } from "@paseo/saju-core";
import { CONCERN_KINDS, type Concern } from "../src/concern.ts";
import { computeReading, type FullReading } from "../src/reading.ts";

export const REFERENCE_DATE = "2026-11-28";

const rejected = new Set(
  readGolden<{ id: string; error?: string }>("story")
    .filter((row) => row.error)
    .map((row) => row.id),
);

/** 원본 엔진이 거절한 입력(r1163)을 뺀 정답 입력 전체의 계산 결과. */
export function goldenReadings(): { id: string; reading: FullReading }[] {
  return readInputs()
    .filter((input) => !rejected.has(input.id))
    .map((input) => ({ id: input.id, reading: computeReading(input, REFERENCE_DATE, input.id) }));
}

/** 고민 없음 + 종류마다 (글 있음, 종류만). */
export const CONCERNS: Concern[] = [
  null,
  ...CONCERN_KINDS.flatMap((kind) => [
    { kind, hasText: true },
    { kind, hasText: false },
  ]),
];

interface LexiconPattern {
  pattern: string;
  flags: string;
}
const lexicon = JSON.parse(readFileSync(resolve(GOLDEN_DIR, "writing-lexicon.json"), "utf8")) as {
  regex: Record<string, unknown>;
};
const isPattern = (value: unknown): value is LexiconPattern =>
  typeof value === "object" && value !== null && "pattern" in value && "flags" in value;
function compile(value: unknown): RegExp {
  if (!isPattern(value)) throw new Error("writing-lexicon: not a pattern");
  return new RegExp(value.pattern, value.flags.replace("g", ""));
}

export const HAN = /\p{Script=Han}/u;
export const CERTAIN = compile(lexicon.regex.certain);
export const OFF_LIMITS = compile(lexicon.regex.offLimitsRecommended);
export const UNSAFE = compile(lexicon.regex.unsafeRecommended);
export const FORMAL = compile(lexicon.regex.formalEnding);
/** W14 고민 종류별 금지 표현(other는 없음). */
export const KIND_FORBIDDEN: Record<string, RegExp> = Object.fromEntries(
  Object.entries(lexicon.regex.kindForbidden as Record<string, unknown>)
    .filter(([, rule]) => isPattern(rule))
    .map(([kind, rule]) => [kind, compile(rule)]),
);
/** W21: '열 해'(두 모드)와 자막의 절기 이름 — 사전 패턴 그대로. */
export const DECADE_WORD = compile(lexicon.regex.decadeWord);
export const SOLAR_TERM = compile(lexicon.regex.solarTermCaption);
/** 스물네 절기 이름(자막 재료에 이 낱말이 한 글자도 섞이지 않는지 볼 때). */
export const SOLAR_TERM_NAMES = [
  ..."입춘 우수 경칩 춘분 청명 곡우 입하 소만 망종 하지 소서 대서 입추 처서 백로 추분 한로 상강 입동 소설 대설 동지 소한 대한".split(
    " ",
  ),
];

/** 점수·백분율처럼 보이는 표기(W06 보강). */
export const SCORE_LIKE = /\d+\s*(?:점|%)|퍼센트/u;

/** 규칙 위반 목록(빈 목록이면 통과). 카드·안내·재료 같은 고정 글에 쓴다. */
export function ruleProblems(text: string): string[] {
  const problems: string[] = [];
  if (HAN.test(text)) problems.push("han");
  if (CERTAIN.test(text)) problems.push("certain");
  if (OFF_LIMITS.test(text)) problems.push("off-limits");
  if (UNSAFE.test(text)) problems.push("unsafe");
  if (SCORE_LIKE.test(text)) problems.push("score");
  problems.push(...particleProblems(text));
  return problems;
}

/** 문장(해요체) 검사: '요.'로 끝나고 합니다체가 아니어야 한다. */
export function sentenceProblems(sentence: string): string[] {
  const problems: string[] = [];
  if (!/요\.$/u.test(sentence)) problems.push(`not-yo: ${sentence}`);
  if (FORMAL.test(sentence)) problems.push(`formal: ${sentence}`);
  return problems;
}

const hasFinal = (syllable: string) => pickParticle(syllable, "closed", "open") === "closed";
const ELEMENT_PARTICLE = /(?<![가-힣])(나무|불|흙|쇠|물)(이|가|과|와|을|를|은|는)(?![가-힣])/gu;
const CLOSED_PARTICLES = new Set(["이", "과", "을", "은"]);

/** 받침과 조사가 어긋난 곳: '나무이에요', '흐름예요', '불가', '쇠을' 등. */
export function particleProblems(text: string): string[] {
  const problems: string[] = [];
  for (const match of text.matchAll(/([가-힣])이에요/gu)) {
    if (!hasFinal(match[1] ?? "")) problems.push(`particle: ${match[0]}`);
  }
  for (const match of text.matchAll(/([가-힣])예요/gu)) {
    if (hasFinal(match[1] ?? "")) problems.push(`particle: ${match[0]}`);
  }
  for (const match of text.matchAll(ELEMENT_PARTICLE)) {
    const [, word = "", particle = ""] = match;
    if (hasFinal(word) !== CLOSED_PARTICLES.has(particle)) problems.push(`particle: ${match[0]}`);
  }
  return problems;
}
