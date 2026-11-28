// 원국을 해석 규칙이 보는 모양으로: 있는 자리만, 자리 순으로. 02 문서 0절·5.3절.
import type { Chart, TenGod } from "../types.ts";
import {
  type Category,
  categoryOf,
  hiddenStems,
  isTenGod,
  type Position,
  place,
  stemElement,
  tenGod,
  unique,
} from "./tables.ts";

export interface Seat {
  position: Position;
  char: string;
}

export interface HiddenSeat {
  position: Position;
  branch: string;
  stem: string;
  /** 0이 본기 */
  index: number;
}

export interface Natal {
  positions: Position[];
  stems: Seat[];
  branches: Seat[];
  dayStem: string;
  dayBranch: string;
  monthBranch: string;
  dayElement: ReturnType<typeof stemElement>;
  /** 일간을 뺀 천간, 자리 순 */
  otherStems: Seat[];
  /** 자리 순으로 모든 지장간 */
  hidden: HiddenSeat[];
}

export function natalOf(chart: Pick<Chart, "pillars">): Natal {
  const { year, month, day, hour } = chart.pillars;
  const pillars: [Position, { gan: string; zhi: string }][] = [
    ["year", year],
    ["month", month],
    ["day", day],
  ];
  if (hour) pillars.push(["time", hour]);
  const stems = pillars.map(([position, pillar]) => ({ position, char: pillar.gan }));
  const branches = pillars.map(([position, pillar]) => ({ position, char: pillar.zhi }));
  return {
    positions: pillars.map(([position]) => position),
    stems,
    branches,
    dayStem: day.gan,
    dayBranch: day.zhi,
    monthBranch: month.zhi,
    dayElement: stemElement(day.gan),
    otherStems: stems.filter((seat) => seat.position !== "day"),
    hidden: branches.flatMap(({ position, char }) =>
      hiddenStems(char).map((stem, index) => ({ position, branch: char, stem, index })),
    ),
  };
}

export function godOf(natal: Natal, stem: string): TenGod {
  return tenGod(natal.dayStem, stem);
}

export function categoryOfStem(natal: Natal, stem: string): Category {
  return categoryOf(godOf(natal, stem));
}

/** 십성 이름 또는 무리 이름. */
export type Target = TenGod | Category;

export function matchesTarget(god: TenGod, target: Target): boolean {
  return isTenGod(target) ? god === target : categoryOf(god) === target;
}

export interface Found {
  /** 드러난 천간 칸(일간 제외) */
  stems: string[];
  /** 본기 칸 */
  mains: string[];
  /** 본기가 아닌 지장간 칸 */
  hidden: string[];
}

export function where(natal: Natal, target: Target): Found {
  const found: Found = { stems: [], mains: [], hidden: [] };
  for (const { position, char } of natal.otherStems) {
    if (matchesTarget(godOf(natal, char), target)) found.stems.push(place(position, "간"));
  }
  for (const { position, stem, index } of natal.hidden) {
    if (matchesTarget(godOf(natal, stem), target)) {
      (index === 0 ? found.mains : found.hidden).push(place(position, "지"));
    }
  }
  return found;
}

export function isVisible(found: Found): boolean {
  return found.stems.length > 0 || found.mains.length > 0;
}

export function presenceText(found: Found): string {
  const parts: string[] = [];
  if (found.stems.length > 0) parts.push(`${found.stems.join("·")}에 드러남`);
  if (found.mains.length > 0) parts.push(`${found.mains.join("·")} 본기`);
  if (found.hidden.length > 0 && parts.length === 0) {
    parts.push(`${unique(found.hidden).join("·")} 지장간에만 있음`);
  }
  return parts.join(", ") || "원국에 없음";
}

export function presenceOf(natal: Natal, target: Target): string {
  return presenceText(where(natal, target));
}
