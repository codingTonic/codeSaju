// 연해자평 · 뼈대(십성 분포, 십이운성, 배우자 자리와 별). 02 문서 6절.
import type { TenGod } from "../types.ts";
import { godOf, type Natal, presenceOf } from "./natal.ts";
import {
  at,
  BRANCHES,
  branchIndex,
  CATEGORIES,
  isYangStem,
  mainStem,
  type Position,
  stemIndex,
  TEN_GODS,
} from "./tables.ts";
import type { ByPosition, Skeleton } from "./types.ts";

const TWELVE_STAGES = [
  "장생",
  "목욕",
  "관대",
  "건록",
  "제왕",
  "쇠",
  "병",
  "사",
  "묘",
  "절",
  "태",
  "양",
] as const;
/** 천간 甲..癸의 장생지 */
const LONG_LIFE = "亥午寅酉寅酉巳子申卯";

/** 십이운성: 양간은 순행, 음간은 역행. */
export function twelveStage(stem: string, branch: string): string {
  const start = BRANCHES.indexOf(at(LONG_LIFE, stemIndex(stem)));
  const here = branchIndex(branch);
  const step = isYangStem(stem) ? here - start : start - here;
  return at(TWELVE_STAGES, ((step % 12) + 12) % 12);
}

export interface TenGodSeat {
  position: Position;
  tenGod: TenGod;
}

/** 드러난 천간(일간 제외) · 본기 · 그 밖의 지장간의 십성. */
export function tenGodSeats(natal: Natal): {
  stems: TenGodSeat[];
  mains: TenGodSeat[];
  hidden: TenGodSeat[];
} {
  const seat = (position: Position, stem: string): TenGodSeat => ({ position, tenGod: godOf(natal, stem) });
  return {
    stems: natal.otherStems.map(({ position, char }) => seat(position, char)),
    mains: natal.hidden.filter((h) => h.index === 0).map((h) => seat(h.position, h.stem)),
    hidden: natal.hidden.filter((h) => h.index > 0).map((h) => seat(h.position, h.stem)),
  };
}

export function buildSkeleton(natal: Natal, gender: "male" | "female"): Skeleton {
  const { stems, mains, hidden } = tenGodSeats(natal);
  const visible = new Set([...stems, ...mains].map((entry) => entry.tenGod));
  const hiddenGods = new Set(hidden.map((entry) => entry.tenGod));
  const hiddenOnly = TEN_GODS.filter((god) => !visible.has(god) && hiddenGods.has(god));
  const missing = TEN_GODS.filter((god) => !visible.has(god) && !hiddenGods.has(god));
  const twelveStages: ByPosition<string> = {};
  for (const { position, char } of natal.branches) twelveStages[position] = twelveStage(natal.dayStem, char);
  const star = gender === "male" ? "재성" : "관성";
  const categoryPresence = Object.fromEntries(
    CATEGORIES.map((category) => [category, presenceOf(natal, category)]),
  ) as Skeleton["categoryPresence"];
  return {
    monthTenGod: godOf(natal, mainStem(natal.monthBranch)),
    hiddenOnly,
    missing,
    categoryPresence,
    twelveStages,
    spouse: {
      palace_ten_god: godOf(natal, mainStem(natal.dayBranch)),
      palace_stage: twelveStage(natal.dayStem, natal.dayBranch),
      star,
      star_presence: presenceOf(natal, star),
    },
  };
}
