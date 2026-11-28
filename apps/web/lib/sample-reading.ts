// 디자인 시안에 쓰는 예시 인물의 실제 계산 결과. 가상의 인물이며 개인정보가 아니다.
import { computeReading, type FullReading, koreanToday } from "@paseo/content";
import { type BirthInput, elementWord } from "@paseo/saju-core";

export const SAMPLE_NAME = "하루";

const SAMPLE_INPUT: BirthInput = {
  calendar: "solar",
  year: 1995,
  month: 3,
  day: 15,
  isLeapMonth: false,
  hour: 10,
  minute: 30,
  gender: "female",
};

export function sampleFullReading(referenceDate = koreanToday()): FullReading & { name: string } {
  return { name: SAMPLE_NAME, ...computeReading(SAMPLE_INPUT, referenceDate, "sample") };
}

/** 디자인 토큰 시안(/design)에 쓰는 요약. */
export function sampleReading(referenceDate = koreanToday()) {
  const { chart, story, cast } = sampleFullReading(referenceDate);
  return {
    name: SAMPLE_NAME,
    dayMaster: `${story.dayMaster.stemKo}${story.dayMaster.element}`,
    character: cast?.character ?? story.dayMaster.label,
    season: story.season.label,
    elementCounts: chart.elementCounts,
    // 모든 층의 '좋은 기운'은 cast.meeting 규칙(렌즈 합의 먼저, 없으면 억부 용신). @paseo/content goodElement와 같다.
    usefulWord: elementWord(cast?.meeting ?? story.force.useful.element),
    usefulElement: cast?.meeting ?? story.force.useful.element,
    evidenceGlyph: `태어난 달 ${chart.pillars.month.ganzhiKo}`,
    side: story.force.side,
  };
}

export type SampleReading = ReturnType<typeof sampleReading>;
