// 추천일 5개. 02 문서 12.1절. 길일·흉일로 부르지 않는다.
import type { TenGod } from "../types.ts";
import { addDays, dayGanzhi } from "./dates.ts";
import { splitGanzhi, tenGod } from "./tables.ts";
import type { StorySpecialDate } from "./types.ts";

/** 무리 순서와 그 무리를 고른 뒤 띄우는 날수. */
const GROUPS: readonly (readonly [readonly [TenGod, TenGod], number])[] = [
  [["비견", "겁재"], 13],
  [["식신", "상관"], 8],
  [["편재", "정재"], 13],
  [["편관", "정관"], 8],
  [["편인", "정인"], 8],
];
const FIRST_OFFSET = 4;
const SEARCH_DAYS = 24;

export function pickSpecialDates(dayStem: string, referenceDate: string): StorySpecialDate[] {
  const selected: StorySpecialDate[] = [];
  let cursor = addDays(referenceDate, FIRST_OFFSET);
  GROUPS.forEach(([gods, gap], group) => {
    for (let offset = 0; offset < SEARCH_DAYS; offset += 1) {
      const date = addDays(cursor, offset);
      const ganZhi = dayGanzhi(date);
      const god = tenGod(dayStem, splitGanzhi(ganZhi).stem);
      if (gods.includes(god)) {
        selected.push({ group: group as StorySpecialDate["group"], date, ganZhi, tenGod: god });
        cursor = addDays(date, gap);
        break;
      }
    }
  });
  return selected;
}
