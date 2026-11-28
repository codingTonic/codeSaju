// 만세력 한 벌: 원국·대운·세운·월운·추천일 (docs/rules/01-calendar.md).
// 순수 함수다. "오늘"은 인자(referenceDate)로만 받는다.
import type { BirthInput, Chart, Element, Pillar } from "../types.ts";
import { resolveBirth } from "./birth.ts";
import { formatClock, parseDate } from "./dates.ts";
import { annualFlows, monthlyFlows, specialDates } from "./flows.ts";
import { buildPillar, splitGanzhi } from "./ganzhi.ts";
import { solarToKoreanLunar } from "./korean-lunar.ts";
import { computeLuck } from "./luck.ts";
import { pillarGanzhi, uncertainTermPillars } from "./pillars.ts";

export interface ChartOptions {
  id: string;
  /** 기준일("오늘"), 한국 날짜 YYYY-MM-DD */
  referenceDate: string;
}

function countElements(pillars: Pillar[]): Chart["elementCounts"] {
  const counts: Record<Element, number> = { 목: 0, 화: 0, 토: 0, 금: 0, 수: 0 };
  for (const pillar of pillars) {
    counts[pillar.ganElement] += 1;
    counts[pillar.zhiElement] += 1;
  }
  return counts;
}

/**
 * 출생 입력을 한국 표준시(UTC+9 고정) 벽시계로 보고 계산한다. 서머타임·옛 표준시 보정은 하지 않는다.
 * 보정이 필요하면 먼저 `toKoreanStandardTime`을 거친 입력을 넣는다.
 * 받아들일 수 없는 입력이면 `BirthInputError`.
 */
export function computeChart(input: BirthInput, options: ChartOptions): Chart {
  const today = parseDate(options.referenceDate);
  const { clock, timeKnown } = resolveBirth(input, today);

  const ganzhi = pillarGanzhi(clock);
  const dayGan = splitGanzhi(ganzhi.day).gan;
  const uncertain = timeKnown ? [] : uncertainTermPillars(clock);
  const pillars = {
    year: buildPillar(ganzhi.year, dayGan, { isDayPillar: false, estimated: uncertain.includes("year") }),
    month: buildPillar(ganzhi.month, dayGan, { isDayPillar: false, estimated: uncertain.includes("month") }),
    day: buildPillar(ganzhi.day, dayGan, { isDayPillar: true, estimated: false }),
    hour: timeKnown ? buildPillar(ganzhi.hour, dayGan, { isDayPillar: false, estimated: false }) : null,
  };
  const visible = [pillars.year, pillars.month, pillars.day, ...(pillars.hour ? [pillars.hour] : [])];

  return {
    id: options.id,
    solarBirth: formatClock(clock),
    lunarBirth: solarToKoreanLunar(clock),
    timeKnown,
    pillars,
    dayMaster: {
      gan: dayGan,
      ganKo: pillars.day.ganKo,
      element: pillars.day.ganElement,
      polarity: pillars.day.ganPolarity,
    },
    elementCounts: countElements(visible),
    elementCountTotal: visible.length * 2,
    luck: computeLuck({
      birth: clock,
      timeKnown,
      gender: input.gender,
      yearGan: pillars.year.gan,
      monthGanzhi: ganzhi.month,
      dayGan,
    }),
    annual: annualFlows(dayGan, today),
    monthly: monthlyFlows(dayGan, today),
    specialDates: specialDates(dayGan, today),
  };
}
