// fixtures/golden/writing-cases.jsonl 394개 사례(0단계 352개 + 4단계 실측 뒤 추가한 W18~W20 24개 + 5단계 독자 피드백 뒤 추가한 W21 13개 + 숏폼 장면 재구성(P15) 뒤 추가한 W21 5개)를 모두 돌린다. 사례마다 셋 중 하나:
// - 실행: 기대값과 같아야 함
// - 결정 반영 실행: 결정(T10~T13, docs/decisions.md)으로 판정이 바뀐 사례 — 바뀐 기대값과 이유를 아래 OVERRIDES에 적었다
// - 건너뜀: 이유 분류(product-specific / not-applicable-decision / structural-handled-by-generator)와 이유 문장이 있어야 함
import type { CaptionRule } from "@paseo/content";
import { readGolden } from "@paseo/golden";
import { describe, expect, it } from "vitest";
import {
  actionLines,
  bare,
  type CheckContext,
  checkCaptionLines,
  checkEvidenceIds,
  checkRepetition,
  checkText,
  glossedTermsIn,
  jargonIn,
  preprocess,
  spaced,
  stripGlosses,
  tidyGlosses,
  tieNamesIn,
} from "../src/check/index.ts";
import {
  CLIMATE_SAID,
  GLOSS,
  GLOSSED_TERM,
  HAN,
  HAN_RUN,
  has,
  OFF_LIMITS,
  UNSAFE,
} from "../src/check/patterns.ts";

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
type Row = { [key: string]: Json };
type SkipCategory = "product-specific" | "not-applicable-decision" | "structural-handled-by-generator";
type Outcome =
  | { kind: "run" }
  | { kind: "override"; reason: string }
  | { kind: "skip"; category: SkipCategory; reason: string };

const rows = readGolden<Row>("writing-cases");
const schema = rows[0] as Row;
const cases = rows.slice(1);
const common = schema.commonContext as Row;
const defaultChecks = schema.defaultChecks as Record<"caption" | "report", string[]>;

const str = (value: Json | undefined): string => (typeof value === "string" ? value : "");
const strs = (value: Json | undefined): string[] => (Array.isArray(value) ? value.map((v) => String(v)) : []);
const obj = (value: Json | undefined): Row =>
  value && typeof value === "object" && !Array.isArray(value) ? value : {};
/** 기대값: "pass"는 빈 배열 */
const expected = (value: Json | undefined): string[] => (value === "pass" ? [] : strs(value));
/** commonContext 이름("B_REPORT_NUMBERS")이나 숫자 배열 */
const numbers = (value: Json | undefined): number[] =>
  typeof value === "string" ? strs(common[value]).map(Number) : strs(value).map(Number);
const sorted = (values: Iterable<string>): string[] => [...new Set(values)].sort();
/** 검사기 code(kebab) → 사례 이름(snake) */
const caseCode = (code: string): string => code.replaceAll("-", "_");

// ── 결정으로 판정이 바뀐 사례: 바뀐 기대값으로 실행한다 ──────────────────────────────
const T10 = "T10: 형·해 이름도 금지(예외 목록과 함께)";
const T11 = "T11: *Recommended 패턴 채택";
const T12 = "T12: 숫자 엄격, '예시 기준' 예외 없음";
const T13 = "T13: \\p{Script=Han}로 통일 + NFC + U+FEFF 삭제·U+0085→줄바꿈";
const OVERRIDES: Record<string, { expect: Json; reason: string }> = {
  "add-w05-04": { expect: ["unsafe_prediction"], reason: `${T11} — 해요체 '사고가 일어나요'를 잡는다` },
  "add-w08-03": { expect: ["structure_mismatch"], reason: `${T11} — 해요체 '정관격이에요'를 잡는다` },
  "add-h4-04": { expect: "pass", reason: `${T11} — '사기충만'은 일상어 예외` },
  "add-h2-06": { expect: ["hanja"], reason: `${T13} — 괄호 밖 호환 한자 金도 한자` },
  "add-w21-06": {
    expect: ["decade_word"],
    reason: "P15(2026-11-29 숏폼 장면 재구성): 자막은 '십 년' 대신 '대운'(지금의 대운 장면에서만)",
  },
  "a-scope-004": {
    expect: ["finance_number"],
    reason: `${T12} — '예시 기준' 표시가 있어도 금액·비율 숫자는 위반`,
  },
  "add-w15-03": {
    expect: ["finance_number"],
    reason: `${T12} — '예시 기준' 표시가 있어도 금액·비율 숫자는 위반`,
  },
  "add-h4-06": { expect: false, reason: `${T11} — '임신합의'는 일상어 예외` },
  "add-h4-10": { expect: true, reason: `${T10} — 인사형·자묘형·자미해를 잡는다` },
  "add-h6-11": { expect: true, reason: `${T11} — '사고가 나요'를 잡는다` },
  "add-h6-16": { expect: true, reason: `${T11} — '병화로'를 잡는다` },
  "add-w02-04": { expect: true, reason: `${T13} — 확장 A 㐀도 한자` },
  "add-h2-01": { expect: true, reason: `${T13} — 호환 한자 괄호 풀이도 풀이로 벗긴다` },
  "add-h2-11": { expect: true, reason: `${T13} — 호환 한자 묶음도 인용한다` },
  "add-h4-01": {
    expect: ["묘오파", "자오충"],
    reason: `${T11} — 구분자를 소비하지 않아 이름이 빠지지 않는다`,
  },
  "add-h4-11": { expect: ["부적", "점수"], reason: `${T11} — 낱말만 매치해 부적·점수를 따로 인용한다` },
  "add-h3-04": {
    expect: "정관은 규칙이에요.",
    reason: `${T13} — 진입부 전처리가 U+0085·U+FEFF를 없앤 뒤 자른다`,
  },
};

// ── 건너뛰는 사례의 분류 ──────────────────────────────────────────────────────────────
const LENGTH_FIELDS_GONE = new Set(["recommendation", "highlight"]);

function classify(c: Row): Outcome {
  const id = str(c.id);
  const context = obj(c.context);
  const checks = strs(c.checks);
  if (c.scope === "specific") {
    return {
      kind: "skip",
      category: "product-specific",
      reason: `옛 제품 형식(${str(c.rule)}) — 이식하지 않음(03 3장)`,
    };
  }
  if (c.type === "process") {
    return {
      kind: "skip",
      category: "structural-handled-by-generator",
      reason: `생성 과정 규칙(${str(c.rule)}: 스키마·재시도·예산·공급자·프롬프트)은 generate/가 맡음`,
    };
  }
  if (c.type === "structure" && c.rule === "W13") {
    return {
      kind: "skip",
      category: "structural-handled-by-generator",
      reason: "응답이 JSON 객체인지·정해진 칸만 남기는지는 응답 스키마(zod)가 맡음",
    };
  }
  if (c.type === "structure" && c.what === "claims") {
    return {
      kind: "skip",
      category: "not-applicable-decision",
      reason: "claims 대조표는 15문항 전용 — 새 장 스키마(design 5.1)에 claims 칸이 없음",
    };
  }
  if (checks.includes("solo_overreach")) {
    return {
      kind: "skip",
      category: "not-applicable-decision",
      reason: "P4: 관계 상태를 받지 않아 '솔로' 추론 검사는 쓰지 않음",
    };
  }
  if (checks.includes("relation_claim") || checks.includes("branch_ten_god")) {
    return {
      kind: "skip",
      category: "not-applicable-decision",
      reason:
        "A 방식 검사 — T10으로 관계 언급 금지(relation_claim) 대신 B 방식(이름 금지)을 쓰고, 한자 지지 십신 템플릿(branch_ten_god)은 P2로 한자가 괄호 풀이 안에만 남아 걸릴 수 없음",
    };
  }
  if (LENGTH_FIELDS_GONE.has(str(context.field)) && (c.rule === "W12" || checks.includes("length"))) {
    return {
      kind: "skip",
      category: "not-applicable-decision",
      reason: "추천 한 줄·하이라이트 칸은 새 콘텐츠 설계에 없음(W12 한도는 design 4장 자막 한도로 대체)",
    };
  }
  if (c.type === "transform" && c.fn === "plain") {
    return {
      kind: "skip",
      category: "not-applicable-decision",
      reason: "15문항 plain()은 쓰지 않고 bare를 쓴다(W16)",
    };
  }
  if (c.type === "derive" && c.what === "allowedYears") {
    return {
      kind: "skip",
      category: "not-applicable-decision",
      reason: "자막 허용 연도는 재료 글에서 뽑지 않고 @paseo/content captionYears가 정함(design 4장)",
    };
  }
  const override = OVERRIDES[id];
  return override ? { kind: "override", reason: override.reason } : { kind: "run" };
}

const expectOf = (c: Row): Json | undefined => OVERRIDES[str(c.id)]?.expect ?? c.expect;

// ── 실행 ────────────────────────────────────────────────────────────────────────────
/** 새 자막 한도(design 4장): 7초 장면 줄, 첫 장면(제목 겸용), 맺음(5초) */
const CAPTION_SCENES: Record<string, { id: string; caption: CaptionRule }> = {
  line: {
    id: "line",
    caption: { lines: [1, 2], maxChars: 44, lineChars: [12, 22], mustInclude: [], decade: "forbidden" },
  },
  title: {
    id: "title",
    caption: { lines: [1, 1], maxChars: 22, lineChars: [12, 22], mustInclude: [], decade: "forbidden" },
  },
  closing: {
    id: "closing",
    caption: { lines: [1, 2], maxChars: 31, lineChars: [12, 22], mustInclude: [], decade: "forbidden" },
  },
};

function contextOf(c: Row): CheckContext {
  const context = obj(c.context);
  const caption = context.mode === "caption";
  return {
    mode: caption ? "caption" : "body",
    allowedNumbers: caption ? numbers(context.allowedYears) : numbers(context.allowedNumbers),
    concernKind: (str(context.kind) || null) as CheckContext["concernKind"],
    concernText: str(context.concern) || null,
    glossedTerms: strs(context.glossedBefore),
    computed: { structureName: str(context.structure), climatePrimary: str(context.climatePrimary) },
    priorActions: [],
    isTitle: context.field === "title",
  };
}

/** 사례가 보는 검사 이름. checks가 없으면 모드 기본값 + 빈 칸(W13). 기본값의 length는 옛 B 한도라 W12 사례에서만 본다. */
function consideredChecks(c: Row): Set<string> {
  const context = obj(c.context);
  if (Array.isArray(c.checks)) return new Set(strs(c.checks).map((name) => name.replace("@recommended", "")));
  const mode = context.mode === "caption" ? "caption" : "report";
  const names = new Set([...defaultChecks[mode], "empty_field"]);
  if (c.rule !== "W12") names.delete("length");
  return names;
}

function runText(c: Row): void {
  const id = str(c.id);
  const texts = c.type === "texts" ? strs(c.texts) : [str(c.text)];
  const base = contextOf(c);
  const field = str(obj(c.context).field);
  let glossedTerms = [...base.glossedTerms];
  let priorActions: string[] = [];
  const codes: string[] = [];
  const messages: string[] = [];
  const glossed: string[] = [];
  for (const text of texts) {
    const result = checkText(text, { ...base, glossedTerms, priorActions });
    codes.push(...result.violations.map((v) => caseCode(v.code)));
    messages.push(...result.violations.map((v) => v.message));
    glossed.push(...result.newGlossedTerms);
    glossedTerms = [...glossedTerms, ...result.newGlossedTerms];
    priorActions = [...priorActions, ...result.actions];
    const scene = CAPTION_SCENES[field];
    if (base.mode === "caption" && c.rule === "W12" && scene) {
      codes.push(...checkCaptionLines([text], scene).map((v) => caseCode(v.code)));
    }
  }
  const considered = consideredChecks(c);
  expect(sorted(codes.filter((code) => considered.has(code))), id).toEqual(sorted(expected(expectOf(c))));
  for (const quote of strs(c.expectQuotes)) expect(messages.join("\n"), `${id} 인용`).toContain(quote);
  if (Array.isArray(c.expectGlossedTerms))
    expect(glossed, `${id} 풀이 용어`).toEqual(strs(c.expectGlossedTerms));
  if (Array.isArray(c.expectJargon))
    expect(jargonIn(bare(texts.join(" "))), `${id} 용어`).toEqual(strs(c.expectJargon));
}

/** regex 사례: 사전 패턴 이름 → 검사기가 그 판정에 쓰는 것 */
const DETECTORS: Record<string, (text: string) => boolean> = {
  offLimits: (t) => has(OFF_LIMITS, t),
  offLimitsRecommended: (t) => has(OFF_LIMITS, t),
  pairNames: (t) => tieNamesIn(t).length > 0,
  pairNamesRecommended: (t) => tieNamesIn(t).length > 0,
  unsafe: (t) => has(UNSAFE, t),
  unsafeRecommended: (t) => has(UNSAFE, t),
  hanjaBmp: (t) => has(HAN, t),
  hanjaRun: (t) => has(HAN_RUN, t),
  hanjaRunRecommended: (t) => has(HAN_RUN, t),
  glossReport: (t) => has(GLOSS, t),
  glossReportRecommended: (t) => has(GLOSS, t),
  glossedTermRecommended: (t) => has(GLOSSED_TERM, t),
  climateSaid: (t) => has(CLIMATE_SAID, t),
  climateSaidRecommended: (t) => has(CLIMATE_SAID, t),
};

function runRegex(c: Row): void {
  const detector = DETECTORS[str(c.regex)];
  expect(detector, `${str(c.id)}: 패턴 ${str(c.regex)}`).toBeDefined();
  expect(detector?.(str(c.text)), str(c.id)).toBe(expectOf(c) ?? c.match);
}

function runTransform(c: Row): void {
  const id = str(c.id);
  const want = expectOf(c);
  switch (c.fn) {
    case "bare":
    case "bareRecommended":
      expect(bare(str(c.input)), id).toBe(want);
      return;
    case "spaced":
      expect(spaced(str(c.input)), id).toBe(want);
      return;
    case "trimRust":
      expect(preprocess(str(c.input)), id).toBe(want);
      return;
    case "tidyGlosses": {
      const input = obj(c.input);
      const wanted = obj(want);
      const result = tidyGlosses(strs(input.paragraphs), strs(input.glossedBefore));
      expect(result.paragraphs, id).toEqual(strs(wanted.paragraphs));
      if (Array.isArray(wanted.fixed)) expect(result.fixed, `${id} fixed`).toEqual(strs(wanted.fixed));
      if (typeof input.recommendation === "string") {
        expect(stripGlosses(input.recommendation), `${id} 자막 겸용 한 줄`).toBe(wanted.recommendation);
      }
      return;
    }
    default:
      throw new Error(`${id}: 모르는 변환 ${str(c.fn)}`);
  }
}

function runDerive(c: Row): void {
  const id = str(c.id);
  const input = str(c.input);
  const want = strs(expectOf(c));
  if (c.what === "jargonIn") expect(jargonIn(bare(input)), id).toEqual(want);
  else if (c.what === "glossedTerms") expect(glossedTermsIn(input), id).toEqual(want);
  else if (c.what === "regexMatches" && str(c.regex).startsWith("pairNames"))
    expect(tieNamesIn(input), id).toEqual(want);
  else if (c.what === "regexMatches" && str(c.regex).startsWith("offLimits")) {
    const group = typeof c.group === "number" ? c.group : 0;
    expect(
      [...input.matchAll(OFF_LIMITS)].map((m) => m[group]),
      id,
    ).toEqual(want);
  } else throw new Error(`${id}: 모르는 derive ${str(c.what)}`);
}

function runStructure(c: Row): void {
  const id = str(c.id);
  const input = obj(c.input);
  let codes: string[];
  if (c.what === "basis") {
    codes = checkEvidenceIds(strs(input.basis), strs(obj(c.context).factIds)).map((v) => caseCode(v.code));
  } else if (c.what === "repeatedAction") {
    const current = actionLines(strs(input.current).join("\n"));
    const previous = actionLines(strs(input.previous).join("\n"));
    codes = checkRepetition(current, previous).map((v) => caseCode(v.code));
  } else {
    throw new Error(`${id}: 모르는 structure ${str(c.what)}`);
  }
  expect(sorted(codes), id).toEqual(sorted(expected(expectOf(c))));
}

const RUNNERS: Record<string, (c: Row) => void> = {
  text: runText,
  texts: runText,
  regex: runRegex,
  transform: runTransform,
  derive: runDerive,
  structure: runStructure,
};

const outcomes = cases.map((c) => ({ c, outcome: classify(c) }));
const executed = outcomes.filter(({ outcome }) => outcome.kind !== "skip");

describe("writing-cases.jsonl", () => {
  it("394개 사례가 모두 실행되거나 이유와 함께 건너뛴다", () => {
    expect(cases).toHaveLength(394);
    const counts = new Map<string, number>();
    for (const { outcome } of outcomes) {
      const key = outcome.kind === "skip" ? `skip:${outcome.category}` : outcome.kind;
      counts.set(key, (counts.get(key) ?? 0) + 1);
      if (outcome.kind === "skip") expect(outcome.reason.length).toBeGreaterThan(0);
    }
    console.info("writing-cases:", Object.fromEntries([...counts].sort()), "executed:", executed.length);
    // 0단계 검사기가 사전만으로 돌린 275건 가운데 22건은 결정으로 대상이 아니다(솔로 4·A 방식 10·옛 칸 길이 4·plain 2·
    // 재료 연도 2). 나머지 253건 + 근거 id·행동 줄 반복 9건 = 262건. 여기에 W18~W20 추가 사례 24건(모두 실행) = 286건.
    expect(executed.length).toBeGreaterThanOrEqual(286);
    for (const id of Object.keys(OVERRIDES)) {
      expect(outcomes.find(({ c }) => c.id === id)?.outcome.kind, `${id}는 결정 반영 실행`).toBe("override");
    }
  });

  it.each(executed.map(({ c }) => [str(c.id), c] as const))("%s", (_id, c) => {
    const run = RUNNERS[str(c.type)];
    if (!run) throw new Error(`${str(c.id)}: 실행할 수 없는 형식 ${str(c.type)}`);
    run(c);
  });
});
