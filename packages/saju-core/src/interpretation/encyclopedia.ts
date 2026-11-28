// 삼명통회 · 납음, 공망, 신살. 02 문서 7절.
import type { Natal } from "./natal.ts";
import { at, BRANCHES, branchReading, type Position, place, sexagenaryIndex } from "./tables.ts";
import type { ByPosition, Encyclopedia, Star } from "./types.ts";

const NAYIN = [
  "해중금",
  "노중화",
  "대림목",
  "노방토",
  "검봉금",
  "산두화",
  "간하수",
  "성두토",
  "백랍금",
  "양류목",
  "천중수",
  "옥상토",
  "벽력화",
  "송백목",
  "장류수",
  "사중금",
  "산하화",
  "평지목",
  "벽상토",
  "금박금",
  "복등화",
  "천하수",
  "대역토",
  "차천금",
  "상자목",
  "대계수",
  "사중토",
  "천상화",
  "석류목",
  "대해수",
] as const;
const NOBLE: Record<string, string> = {
  甲: "丑未",
  戊: "丑未",
  庚: "丑未",
  乙: "子申",
  己: "子申",
  丙: "亥酉",
  丁: "亥酉",
  壬: "巳卯",
  癸: "巳卯",
  辛: "午寅",
};
const LITERARY: Record<string, string> = {
  甲: "巳",
  乙: "午",
  丙: "申",
  丁: "酉",
  戊: "申",
  己: "酉",
  庚: "亥",
  辛: "子",
  壬: "寅",
  癸: "卯",
};
const BLADE: Record<string, string> = { 甲: "卯", 丙: "午", 戊: "午", 庚: "酉", 壬: "子" };
/** 삼합 무리별 (역마, 도화, 화개) */
const TRINE_STARS: readonly (readonly [string, string])[] = [
  ["申子辰", "寅酉辰"],
  ["寅午戌", "申卯戌"],
  ["巳酉丑", "亥午丑"],
  ["亥卯未", "巳子未"],
];
const TRINE_STAR_NAMES = ["역마", "도화", "화개"] as const;
const KUIGANG = ["庚辰", "庚戌", "壬辰", "戊戌"];
const WHITE_TIGER = ["甲辰", "乙未", "丙戌", "丁丑", "戊辰", "壬戌", "癸丑"];

export function nayin(stem: string, branch: string): string {
  return at(NAYIN, sexagenaryIndex(stem, branch) >> 1);
}

/** 공망: 일주가 속한 순(旬)에서 남는 두 지지. */
export function voidBranches(stem: string, branch: string): string {
  const start = Math.floor(sexagenaryIndex(stem, branch) / 10) * 10;
  return at(BRANCHES, (start + 10) % 12) + at(BRANCHES, (start + 11) % 12);
}

export function buildEncyclopedia(natal: Natal): Encyclopedia {
  const seats = (targets: string, skip?: Position) =>
    natal.branches
      .filter((seat) => targets.includes(seat.char) && seat.position !== skip)
      .map((seat) => place(seat.position, "지"));
  const stars: Star[] = [];

  const byDayStem: readonly (readonly [string, string])[] = [
    ["천을귀인", NOBLE[natal.dayStem] ?? ""],
    ["문창귀인", LITERARY[natal.dayStem] ?? ""],
    ["양인", BLADE[natal.dayStem] ?? ""],
  ];
  for (const [name, targets] of byDayStem) {
    const found = seats(targets);
    if (found.length > 0) stars.push({ name, basis: "일간 기준", positions: found });
  }

  const bases: readonly (readonly [Position, Star["basis"]])[] = [
    ["day", "일지 기준"],
    ["year", "연지 기준"],
  ];
  for (const [basisPosition, basis] of bases) {
    const basisBranch = natal.branches.find((seat) => seat.position === basisPosition)?.char ?? "";
    const group = TRINE_STARS.find(([members]) => members.includes(basisBranch));
    if (group === undefined) continue;
    TRINE_STAR_NAMES.forEach((name, index) => {
      const found = seats(at(group[1], index), basisPosition);
      // 일지·연지 기준이 같은 칸을 가리키면 한 번만
      const seen = stars.some((star) => star.name === name && star.positions.join() === found.join());
      if (found.length > 0 && !seen) stars.push({ name, basis, positions: found });
    });
  }

  const dayPillar = natal.dayStem + natal.dayBranch;
  if (KUIGANG.includes(dayPillar)) stars.push({ name: "괴강", basis: "일주 간지", positions: [] });
  if (WHITE_TIGER.includes(dayPillar)) stars.push({ name: "백호", basis: "일주 간지", positions: [] });

  const nayinByPosition: ByPosition<string> = {};
  natal.stems.forEach(({ position, char }, index) => {
    nayinByPosition[position] = nayin(char, at(natal.branches, index).char);
  });
  const voids = voidBranches(natal.dayStem, natal.dayBranch);
  return {
    nayin: nayinByPosition,
    stars,
    void: { branches: [...voids].map(branchReading).join("·"), positions: seats(voids, "day") },
  };
}
