// 대운 (01-calendar.md 13.1~13.3절). lunar_python Yun(sect 1)의 계산을 그대로 옮겼다.
// 라이브러리의 버릇(23시대를 亥로 세기, 날짜 차를 달력 날짜로 세기)도 그대로 둔다(결정 T3).
import type { BirthInput, Chart, Decade } from "../types.ts";
import { addDays, formatDate, parseDate, shiftYears, type WallClock } from "./dates.ts";
import { buildFlow, sexagenaryAt, sexagenaryIndex, stemPolarity } from "./ganzhi.ts";
import type { Solar } from "./lunar.ts";
import { jieSolarKst, termLunar, toSolar } from "./terms.ts";

const DECADE_COUNT = 11;

/** 대운 시작 계산용 시진 번호: 23시대는 11(亥), 그 밖은 子=0(00시대), 丑=1 … */
function doubleHourIndex(solar: Solar): number {
  const hour = solar.getHour();
  return hour === 23 ? 11 : Math.floor((hour + 1) / 2);
}

/** 3일 = 1년, 1일 = 4개월, 1시진 = 10일 */
function startOffset(start: Solar, end: Solar): { years: number; months: number; days: number } {
  let hourDiff = doubleHourIndex(end) - doubleHourIndex(start);
  let dayDiff = end.subtract(start);
  if (hourDiff < 0) {
    hourDiff += 12;
    dayDiff -= 1;
  }
  const extraMonths = Math.trunc((hourDiff * 10) / 30);
  const totalMonths = dayDiff * 4 + extraMonths;
  const years = Math.trunc(totalMonths / 12);
  return { years, months: totalMonths - years * 12, days: hourDiff * 10 - extraMonths * 30 };
}

export function computeLuck(params: {
  /** 출생 KST 벽시계(시간 모름이면 12:00) */
  birth: WallClock;
  timeKnown: boolean;
  gender: BirthInput["gender"];
  yearGan: string;
  monthGanzhi: string;
  dayGan: string;
}): Chart["luck"] {
  const { birth, yearGan, monthGanzhi, dayGan } = params;
  const forward = (stemPolarity(yearGan) === "양") === (params.gender === "male");

  const birthSolar = toSolar(birth);
  const terms = termLunar(birthSolar);
  const offset = forward
    ? startOffset(birthSolar, jieSolarKst(terms.getNextJie()))
    : startOffset(jieSolarKst(terms.getPrevJie()), birthSolar);
  const startDate = birthSolar.nextYear(offset.years).nextMonth(offset.months).next(offset.days).toYmd();
  const first = parseDate(startDate);

  const monthIndex = sexagenaryIndex(monthGanzhi);
  const decades: Decade[] = Array.from({ length: DECADE_COUNT }, (_, index) => {
    const order = index + 1;
    const startYear = first.year + index * 10;
    const startAge = startYear - birth.year + 1; // 세는나이
    return {
      ...buildFlow(sexagenaryAt(monthIndex + (forward ? order : -order)), dayGan),
      startYear,
      endYear: startYear + 9,
      startAge,
      endAge: startAge + 9,
      startDate: formatDate(shiftYears(first, index * 10)),
      endDate: formatDate(addDays(shiftYears(first, order * 10), -1)),
    };
  });

  return {
    forward,
    direction: forward ? "순행" : "역행",
    start: { ...offset, date: startDate, estimated: !params.timeKnown },
    decades,
  };
}
