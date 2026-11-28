// 합·충·형·파·해: 원국 안(8절)과 운 기둥 ↔ 원국(10절).
import type { Element } from "../types.ts";
import type { Natal } from "./natal.ts";
import { pickParticle } from "./particle.ts";
import { BRANCHES, branchReading, POSITIONS, type Position, place, STEMS, stemReading } from "./tables.ts";
import type { LuckRelation, NatalRelation } from "./types.ts";

type PairTable<T> = readonly (readonly [string, T])[];
const STEM_COMBINE: PairTable<Element> = [
  ["甲己", "토"],
  ["乙庚", "금"],
  ["丙辛", "수"],
  ["丁壬", "목"],
  ["戊癸", "화"],
];
const STEM_CLASH = ["甲庚", "乙辛", "丙壬", "丁癸"];
const BRANCH_COMBINE: PairTable<Element> = [
  ["子丑", "토"],
  ["寅亥", "목"],
  ["卯戌", "화"],
  ["辰酉", "금"],
  ["巳申", "수"],
  ["午未", "화"],
];
const BRANCH_CLASH = ["子午", "丑未", "寅申", "卯酉", "辰戌", "巳亥"];
const BRANCH_PUNISH = ["寅巳", "巳申", "寅申", "丑戌", "戌未", "丑未", "子卯"];
const SELF_PUNISH = "辰午酉亥";
const BRANCH_BREAK = ["子酉", "丑辰", "寅亥", "卯午", "巳申", "未戌"];
const BRANCH_HARM = ["子未", "丑午", "寅巳", "卯辰", "申亥", "酉戌"];
/** 삼합(가운데 글자가 왕지)과 방합, 표 순서가 나열 순서 */
const TRIADS: PairTable<Element> = [
  ["申子辰", "수"],
  ["亥卯未", "목"],
  ["寅午戌", "화"],
  ["巳酉丑", "금"],
];
const DIRECTIONS: PairTable<Element> = [
  ["寅卯辰", "목"],
  ["巳午未", "화"],
  ["申酉戌", "금"],
  ["亥子丑", "수"],
];
const GROUP_TABLES = [
  [TRIADS, "삼합"],
  [DIRECTIONS, "방합"],
] as const;

const isPair = (pair: string, a: string, b: string) => pair === a + b || pair === b + a;
const hasPair = (pairs: readonly string[], a: string, b: string) => pairs.some((pair) => isPair(pair, a, b));
const combined = (table: PairTable<Element>, a: string, b: string): Element | null =>
  table.find(([pair]) => isPair(pair, a, b))?.[1] ?? null;

type BranchKind = "충" | "합" | "형" | "해" | "파";

/** 두 지지 사이의 관계 종류, 충·합·형·해·파 순서. 같은 지지면 자형만. */
export function branchKinds(a: string, b: string): BranchKind[] {
  if (a === b) return SELF_PUNISH.includes(a) ? ["형"] : [];
  const kinds: BranchKind[] = [];
  if (hasPair(BRANCH_CLASH, a, b)) kinds.push("충");
  if (combined(BRANCH_COMBINE, a, b) !== null) kinds.push("합");
  if (hasPair(BRANCH_PUNISH, a, b)) kinds.push("형");
  if (hasPair(BRANCH_HARM, a, b)) kinds.push("해");
  if (hasPair(BRANCH_BREAK, a, b)) kinds.push("파");
  return kinds;
}

function branchRelationName(a: string, b: string, kinds: readonly [BranchKind, ...BranchKind[]]): string {
  const [first, second] = BRANCHES.indexOf(a) <= BRANCHES.indexOf(b) ? [a, b] : [b, a];
  const [kind, ...rest] = kinds;
  return (
    branchReading(first) + branchReading(second) + kind + (rest.length > 0 ? `(${rest.join("·")} 겸함)` : "")
  );
}

/** 두 지지의 관계 이름과 합 오행(첫 종류가 합일 때만). 관계가 없으면 null. */
export function branchRelation(a: string, b: string): { name: string; element: Element | null } | null {
  const [first, ...rest] = branchKinds(a, b);
  if (first === undefined) return null;
  return {
    name: branchRelationName(a, b, [first, ...rest]),
    element: first === "합" ? combined(BRANCH_COMBINE, a, b) : null,
  };
}

/** 두 천간의 합·충. 이름은 천간 순서로 정렬한 읽기 + 종류. */
export function stemRelation(a: string, b: string): { name: string; element: Element | null } | null {
  const [first, second] = STEMS.indexOf(a) <= STEMS.indexOf(b) ? [a, b] : [b, a];
  const label = stemReading(first) + stemReading(second);
  const element = combined(STEM_COMBINE, a, b);
  if (element !== null) return { name: `${label}합`, element };
  if (hasPair(STEM_CLASH, a, b)) return { name: `${label}충`, element: null };
  return null;
}

const groupName = (group: string) => [...group].map(branchReading).join("");
const isAdjacent = (a: Position, b: Position) => Math.abs(POSITIONS.indexOf(a) - POSITIONS.indexOf(b)) === 1;

/** 원국 안의 관계: 천간 짝 → 지지 짝 → 삼합·반합 → 방합. */
export function buildRelations(natal: Natal): NatalRelation[] {
  const found: NatalRelation[] = [];
  const pairs = <T>(seats: readonly T[]): [T, T][] =>
    seats.flatMap((a, i) => seats.slice(i + 1).map((b): [T, T] => [a, b]));
  for (const [a, b] of pairs(natal.stems)) {
    const relation = stemRelation(a.char, b.char);
    if (relation) {
      found.push({
        scope: "천간",
        ...relation,
        positions: [a.position, b.position],
        adjacent: isAdjacent(a.position, b.position),
      });
    }
  }
  for (const [a, b] of pairs(natal.branches)) {
    const relation = branchRelation(a.char, b.char);
    if (relation) {
      found.push({
        scope: "지지",
        ...relation,
        positions: [a.position, b.position],
        adjacent: isAdjacent(a.position, b.position),
      });
    }
  }
  const present = new Set(natal.branches.map((seat) => seat.char));
  for (const [table, full] of GROUP_TABLES) {
    for (const [group, element] of table) {
      const members = [...group].filter((branch) => present.has(branch));
      let kind: string;
      if (members.length === 3) kind = full;
      else if (full === "삼합" && members.length === 2 && members.includes(group.charAt(1))) kind = "반합";
      else continue;
      found.push({
        scope: "지지",
        name: `${groupName(members.join(""))} ${kind}`,
        element,
        positions: natal.branches.filter((seat) => members.includes(seat.char)).map((seat) => seat.position),
        adjacent: true,
      });
    }
  }
  return found;
}

/** 운 기둥(천간·지지)과 원국의 관계. 운에는 반합이 없다: 나머지 두 글자가 모두 원국에 있어야 한다. */
export function luckRelations(natal: Natal, stem: string, branch: string): LuckRelation[] {
  const found: LuckRelation[] = [];
  const withWord = (reading: string) => reading + pickParticle(reading, "과", "와");
  for (const { position, char } of natal.stems) {
    const relation = stemRelation(stem, char);
    if (relation) {
      found.push({
        name: relation.name,
        with: position,
        label: `${place(position, "간")} ${withWord(stemReading(char))} ${relation.name}`,
      });
    }
  }
  for (const { position, char } of natal.branches) {
    const relation = branchRelation(branch, char);
    if (relation) {
      found.push({
        name: relation.name,
        with: position,
        label: `${place(position, "지")} ${withWord(branchReading(char))} ${relation.name}`,
      });
    }
  }
  const present = new Set(natal.branches.map((seat) => seat.char));
  for (const [table, full] of GROUP_TABLES) {
    for (const [group, element] of table) {
      if (!group.includes(branch)) continue;
      const others = [...group].filter((member) => member !== branch && present.has(member));
      if (others.length === 2) {
        const name = `${groupName(group)} ${full}`;
        found.push({
          name,
          with: "chart",
          label: `원국의 ${withWord(others.map(branchReading).join("·"))} ${name}(${element}) 완성`,
        });
      }
    }
  }
  return found;
}
