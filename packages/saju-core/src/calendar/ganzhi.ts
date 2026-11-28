// 천간·지지 표와 십신 (01-calendar.md 9~11절).
import type { Element, Flow, HiddenStem, Pillar, Polarity, TenGod } from "../types.ts";

const STEMS = "甲乙丙丁戊己庚辛壬癸";
const STEMS_KO = "갑을병정무기경신임계";
const BRANCHES = "子丑寅卯辰巳午未申酉戌亥";
const BRANCHES_KO = "자축인묘진사오미신유술해";
const ELEMENTS: readonly Element[] = ["목", "화", "토", "금", "수"];
/** 지지 순서대로의 오행 */
const BRANCH_ELEMENTS = "수토목목토화화토금금토수";
/** 지지 순서대로의 지장간. 첫 글자가 본기 */
const HIDDEN_STEMS = [
  "癸",
  "己癸辛",
  "甲丙戊",
  "乙",
  "戊乙癸",
  "丙庚戊",
  "丁己",
  "己丁乙",
  "庚壬戊",
  "辛",
  "戊辛丁",
  "壬甲",
];
/** (대상 오행 − 일간 오행) mod 5 순서: 같음, 내가 생, 내가 극, 나를 극, 나를 생. 각 칸은 [음양 같음, 다름] */
const TEN_GODS: readonly (readonly [TenGod, TenGod])[] = [
  ["비견", "겁재"],
  ["식신", "상관"],
  ["편재", "정재"],
  ["편관", "정관"],
  ["편인", "정인"],
];

function pick<T>(items: ArrayLike<T>, index: number): T {
  const item = items[index];
  if (item === undefined) throw new RangeError(`표 범위를 벗어난 번호: ${index}`);
  return item;
}

function indexIn(table: string, char: string, label: string): number {
  const index = char.length === 1 ? table.indexOf(char) : -1;
  if (index < 0) throw new RangeError(`${label}이 아닙니다: ${char}`);
  return index;
}

export function stemIndex(gan: string): number {
  return indexIn(STEMS, gan, "천간");
}

export function branchIndex(zhi: string): number {
  return indexIn(BRANCHES, zhi, "지지");
}

function polarityOf(index: number): Polarity {
  return index % 2 === 0 ? "양" : "음";
}

export function stemElement(gan: string): Element {
  return pick(ELEMENTS, stemIndex(gan) >> 1);
}

export function stemPolarity(gan: string): Polarity {
  return polarityOf(stemIndex(gan));
}

export function stemKo(gan: string): string {
  return pick(STEMS_KO, stemIndex(gan));
}

function branchElement(zhi: string): Element {
  return pick(BRANCH_ELEMENTS, branchIndex(zhi)) as Element;
}

/** 일간에서 본 대상 천간의 십신 */
export function tenGod(dayGan: string, gan: string): TenGod {
  const day = stemIndex(dayGan);
  const other = stemIndex(gan);
  const relation = ((other >> 1) - (day >> 1) + 5) % 5;
  return pick(TEN_GODS, relation)[day % 2 === other % 2 ? 0 : 1];
}

export function splitGanzhi(ganzhi: string): { gan: string; zhi: string } {
  const [gan, zhi, ...rest] = ganzhi;
  if (gan === undefined || zhi === undefined || rest.length > 0)
    throw new RangeError(`간지가 아닙니다: ${ganzhi}`);
  stemIndex(gan);
  branchIndex(zhi);
  return { gan, zhi };
}

/** 60갑자 번호(甲子 = 0) */
export function sexagenaryIndex(ganzhi: string): number {
  const { gan, zhi } = splitGanzhi(ganzhi);
  return (((stemIndex(gan) * 6 - branchIndex(zhi) * 5) % 60) + 60) % 60;
}

export function sexagenaryAt(index: number): string {
  const n = ((index % 60) + 60) % 60;
  return pick(STEMS, n % 10) + pick(BRANCHES, n % 12);
}

function hiddenStems(zhi: string, dayGan: string): HiddenStem[] {
  return [...pick(HIDDEN_STEMS, branchIndex(zhi))].map((gan, index) => ({
    gan,
    ganKo: stemKo(gan),
    element: stemElement(gan),
    tenGod: tenGod(dayGan, gan),
    main: index === 0,
  }));
}

/** 대운·세운·월운 한 칸: 천간 십신과 지지 본기 십신 */
export function buildFlow(ganzhi: string, dayGan: string): Flow {
  const { gan, zhi } = splitGanzhi(ganzhi);
  const mainStem = pick(pick(HIDDEN_STEMS, branchIndex(zhi)), 0);
  return {
    ganzhi,
    ganzhiKo: stemKo(gan) + pick(BRANCHES_KO, branchIndex(zhi)),
    ganTenGod: tenGod(dayGan, gan),
    zhiTenGod: tenGod(dayGan, mainStem),
  };
}

export function buildPillar(
  ganzhi: string,
  dayGan: string,
  options: { isDayPillar: boolean; estimated: boolean },
): Pillar {
  const { gan, zhi } = splitGanzhi(ganzhi);
  const flow = buildFlow(ganzhi, dayGan);
  return {
    ganzhi,
    ganzhiKo: flow.ganzhiKo,
    gan,
    ganKo: stemKo(gan),
    ganElement: stemElement(gan),
    ganPolarity: stemPolarity(gan),
    ganTenGod: options.isDayPillar ? "일간" : flow.ganTenGod,
    zhi,
    zhiKo: pick(BRANCHES_KO, branchIndex(zhi)),
    zhiElement: branchElement(zhi),
    zhiPolarity: polarityOf(branchIndex(zhi)),
    zhiTenGod: flow.zhiTenGod,
    hiddenStems: hiddenStems(zhi, dayGan),
    estimated: options.estimated,
  };
}
