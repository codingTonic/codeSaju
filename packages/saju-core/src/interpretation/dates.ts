// 날짜 문자열("YYYY-MM-DD") 계산. 시계를 읽지 않는다: 기준일은 언제나 인자로 받는다.
import { ganzhiAt } from "./tables.ts";

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

/** 그 날짜의 일련번호(1970-01-01 = 0). 달력에 없는 날짜면 던진다. */
export function dayNumber(isoDate: string): number {
  const match = ISO_DATE.exec(isoDate);
  if (!match) throw new RangeError(`not a YYYY-MM-DD date: ${isoDate}`);
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const time = Date.UTC(year, month - 1, day);
  const back = new Date(time);
  if (back.getUTCFullYear() !== year || back.getUTCMonth() !== month - 1 || back.getUTCDate() !== day) {
    throw new RangeError(`not a calendar date: ${isoDate}`);
  }
  return Math.round(time / DAY_MS);
}

export function dateOfDayNumber(dayNumberValue: number): string {
  return new Date(dayNumberValue * DAY_MS).toISOString().slice(0, 10);
}

export function addDays(isoDate: string, days: number): string {
  return dateOfDayNumber(dayNumber(isoDate) + days);
}

export function daysBetween(from: string, to: string): number {
  return dayNumber(to) - dayNumber(from);
}

/** 그 날(00:00)의 일진. 1970-01-01은 辛巳(60갑자 색인 17). */
export function dayGanzhi(isoDate: string): string {
  return ganzhiAt(dayNumber(isoDate) + 17);
}

/** 그 해 한가운데(7월 1일)의 세운 간지. 4년이 甲子. */
export function yearGanzhi(year: number): string {
  return ganzhiAt(year - 4);
}
