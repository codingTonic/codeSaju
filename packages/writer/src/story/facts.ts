// 책 문장과 계산 결과의 충돌 찾기(P23). 확인할 수 있는 주장(오행 개수·10년 흐름 시작 연도·한국식 나이·좋은 기운·격 이름·일간)만 본다.
// 충돌한 문장은 영상에 쓰지 않고 기록만 남긴다 — 영상이 어느 쪽이 맞는지 고르지 않는다(원본 생성·검증에서 고칠 일).
// 견본 비교 스크립트(scripts/compare-samples.ts)도 같은 함수를 쓴다.
import { type BookPlan, type FullReading, goodFacts } from "@paseo/content";
import type { Element } from "@paseo/saju-core";

const ELEMENT_BY_WORD: Record<string, Element> = { 나무: "목", 불: "화", 흙: "토", 쇠: "금", 물: "수" };
const COUNT_BY_WORD: Record<string, number> = {
  하나: 1,
  둘: 2,
  셋: 3,
  넷: 4,
  다섯: 5,
  여섯: 6,
  일곱: 7,
  여덟: 8,
};
const STRUCTURE_NAMES =
  /(식신격|상관격|편재격|정재격|편관격|정관격|편인격|정인격|건록격|양인격|월겁격|칠살격|종[가-힣]{0,2}격)/gu;

export interface Claim {
  ok: boolean;
  what: string;
}

/** 문장 하나의 확인 가능한 주장들(없으면 빈 목록). */
export function sentenceClaims(reading: FullReading, plan: BookPlan, sentence: string): Claim[] {
  const claims: Claim[] = [];
  const counts = reading.chart.elementCounts;
  for (const m of sentence.matchAll(/(나무|불|흙|쇠|물)\s(하나|둘|셋|넷|다섯|여섯|일곱|여덟)(?![가-힣])/gu)) {
    const e = ELEMENT_BY_WORD[m[1] ?? ""];
    const n = COUNT_BY_WORD[m[2] ?? ""];
    if (e && n !== undefined)
      claims.push({ ok: counts[e] === n, what: `오행 개수 ${m[0]}(계산 ${counts[e]})` });
  }
  if (/대운|10년/u.test(sentence)) {
    const starts = new Set(reading.story.decades.map((d) => d.startYear));
    const segments = new Set(plan.newDecade.segments.map((s) => s.from));
    const annual = new Set(reading.luck.annualOutlook.map((r) => r.year));
    for (const m of sentence.matchAll(/(\d{4})년부터/gu)) {
      const year = Number(m[1]);
      claims.push({
        ok: starts.has(year) || segments.has(year) || annual.has(year),
        what: `10년 흐름 시작 연도 ${year}`,
      });
    }
  }
  const ages = new Set(reading.story.decades.map((d) => d.startAge));
  for (const m of sentence.matchAll(/한국식 나이로?\s?(\d{1,3})세/gu)) {
    claims.push({ ok: ages.has(Number(m[1])), what: `한국식 나이 ${m[1]}세` });
  }
  const facts = goodFacts(reading);
  const good = new Set([facts.primary, ...(facts.secondary ? [facts.secondary] : [])]);
  for (const m of sentence.matchAll(/보태면 좋은 기운(?:인|은|이|으로)?\s?(나무|불|흙|쇠|물)/gu)) {
    const e = ELEMENT_BY_WORD[m[1] ?? ""];
    if (e) claims.push({ ok: good.has(e), what: `좋은 기운 ${m[1]}` });
  }
  for (const m of sentence.matchAll(STRUCTURE_NAMES)) {
    claims.push({
      ok: m[1] === reading.story.structure.name,
      what: `격 이름 ${m[1]}(계산 ${reading.story.structure.name})`,
    });
  }
  const dm = reading.story.dayMaster;
  for (const m of sentence.matchAll(/([갑을병정무기경신임계])([목화토금수])\(\p{Script=Han}/gu)) {
    claims.push({ ok: m[1] === dm.stemKo && m[2] === dm.element, what: `일간 ${m[1]}${m[2]}` });
  }
  return claims;
}

/** 계산과 어긋난 주장(없으면 빈 목록). */
export function conflictsOf(reading: FullReading, plan: BookPlan, sentence: string): string[] {
  return sentenceClaims(reading, plan, sentence)
    .filter((c) => !c.ok)
    .map((c) => c.what);
}
