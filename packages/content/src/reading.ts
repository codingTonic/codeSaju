// 입력 하나를 끝까지 계산한 결과(만세력·해석·운세·배역). 카드·숏폼·책 계획의 공통 재료.
import {
  type BirthInput,
  buildCastRow,
  buildLuck,
  buildStory,
  computeChart,
  toKoreanStandardTime,
} from "@paseo/saju-core";

/** 한국 날짜 "YYYY-MM-DD" */
export function koreanToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(now);
}

export function computeReading(birth: BirthInput, referenceDate: string, id = "reading") {
  const { input, correction } = toKoreanStandardTime(birth);
  const chart = computeChart(input, { id, referenceDate });
  const story = buildStory(chart, { gender: input.gender, referenceDate });
  const luck = buildLuck(chart, story);
  const castRow = buildCastRow(chart, story, luck);
  return { chart, story, luck, cast: castRow.cast, windows: castRow.windows, correction };
}

export type FullReading = ReturnType<typeof computeReading>;
