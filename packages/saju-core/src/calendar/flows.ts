// 세운·월운·추천일 (01-calendar.md 14~16절). 모두 기준일("오늘", KST)에서 출발한다.
import type { AnnualFlow, MonthlyFlow, SpecialDate, TenGod } from "../types.ts";
import {
  addDays,
  type CivilDate,
  formatDate,
  fromEpochSeconds,
  parseClock,
  toEpochSeconds,
} from "./dates.ts";
import { buildFlow, splitGanzhi, tenGod } from "./ganzhi.ts";
import { Solar } from "./lunar.ts";
import { jieBoundary, termLunar, toSolar } from "./terms.ts";

const MONTH_COUNT = 12;

/** 그 날짜 00:00을 보정 없이 UTC+8 표와 비교한 연주. 立春 당일은 아직 전년도다(원본 그대로). */
function annualGanzhi(date: CivilDate): string {
  return Solar.fromYmd(date.year, date.month, date.day).getLunar().getYearInGanZhiExact();
}

function midYear(year: number): CivilDate {
  return { year, month: 7, day: 1 };
}

/** 기준 해와 다음 해. 1월 1일~立春 사이면 기준 해는 전년도다. */
export function annualFlows(dayGan: string, today: CivilDate): AnnualFlow[] {
  const current = annualGanzhi(today);
  const year = current === annualGanzhi(midYear(today.year)) ? today.year : today.year - 1;
  return [
    { year, ...buildFlow(current, dayGan) },
    { year: year + 1, ...buildFlow(annualGanzhi(midYear(year + 1)), dayGan) },
  ];
}

/** 기준일 00:00 KST가 든 절월부터 12칸. 다음 칸의 기준은 이번 칸의 끝 節(KST) + 1초. */
export function monthlyFlows(dayGan: string, today: CivilDate): MonthlyFlow[] {
  const months: MonthlyFlow[] = [];
  let reference = toSolar({ ...today, hour: 0, minute: 0, second: 0 });
  for (let index = 0; index < MONTH_COUNT; index++) {
    const lunar = termLunar(reference);
    const end = jieBoundary(lunar.getNextJie());
    months.push({
      ...buildFlow(lunar.getMonthInGanZhiExact(), dayGan),
      start: jieBoundary(lunar.getPrevJie()),
      end,
    });
    reference = toSolar(fromEpochSeconds(toEpochSeconds(parseClock(end.datetime)) + 1));
  }
  return months;
}

const SPECIAL_GROUPS: readonly {
  group: SpecialDate["group"];
  tenGods: readonly TenGod[];
  gapAfter: number;
}[] = [
  { group: 0, tenGods: ["비견", "겁재"], gapAfter: 13 },
  { group: 1, tenGods: ["식신", "상관"], gapAfter: 8 },
  { group: 2, tenGods: ["편재", "정재"], gapAfter: 13 },
  { group: 3, tenGods: ["편관", "정관"], gapAfter: 8 },
  { group: 4, tenGods: ["편인", "정인"], gapAfter: 8 },
];
const SPECIAL_LEAD_DAYS = 4;
const SPECIAL_SEARCH_DAYS = 24;

/** 십신 묶음마다 일진 천간이 맞는 첫 날. 24일 안에 없으면 그 묶음은 건너뛴다. */
export function specialDates(dayGan: string, today: CivilDate): SpecialDate[] {
  const selected: SpecialDate[] = [];
  let cursor = addDays(today, SPECIAL_LEAD_DAYS);
  for (const { group, tenGods, gapAfter } of SPECIAL_GROUPS) {
    for (let offset = 0; offset < SPECIAL_SEARCH_DAYS; offset++) {
      const candidate = addDays(cursor, offset);
      const ganzhi = Solar.fromYmd(candidate.year, candidate.month, candidate.day)
        .getLunar()
        .getDayInGanZhiExact2();
      const found = tenGod(dayGan, splitGanzhi(ganzhi).gan);
      if (tenGods.includes(found)) {
        selected.push({ group, date: formatDate(candidate), ganzhi, tenGod: found });
        cursor = addDays(candidate, gapAfter);
        break;
      }
    }
  }
  return selected;
}
