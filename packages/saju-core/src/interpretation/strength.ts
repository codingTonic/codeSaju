// 적천수 · 강약(신강/신약). 02 문서 3.1~3.3, 3.5절.
import type { Element } from "../types.ts";
import { categoryOfStem, type Natal, presenceOf } from "./natal.ts";
import {
  branchReading,
  CATEGORIES,
  type Category,
  categoryElements,
  ELEMENTS,
  generates,
  hiddenStems,
  mainStem,
  type Position,
  stemElement,
} from "./tables.ts";
import type { Force, ForceVerdict, Root } from "./types.ts";
import { FLOW_MINIMUM, pickUseful, rolesFor } from "./useful-god.ts";

const STEM_WEIGHT: Partial<Record<Position, number>> = { month: 1.2, time: 1.2, year: 0.8 };
const BRANCH_WEIGHT: Record<Position, number> = { month: 3.0, day: 1.5, time: 1.2, year: 1.0 };
const HIDDEN_SHARE: Record<number, readonly number[]> = { 1: [1.0], 2: [0.7, 0.3], 3: [0.6, 0.3, 0.1] };
const SELF_WEIGHT = 1.0;

const VERDICT_FLOORS: readonly (readonly [number, ForceVerdict])[] = [
  [0.75, "매우 강한 신강"],
  [0.55, "신강"],
  [0.5, "중화에 가까운 신강"],
  [0.45, "중화에 가까운 신약"],
  [0.25, "신약"],
];
const LEAN: Record<ForceVerdict, number> = {
  "매우 강한 신강": 1.0,
  신강: 0.65,
  "중화에 가까운 신강": 0.3,
  "중화에 가까운 신약": -0.3,
  신약: -0.65,
  "매우 약한 신약": -1.0,
};

export interface Weights {
  byCategory: Record<Category, number>;
  byElement: Record<Element, number>;
}

/**
 * 무리별·오행별 무게. 부동소수 합산 순서가 판정에 영향을 주므로(r1273) 이 순서를 바꾸지 않는다:
 * 일간 → 다른 천간(자리 순) → 지지(자리 순)의 지장간(본기 먼저).
 */
export function weigh(natal: Natal): Weights {
  const byCategory: Record<Category, number> = { 비겁: 0, 식상: 0, 재성: 0, 관성: 0, 인성: 0 };
  const byElement: Record<Element, number> = { 목: 0, 화: 0, 토: 0, 금: 0, 수: 0 };
  const add = (stem: string, weight: number) => {
    byCategory[categoryOfStem(natal, stem)] += weight;
    byElement[stemElement(stem)] += weight;
  };
  byElement[natal.dayElement] += SELF_WEIGHT;
  for (const { position, char } of natal.otherStems) {
    const weight = STEM_WEIGHT[position];
    if (weight === undefined) throw new RangeError(`no stem weight for ${position}`);
    add(char, weight);
  }
  for (const { position, char } of natal.branches) {
    const hidden = hiddenStems(char);
    const shares = HIDDEN_SHARE[hidden.length] ?? [];
    hidden.forEach((stem, index) => {
      add(stem, BRANCH_WEIGHT[position] * (shares[index] ?? 0));
    });
  }
  return { byCategory, byElement };
}

/** (비겁 + 인성 + 1) / (Σ다섯 무리 + 1). Σ는 비겁·식상·재성·관성·인성 순으로 왼쪽부터 더한다. */
export function supportRatio(byCategory: Record<Category, number>): number {
  const support = byCategory.비겁 + byCategory.인성;
  let total = 0;
  for (const category of CATEGORIES) total += byCategory[category];
  return (support + SELF_WEIGHT) / (total + SELF_WEIGHT);
}

export function forceVerdict(ratio: number): ForceVerdict {
  for (const [floor, label] of VERDICT_FLOORS) {
    if (ratio >= floor) return label;
  }
  return "매우 약한 신약";
}

export function leanOf(verdict: ForceVerdict): number {
  return LEAN[verdict];
}

export function buildForce(natal: Natal): Force {
  const { byCategory, byElement } = weigh(natal);
  const ratio = supportRatio(byCategory);
  const strong = ratio >= 0.5;
  const helps = (stem: string) => {
    const category = categoryOfStem(natal, stem);
    return category === "비겁" || category === "인성";
  };
  const dayHidden = hiddenStems(natal.dayBranch);
  const around = [
    ...natal.otherStems.map((seat) => seat.char),
    ...natal.branches
      .filter((seat) => seat.position === "year" || seat.position === "time")
      .map((seat) => mainStem(seat.char)),
  ];
  const roots: Root[] = natal.hidden
    .filter(({ stem }) => stemElement(stem) === natal.dayElement)
    .map(({ position, branch, index }) => ({
      position,
      branch: branchReading(branch),
      depth: index === 0 ? "본기" : "지장간",
    }));
  const { cause, useful } = pickUseful(byCategory, strong);
  const roles = rolesFor(natal.dayElement, categoryElements(natal.dayElement)[useful]);
  // 내림차순, 동점은 목화토금수 순서(안정 정렬)
  const elementRank = [...ELEMENTS].sort((a, b) => byElement[b] - byElement[a]);
  const flow: Element[] = elementRank.slice(0, 1);
  for (let last = flow[0]; last !== undefined && flow.length < 5; ) {
    const next = generates(last);
    if (byElement[next] < FLOW_MINIMUM) break;
    flow.push(next);
    last = next;
  }
  const review: string[] = [];
  if (ratio < 0.25 && roots.length === 0) {
    review.push("일간에 뿌리가 없어 세력을 따르는 종격 여부를 따로 살펴야 하는 구조");
  }
  if (ratio >= 0.8) review.push("한쪽 기운이 압도적이라 전왕격 여부를 따로 살펴야 하는 구조");
  const verdict = forceVerdict(ratio);
  return {
    side: strong ? "신강" : "신약",
    verdict,
    ratio,
    byCategory,
    lean: leanOf(verdict),
    deukryeong: helps(mainStem(natal.monthBranch)),
    deukji:
      dayHidden.some((stem) => stemElement(stem) === natal.dayElement) ||
      categoryOfStem(natal, mainStem(natal.dayBranch)) === "인성",
    deukse: around.filter(helps).length * 2 > around.length,
    cause,
    useful: roles.용신,
    roles,
    yongsinPresence: presenceOf(natal, useful),
    roots,
    elementRank,
    absentElements: ELEMENTS.filter((element) => byElement[element] === 0),
    flow,
    review,
  };
}
