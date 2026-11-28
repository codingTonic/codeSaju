// 해석층이 함께 쓰는 표와 작은 계산. docs/rules/02-interpretation.md 0~1절.
import type { Element, TenGod } from "../types.ts";

export const STEMS = "甲乙丙丁戊己庚辛壬癸";
export const BRANCHES = "子丑寅卯辰巳午未申酉戌亥";
const STEM_READINGS = "갑을병정무기경신임계";
const BRANCH_READINGS = "자축인묘진사오미신유술해";

export const ELEMENTS = ["목", "화", "토", "금", "수"] as const satisfies readonly Element[];
export const TEN_GODS = [
  "비견",
  "겁재",
  "식신",
  "상관",
  "편재",
  "정재",
  "편관",
  "정관",
  "편인",
  "정인",
] as const satisfies readonly TenGod[];
export const CATEGORIES = ["비겁", "식상", "재성", "관성", "인성"] as const;
export type Category = (typeof CATEGORIES)[number];

/** 원국의 자리. 시주는 정답 데이터와 같이 `time`으로 부른다(Chart의 `hour`). */
export const POSITIONS = ["year", "month", "day", "time"] as const;
export type Position = (typeof POSITIONS)[number];
const POSITION_KO: Record<Position, string> = { year: "연", month: "월", day: "일", time: "시" };

/** 지지 子..亥의 오행 색인. */
const BRANCH_ELEMENT_INDEX = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4] as const;

/** 지장간, 본기가 먼저. */
const HIDDEN_STEMS: Record<string, string> = {
  子: "癸",
  丑: "己癸辛",
  寅: "甲丙戊",
  卯: "乙",
  辰: "戊乙癸",
  巳: "丙庚戊",
  午: "丁己",
  未: "己丁乙",
  申: "庚壬戊",
  酉: "辛",
  戌: "戊辛丁",
  亥: "壬甲",
};

/** 색인이 범위 안임을 아는 표 조회. 벗어나면 규칙표가 잘못된 것이므로 던진다. */
export function at<T>(items: ArrayLike<T>, index: number): T {
  const item = items[index];
  if (item === undefined) throw new RangeError(`index ${index} is outside the table`);
  return item;
}

export function stemIndex(stem: string): number {
  const index = stem.length === 1 ? STEMS.indexOf(stem) : -1;
  if (index < 0) throw new RangeError(`not a heavenly stem: ${stem}`);
  return index;
}

export function branchIndex(branch: string): number {
  const index = branch.length === 1 ? BRANCHES.indexOf(branch) : -1;
  if (index < 0) throw new RangeError(`not an earthly branch: ${branch}`);
  return index;
}

export function isElement(value: unknown): value is Element {
  return typeof value === "string" && (ELEMENTS as readonly string[]).includes(value);
}

export function isTenGod(value: string): value is TenGod {
  return (TEN_GODS as readonly string[]).includes(value);
}

export function stemElement(stem: string): Element {
  return at(ELEMENTS, stemIndex(stem) >> 1);
}

export function branchElement(branch: string): Element {
  return at(ELEMENTS, at(BRANCH_ELEMENT_INDEX, branchIndex(branch)));
}

export function isYangStem(stem: string): boolean {
  return stemIndex(stem) % 2 === 0;
}

export function stemReading(stem: string): string {
  return at(STEM_READINGS, stemIndex(stem));
}

export function branchReading(branch: string): string {
  return at(BRANCH_READINGS, branchIndex(branch));
}

/** 읽기 + 오행, 예: 임수. */
export function stemName(stem: string): string {
  return stemReading(stem) + stemElement(stem);
}

export function hiddenStems(branch: string): string[] {
  branchIndex(branch);
  return [...(HIDDEN_STEMS[branch] ?? "")];
}

export function mainStem(branch: string): string {
  return at(hiddenStems(branch), 0);
}

/** 자리 + 층, 예: 월간, 시지. */
export function place(position: Position, layer: "간" | "지"): string {
  return POSITION_KO[position] + layer;
}

function shift(element: Element, by: number): Element {
  return at(ELEMENTS, (ELEMENTS.indexOf(element) + by) % 5);
}

/** 상생: 목→화→토→금→수→목 */
export const generates = (element: Element): Element => shift(element, 1);
/** 상극: 목→토, 토→수, 수→화, 화→금, 금→목 */
export const controls = (element: Element): Element => shift(element, 2);
export const generatedBy = (element: Element): Element => shift(element, 4);
export const controlledBy = (element: Element): Element => shift(element, 3);

/** 일간 기준 십성. */
export function tenGod(dayStem: string, other: string): TenGod {
  const day = stemIndex(dayStem);
  const target = stemIndex(other);
  const relation = ((target >> 1) - (day >> 1) + 5) % 5;
  const samePolarity = day % 2 === target % 2;
  return at(TEN_GODS, relation * 2 + (samePolarity ? 0 : 1));
}

export function categoryOf(god: TenGod): Category {
  return at(CATEGORIES, TEN_GODS.indexOf(god) >> 1);
}

/** 일간 오행에 대한 다섯 무리의 오행. */
export function categoryElements(dayElement: Element): Record<Category, Element> {
  return {
    비겁: dayElement,
    식상: generates(dayElement),
    재성: controls(dayElement),
    관성: controlledBy(dayElement),
    인성: generatedBy(dayElement),
  };
}

/** 그 오행이 일간에게 어떤 무리인가. */
export function categoryOfElement(dayElement: Element, element: Element): Category {
  return at(CATEGORIES, (ELEMENTS.indexOf(element) - ELEMENTS.indexOf(dayElement) + 5) % 5);
}

/** 60갑자 색인(甲子 = 0). */
export function sexagenaryIndex(stem: string, branch: string): number {
  return (((6 * stemIndex(stem) - 5 * branchIndex(branch)) % 60) + 60) % 60;
}

export function ganzhiAt(index: number): string {
  const turn = ((index % 60) + 60) % 60;
  return at(STEMS, turn % 10) + at(BRANCHES, turn % 12);
}

/** 간지 두 글자를 천간·지지로 나눈다. */
export function splitGanzhi(ganzhi: string): { stem: string; branch: string } {
  const [stem, branch, ...rest] = [...ganzhi];
  if (stem === undefined || branch === undefined || rest.length > 0) {
    throw new RangeError(`not a stem-branch pair: ${ganzhi}`);
  }
  stemIndex(stem);
  branchIndex(branch);
  return { stem, branch };
}

export function ganzhiReading(ganzhi: string): string {
  const { stem, branch } = splitGanzhi(ganzhi);
  return stemReading(stem) + branchReading(branch);
}

/** 순서를 지키며 중복을 없앤다. */
export function unique<T>(items: Iterable<T>): T[] {
  return [...new Set(items)];
}
