// 운 기둥(대운·세운·월운) 하나를 세 렌즈로 읽기. 02 문서 10절·10.3절.
import { COLD_BRANCHES, COLD_STEMS, WARM_BRANCHES, WARM_STEMS } from "./climate.ts";
import { godOf, matchesTarget, type Natal } from "./natal.ts";
import { luckRelations } from "./relations.ts";
import { branchElement, controlledBy, mainStem, splitGanzhi, stemElement, unique } from "./tables.ts";
import type { Force, LuckLens, Reading, Season, StructureCheck, ToneKey } from "./types.ts";
import { roleOfElement } from "./useful-god.ts";

/** toneKey ↔ 평가 문구. 문구는 내용이지만 키와의 대응은 규칙이다. */
export const TONES: Record<ToneKey, string> = {
  support: "도움이 겹치는 구간",
  lean_support: "도움 쪽으로 기운 구간",
  burden: "부담이 겹치는 구간",
  lean_burden: "부담 쪽으로 기운 구간",
  mixed: "평가가 엇갈리는 구간",
  even: "쏠림이 적은 구간",
};

/** 본문이 평가 문구를 풀어 써도 알아보는 핵심 어구. */
export const TONE_STEMS: Record<ToneKey, string> = {
  support: "도움이 겹",
  lean_support: "도움 쪽으로",
  burden: "부담이 겹",
  lean_burden: "부담 쪽으로",
  mixed: "평가가 엇갈",
  even: "쏠림이 적",
};

/** 평가 문구를 키로 되돌린다. 모르는 문구면 null. */
export function toneKeyOfPhrase(phrase: string): ToneKey | null {
  const entry = (Object.entries(TONES) as [ToneKey, string][]).find(([, text]) => text === phrase);
  return entry ? entry[0] : null;
}

export function readingOf(favourable: boolean, burden: boolean): Reading {
  if (favourable && burden) return "엇갈림";
  if (favourable) return "도움";
  return burden ? "부담" : "중립";
}

/** 세 reading의 (도움 개수 − 부담 개수)로 정한다. 0이면 모두 중립일 때만 even. */
export function toneKeyOf(readings: readonly Reading[]): ToneKey {
  const count = (reading: Reading) => readings.filter((r) => r === reading).length;
  const net = count("도움") - count("부담");
  if (net >= 2) return "support";
  if (net === 1) return "lean_support";
  if (net === -1) return "lean_burden";
  if (net <= -2) return "burden";
  return count("중립") === readings.length ? "even" : "mixed";
}

type TargetCheck = Pick<StructureCheck, "target">;

/** 운을 읽는 데 필요한 원국의 렌즈 결과. */
export interface LensContext {
  force: Pick<Force, "roles">;
  season: Pick<Season, "primaryStem" | "primaryElement" | "supporting" | "needs">;
  structure: { helpers: readonly TargetCheck[]; breakers: readonly TargetCheck[] };
}

export function luckLens(natal: Natal, context: LensContext, ganzhi: string): LuckLens {
  const { stem, branch } = splitGanzhi(ganzhi);
  const elements = [stemElement(stem), branchElement(branch)] as const;

  // 억부: 천간 오행과 지지 오행의 역할
  const roles: LuckLens["roles"] = [
    roleOfElement(context.force.roles, elements[0]),
    roleOfElement(context.force.roles, elements[1]),
  ];
  const force = readingOf(
    roles.some((role) => role === "용신" || role === "희신"),
    roles.some((role) => role === "기신" || role === "구신"),
  );

  // 조후: 1순위 오행, 온도, 보좌 글자
  const { needs, primaryElement, supporting } = context.season;
  const warm = WARM_STEMS.includes(stem) || WARM_BRANCHES.includes(branch);
  const cold = COLD_STEMS.includes(stem) || COLD_BRANCHES.includes(branch);
  const eases = (needs === "warm" && warm) || (needs === "cool" && cold);
  const worsens = (needs === "warm" && cold) || (needs === "cool" && warm);
  const season = readingOf(
    elements.includes(primaryElement) || eases || (supporting.includes(stem) && !worsens),
    elements.includes(controlledBy(primaryElement)) || worsens,
  );
  let climate = "";
  if (needs === "warm" && warm) climate = "찬 원국을 덥히는 운";
  else if (needs === "cool" && cold) climate = "더운 원국을 식히는 운";
  else if (needs === "warm" && cold) climate = "찬 원국에 찬 기운을 더하는 운";
  else if (needs === "cool" && warm) climate = "더운 원국에 더운 기운을 더하는 운";

  // 격국: 운 천간과 운 지지 본기의 십성이 돕는 글자·깨는 글자에 드는가
  const gods = [godOf(natal, stem), godOf(natal, mainStem(branch))];
  const hits = (checks: readonly TargetCheck[]) =>
    checks.some(({ target }) => gods.some((god) => matchesTarget(god, target)));
  const structure = readingOf(hits(context.structure.helpers), hits(context.structure.breakers));

  const toneKey = toneKeyOf([force, season, structure]);
  return {
    readings: { force, season, structure },
    roles,
    climate,
    relations: luckRelations(natal, stem, branch),
    toneKey,
    tone: TONES[toneKey],
  };
}

/** 관계 이름을 `·`로(중복 제거), 없으면 "없음". */
export function relationNames(lens: Pick<LuckLens, "relations">): string {
  return unique(lens.relations.map((relation) => relation.name)).join("·") || "없음";
}
