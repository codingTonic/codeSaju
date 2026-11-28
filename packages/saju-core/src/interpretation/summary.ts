// 무료 요약(AI 없음)이 글을 고르는 규칙. 02 문서 11b절. 글 자체는 내용이라 여기 없다.
import type { Element } from "../types.ts";
import { TONES, toneKeyOfPhrase } from "./luck-lens.ts";
import { objectParticle } from "./particle.ts";
import type { ToneGroup, ToneKey } from "./types.ts";

const ELEMENT_HANJA: Record<Element, string> = { 목: "木", 화: "火", 토: "土", 금: "金", 수: "水" };

/** support·lean_support → support, burden·lean_burden → burden, 그 밖(mixed·even·모르는 키) → mixed. */
export function toneGroupOfKey(key: string | null | undefined): ToneGroup {
  if (key === "support" || key === "lean_support") return "support";
  if (key === "burden" || key === "lean_burden") return "burden";
  return "mixed";
}

/** 평가 문구에서. 모르는 문구이거나 지금 대운이 없으면(null) mixed. */
export function toneGroupOfPhrase(phrase: string | null | undefined): ToneGroup {
  return toneGroupOfKey(typeof phrase === "string" ? toneKeyOfPhrase(phrase) : null);
}

/** side가 "신약"이 아니면(없거나 다른 값이어도) 신강 쪽 글. */
export function isStrongSide(side: string | null | undefined): boolean {
  return side !== "신약";
}

export function summaryPick(
  side: string | null | undefined,
  currentDecadeToneKey: ToneKey | null,
): { strong: boolean; toneGroup: ToneGroup } {
  return { strong: isStrongSide(side), toneGroup: toneGroupOfKey(currentDecadeToneKey) };
}

export interface EvidenceInput {
  dayMaster: { stem: string; stemKo: string; element: Element };
  /** 강약 판정. 없으면 그 조각을 뺀다. */
  verdict?: string | null;
  month: { branch: string; branchKo: string; element: Element };
  /** 지금 대운. 없으면 "계산되지 않아" 문장. */
  currentDecade: {
    ganZhi: string;
    ganZhiKo: string;
    transitionDate: string;
    endDate: string;
    toneKey: ToneKey;
  } | null;
}

/** 근거 문장. 문구는 내용이지만 조립 순서와 조건은 규칙이다. */
export function summaryEvidence(input: EvidenceInput): string {
  const { dayMaster, month, currentDecade } = input;
  let picked = `일간 ${dayMaster.stemKo}${dayMaster.element}(${dayMaster.stem}${ELEMENT_HANJA[dayMaster.element]})`;
  if (input.verdict) picked += `, 적천수 기준 ${input.verdict}`;
  picked += `, 태어난 달 ${month.branchKo}${month.element}(${month.branch}${ELEMENT_HANJA[month.element]})`;
  picked += objectParticle(picked);
  if (!currentDecade) {
    return `${picked} 바탕으로 기질을 골랐고, 지금 대운이 계산되지 않아 평가가 엇갈리는 흐름으로 보고 방향을 골랐어요.`;
  }
  const years = `${currentDecade.transitionDate.slice(0, 4)}~${currentDecade.endDate.slice(0, 4)}년`;
  return (
    `${picked} 바탕으로 기질을 골랐고, 지금 대운 ${currentDecade.ganZhiKo}(${currentDecade.ganZhi}) ` +
    `${years}이 ${TONES[currentDecade.toneKey]}이라 고민을 볼 방향을 골랐어요.`
  );
}
