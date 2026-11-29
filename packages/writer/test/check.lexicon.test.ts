// 검사기의 정규식·문구가 fixtures/golden/writing-lexicon.json과 어긋나지 않는지(사전이 바뀌면 여기서 걸린다).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { GOLDEN_DIR } from "@paseo/golden";
import { describe, expect, it } from "vitest";
import { CLASSICS, MESSAGES } from "../src/check/index.ts";
import * as P from "../src/check/patterns.ts";

interface Entry {
  pattern: string;
  flags: string;
}
const lexicon = JSON.parse(readFileSync(resolve(GOLDEN_DIR, "writing-lexicon.json"), "utf8")) as {
  regex: Record<string, Entry> & {
    kindForbidden: Record<"love" | "work" | "money" | "people", Entry & { message: string }>;
    aUnsupportedHealth: { patterns: string[] };
  };
  lists: { jargon: { terms: string[] }; classicsNoHanja: { names: string[] } };
  messages: Record<string, { text: string }>;
};

const SAME_AS: Array<[string, RegExp]> = [
  ["hanStrict", P.HAN],
  ["hanjaRunRecommended", P.HAN_RUN],
  ["glossReportRecommended", P.GLOSS],
  ["glossedTermRecommended", P.GLOSSED_TERM],
  ["digits", P.DIGITS],
  ["certain", P.CERTAIN],
  ["offLimitsRecommended", P.OFF_LIMITS],
  ["unsafeRecommended", P.UNSAFE],
  ["structureSaidRecommended", P.STRUCTURE_SAID],
  ["climateSaidRecommended", P.CLIMATE_SAID],
  ["pairNamesRecommended", P.PAIR_NAMES],
  ["formalEnding", P.FORMAL_ENDING],
  ["spacedLabel", P.SPACED_LABEL],
  ["aActionLine", P.ACTION_LINE],
  ["aFinanceNumber", P.FINANCE_NUMBER],
  // 4단계 실측 뒤 추가(W18~W20)
  ["generalLaw", P.GENERAL_LAW],
  ["abstractWord", P.ABSTRACT_WORD],
  ["doubleSpace", P.DOUBLE_SPACE],
  ["repeatedPhrase", P.REPEATED_PHRASE],
  // 5단계 독자 피드백 뒤 추가(W21)
  ["decadeWord", P.DECADE_WORD],
  ["solarTermCaption", P.SOLAR_TERM],
  // 숏폼 장면 재구성 뒤 추가(W21, P15)
  ["decadeCaption", P.DECADE_CAPTION],
  ["decadeTermCaption", P.DECADE_TERM_CAPTION],
];

describe("writing-lexicon.json 대조", () => {
  it.each(SAME_AS)("regex.%s", (name, pattern) => {
    const entry = lexicon.regex[name] as Entry;
    expect(pattern.source).toBe(entry.pattern);
    // 'g'는 matchAll용으로 더했을 수 있다. 그 밖의 플래그는 같아야 한다.
    expect(pattern.flags.replace("g", "")).toBe(entry.flags.replace("g", ""));
  });

  it.each(["love", "work", "money", "people"] as const)("regex.kindForbidden.%s와 문구", (kind) => {
    const entry = lexicon.regex.kindForbidden[kind];
    expect(P.KIND_FORBIDDEN[kind].source).toBe(entry.pattern);
    expect(MESSAGES.kind[kind]).toBe(entry.message);
  });

  it("repeatedPhrase.allowed(첩어 허용 목록)", () => {
    const allowed = (lexicon.regex.repeatedPhrase as Entry & { allowed: Entry }).allowed;
    expect(P.REPEAT_ALLOWED.source).toBe(allowed.pattern);
    expect(P.REPEAT_ALLOWED.flags).toBe(allowed.flags);
  });

  it("aUnsupportedHealth 목록 · jargon 목록 · 고전 이름", () => {
    expect(P.HEALTH_SYMPTOM.source).toBe(lexicon.regex.aUnsupportedHealth.patterns.join("|"));
    const terms = /\(([^)]+)\)$/u.exec(P.JARGON_WORD.source)?.[1];
    expect(terms).toBe(lexicon.lists.jargon.terms.join("|"));
    expect([...CLASSICS]).toEqual(lexicon.lists.classicsNoHanja.names);
  });

  it.each([
    "empty",
    "tooLong",
    "hanjaStrict",
    "hanjaGloss",
    "hanjaRepeat",
    "formal",
    "certain",
    "unsafe",
    "offLimits",
    "pairNames",
    "jargon",
    "digitsReport",
    "digitsStrict",
    "structure",
    "climate",
    "basisUnknown",
    "basisCount",
  ] as const)("messages.%s는 사전 문구 그대로", (key) => {
    expect(MESSAGES[key]).toBe(lexicon.messages[key]?.text);
  });

  it("messages.lineLength는 옛 12~40자 자리만 새 한도로 채운다", () => {
    expect(MESSAGES.lineLength).toBe(lexicon.messages.lineLength?.text.replace("12~40", "{min}~{max}"));
  });
});
