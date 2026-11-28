// 네 기둥의 간지 (01-calendar.md 4~8절).
import type { WallClock } from "./dates.ts";
import { termLunar, toSolar } from "./terms.ts";

export interface PillarGanzhi {
  year: string;
  month: string;
  day: string;
  hour: string;
}

/**
 * 연주·월주: KST − 1시간을 UTC+8 절기 표와 비교(立春·12節 절입 순간).
 * 일주: KST 벽시계의 양력 날짜(00:00에 바뀜). 시주: 23:00~00:59 子시, 23시대 천간은 다음 날 일간 기준(야자시).
 */
export function pillarGanzhi(kst: WallClock): PillarGanzhi {
  const solar = toSolar(kst);
  const terms = termLunar(solar);
  const civil = solar.getLunar().getEightChar();
  return {
    year: terms.getYearInGanZhiExact(),
    month: terms.getMonthInGanZhiExact(),
    day: civil.getDay(),
    hour: civil.getTime(),
  };
}

/** 시간 모름일 때, 그 날 00:00:00과 23:59:59의 값이 달라 확정할 수 없는 연주·월주 */
export function uncertainTermPillars(kst: WallClock): ("year" | "month")[] {
  const start = pillarGanzhi({ ...kst, hour: 0, minute: 0, second: 0 });
  const end = pillarGanzhi({ ...kst, hour: 23, minute: 59, second: 59 });
  return (["year", "month"] as const).filter((key) => start[key] !== end[key]);
}
