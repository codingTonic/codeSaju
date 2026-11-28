// 시간대 없는 달력 날짜·벽시계 계산. Date는 UTC 필드만 써서 실행 환경의 시간대와 무관하다.

export interface CivilDate {
  year: number;
  month: number;
  day: number;
}

export interface WallClock extends CivilDate {
  hour: number;
  minute: number;
  second: number;
}

const DAY_MS = 86_400_000;

export function pad(value: number, width = 2): string {
  return String(value).padStart(width, "0");
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

export function isValidCivilDate({ year, month, day }: CivilDate): boolean {
  return (
    [year, month, day].every(Number.isInteger) &&
    year >= 1 &&
    year <= 9999 &&
    month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <= daysInMonth(year, month)
  );
}

/** 1970-01-01 00:00:00부터 센 초. 벽시계를 UTC인 것처럼 센다(시간대 계산은 호출하는 쪽에서). */
export function toEpochSeconds(clock: WallClock): number {
  const date = new Date(0);
  date.setUTCFullYear(clock.year, clock.month - 1, clock.day);
  date.setUTCHours(clock.hour, clock.minute, clock.second, 0);
  return date.getTime() / 1000;
}

export function fromEpochSeconds(seconds: number): WallClock {
  const date = new Date(seconds * 1000);
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
    hour: date.getUTCHours(),
    minute: date.getUTCMinutes(),
    second: date.getUTCSeconds(),
  };
}

function atMidnight(date: CivilDate): WallClock {
  return { year: date.year, month: date.month, day: date.day, hour: 0, minute: 0, second: 0 };
}

export function addDays(date: CivilDate, days: number): CivilDate {
  const { year, month, day } = fromEpochSeconds(toEpochSeconds(atMidnight(date)) + (days * DAY_MS) / 1000);
  return { year, month, day };
}

/** to − from (달력 날짜 수) */
export function daysBetween(from: CivilDate, to: CivilDate): number {
  return Math.round(((toEpochSeconds(atMidnight(to)) - toEpochSeconds(atMidnight(from))) * 1000) / DAY_MS);
}

/** 연도만 바꾼다. 2월 29일이 없는 해면 28일. */
export function shiftYears(date: CivilDate, years: number): CivilDate {
  const year = date.year + years;
  const day = date.month === 2 && date.day === 29 && !isLeapYear(year) ? 28 : date.day;
  return { year, month: date.month, day };
}

export function formatDate(date: CivilDate): string {
  return `${pad(date.year, 4)}-${pad(date.month)}-${pad(date.day)}`;
}

/** "YYYY-MM-DD HH:MM:SS" */
export function formatClock(clock: WallClock): string {
  return `${formatDate(clock)} ${pad(clock.hour)}:${pad(clock.minute)}:${pad(clock.second)}`;
}

export function parseDate(text: string): CivilDate {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  const date = match ? { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) } : null;
  if (!date || !isValidCivilDate(date)) throw new RangeError(`날짜 형식이 아닙니다(YYYY-MM-DD): ${text}`);
  return date;
}

export function parseClock(text: string): WallClock {
  const match = /^(\d{4}-\d{2}-\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(text);
  if (!match?.[1]) throw new RangeError(`시각 형식이 아닙니다(YYYY-MM-DD HH:MM:SS): ${text}`);
  return {
    ...parseDate(match[1]),
    hour: Number(match[2]),
    minute: Number(match[3]),
    second: Number(match[4]),
  };
}

/** a < b면 음수, 같으면 0, a > b면 양수 */
export function compareDates(a: CivilDate, b: CivilDate): number {
  return a.year - b.year || a.month - b.month || a.day - b.day;
}
