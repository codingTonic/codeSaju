// 한국 음력 ↔ 양력 (01-calendar.md 2절). 한국천문연구원 기준 표(korean-lunar-calendar)만 쓴다.
// 중국 음력(lunar-javascript)을 대신 쓰지 않는다.
import KoreanLunarCalendar from "korean-lunar-calendar";
import type { CivilDate } from "./dates.ts";

export interface KoreanLunarDate {
  year: number;
  month: number;
  day: number;
  isLeapMonth: boolean;
}

/** 한국 음력표에 정확히 그 (년, 월, 일, 윤달)이 있으면 양력 날짜, 없으면 null */
export function koreanLunarToSolar(lunar: KoreanLunarDate): CivilDate | null {
  const calendar = new KoreanLunarCalendar();
  const valid = calendar.setLunarDate(lunar.year, lunar.month, lunar.day, lunar.isLeapMonth);
  // 라이브러리가 없는 윤달·30일을 다른 날짜로 바꿔 받아들이지 못하게, 돌려준 값이 입력과 같은지도 본다.
  const actual = calendar.getLunarCalendar();
  const same =
    actual.year === lunar.year &&
    actual.month === lunar.month &&
    actual.day === lunar.day &&
    Boolean(actual.intercalation) === lunar.isLeapMonth;
  if (!valid || !same) return null;
  const { year, month, day } = calendar.getSolarCalendar();
  return { year, month, day };
}

export function solarToKoreanLunar(solar: CivilDate): KoreanLunarDate {
  const calendar = new KoreanLunarCalendar();
  if (!calendar.setSolarDate(solar.year, solar.month, solar.day)) {
    throw new RangeError("한국 음력 변환이 지원되지 않는 날짜입니다.");
  }
  const { year, month, day, intercalation } = calendar.getLunarCalendar();
  return { year, month, day, isLeapMonth: Boolean(intercalation) };
}
