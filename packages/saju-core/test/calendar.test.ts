// 정답 데이터가 다루지 않는 가장자리: 입력 검증, 한국 음력 윤달, 자시, 시간 모름, 기준일.
import { describe, expect, test } from "vitest";
import { type BirthInput, BirthInputError, computeChart } from "../src/index.ts";

const OPTIONS = { id: "t", referenceDate: "2026-11-28" };
const LUNAR_ERROR = "Value error, 음력 날짜를 변환할 수 없습니다. 날짜와 윤달 여부를 확인해주세요.";
const RANGE_ERROR = "Value error, 생년월일은 1900-01-01부터 오늘 사이여야 합니다.";

function birth(overrides: Partial<BirthInput> = {}): BirthInput {
  return {
    calendar: "solar",
    year: 1988,
    month: 7,
    day: 14,
    isLeapMonth: false,
    hour: 12,
    minute: 0,
    gender: "female",
    ...overrides,
  };
}

function rejection(input: BirthInput, options = OPTIONS): string {
  try {
    computeChart(input, options);
  } catch (error) {
    if (error instanceof BirthInputError) return error.message;
    throw error;
  }
  throw new Error("입력이 거절되지 않았습니다.");
}

describe("입력 검증", () => {
  test("입력 연도는 1900년부터 올해까지", () => {
    expect(rejection(birth({ year: 1899, month: 12, day: 31 }))).toBe(RANGE_ERROR);
    expect(rejection(birth({ year: 2027, month: 1, day: 1 }))).toBe(RANGE_ERROR);
  });

  test("기준일 다음 날은 거절하고 기준일 당일은 받는다", () => {
    expect(rejection(birth({ year: 2026, month: 11, day: 29 }))).toBe(RANGE_ERROR);
    expect(computeChart(birth({ year: 2026, month: 11, day: 28 }), OPTIONS).solarBirth).toBe(
      "2026-11-28 12:00:00",
    );
  });

  test("음력 1899-12-01은 양력 1900-01-01이지만 입력 연도 때문에 거절한다", () => {
    expect(rejection(birth({ calendar: "lunar", year: 1899, month: 12, day: 1 }))).toBe(RANGE_ERROR);
  });

  test("시각이 반쪽이거나 범위를 벗어나면 거절한다", () => {
    const message = "Value error, 태어난 시간을 입력하거나 시간 모름을 선택해주세요.";
    expect(rejection(birth({ hour: 10, minute: null }))).toBe(message);
    expect(rejection(birth({ hour: 24, minute: 0 }))).toBe(message);
    expect(rejection(birth({ hour: 10, minute: 60 }))).toBe(message);
  });

  test("양력에 윤달 표시, 없는 양력 날짜", () => {
    expect(rejection(birth({ isLeapMonth: true }))).toBe(
      "Value error, 윤달은 음력을 선택했을 때만 사용할 수 있습니다.",
    );
    expect(rejection(birth({ year: 1999, month: 2, day: 29 }))).toBe(
      "Value error, 올바른 생년월일을 입력해주세요.",
    );
    expect(rejection(birth({ month: 13 }))).toBe("Value error, 올바른 생년월일을 입력해주세요.");
  });

  test("기준일 형식이 틀리면 입력 오류가 아닌 RangeError", () => {
    expect(() => computeChart(birth(), { id: "t", referenceDate: "2026/11/28" })).toThrow(RangeError);
  });
});

describe("한국 음력", () => {
  test("한국에만 있는 윤달: 2012 윤3월, 2017 윤5월", () => {
    const leap = (year: number, month: number) =>
      birth({ calendar: "lunar", year, month, day: 1, isLeapMonth: true });
    expect(computeChart(leap(2012, 3), OPTIONS).solarBirth).toBe("2012-04-21 12:00:00");
    expect(computeChart(leap(2017, 5), OPTIONS).solarBirth).toBe("2017-06-24 12:00:00");
    expect(computeChart(leap(2012, 3), OPTIONS).lunarBirth).toEqual({
      year: 2012,
      month: 3,
      day: 1,
      isLeapMonth: true,
    });
  });

  test("중국 음력에만 있는 윤달(2012 윤4월, 2017 윤6월)은 변환 오류", () => {
    const leap = (year: number, month: number) =>
      birth({ calendar: "lunar", year, month, day: 1, isLeapMonth: true });
    expect(rejection(leap(2012, 4))).toBe(LUNAR_ERROR);
    expect(rejection(leap(2017, 6))).toBe(LUNAR_ERROR);
  });

  test("29일 달의 30일은 변환 오류, 30일 달의 30일은 받는다", () => {
    expect(rejection(birth({ calendar: "lunar", year: 2000, month: 3, day: 30 }))).toBe(LUNAR_ERROR);
    expect(
      computeChart(birth({ calendar: "lunar", year: 2001, month: 2, day: 30 }), OPTIONS).solarBirth,
    ).toBe("2001-03-24 12:00:00");
  });
});

describe("자시와 시간 모름", () => {
  test("23시대는 일주는 당일, 시주 천간은 다음 날 기준(야자시)", () => {
    const at = (hour: number, minute: number) => computeChart(birth({ hour, minute }), OPTIONS).pillars;
    expect(at(22, 59).hour?.ganzhi).toBe("丁亥");
    for (const minute of [0, 30, 59]) {
      expect(at(23, minute).hour?.ganzhi).toBe("戊子");
      expect(at(23, minute).day.ganzhi).toBe("庚午");
    }
  });

  test("시간 모름이면 12:00으로 계산하고 시주를 뺀다", () => {
    const chart = computeChart(birth({ hour: null, minute: null }), OPTIONS);
    expect(chart.solarBirth).toBe("1988-07-14 12:00:00");
    expect(chart.timeKnown).toBe(false);
    expect(chart.pillars.hour).toBeNull();
    expect(chart.elementCountTotal).toBe(6);
    expect(Object.values(chart.elementCounts).reduce((sum, count) => sum + count, 0)).toBe(6);
    expect(chart.luck.start.estimated).toBe(true);
  });

  test("시간 모름이고 그 날 절입이 있으면 월주가 추정값이다", () => {
    // 2026년 입동은 11-07 18:52:05 KST
    const chart = computeChart(birth({ year: 2026, month: 11, day: 7, hour: null, minute: null }), OPTIONS);
    expect(chart.pillars.month.estimated).toBe(true);
    expect(chart.pillars.year.estimated).toBe(false);
    const known = computeChart(birth({ year: 2026, month: 11, day: 7, hour: 18, minute: 52 }), OPTIONS);
    expect(known.pillars.month.estimated).toBe(false);
    expect(known.pillars.month.ganzhi).toBe("戊戌");
    expect(
      computeChart(birth({ year: 2026, month: 11, day: 7, hour: 18, minute: 53 }), OPTIONS).pillars.month
        .ganzhi,
    ).toBe("己亥");
  });
});

describe("기준일", () => {
  test("2026-11-28 기준 세운과 월운의 처음·끝", () => {
    const chart = computeChart(birth(), OPTIONS);
    expect(chart.annual.map(({ year, ganzhi }) => [year, ganzhi])).toEqual([
      [2026, "丙午"],
      [2027, "丁未"],
    ]);
    expect(chart.monthly).toHaveLength(12);
    expect(chart.monthly[0]).toMatchObject({
      ganzhi: "己亥",
      start: { name: "입동", datetime: "2026-11-07 18:52:05" },
      end: { name: "대설", datetime: "2026-12-07 11:52:32" },
    });
    expect(chart.monthly[11]).toMatchObject({
      ganzhi: "庚戌",
      start: { name: "한로", datetime: "2027-10-08 21:17:06" },
      end: { name: "입동", datetime: "2027-11-08 00:38:35" },
    });
  });

  test("1월 1일~입춘 사이의 세운은 전년도부터", () => {
    const chart = computeChart(birth(), { id: "t", referenceDate: "2027-01-15" });
    expect(chart.annual.map(({ year, ganzhi }) => [year, ganzhi])).toEqual([
      [2026, "丙午"],
      [2027, "丁未"],
    ]);
    expect(chart.monthly[0]?.start.name).toBe("소한");
  });

  test("대운은 11개이고 앞 대운의 끝 다음 날이 다음 대운의 시작이다", () => {
    const { decades, start } = computeChart(birth(), OPTIONS).luck;
    expect(decades).toHaveLength(11);
    expect(decades[0]?.startDate).toBe(start.date);
    for (let index = 1; index < decades.length; index++) {
      const previousEnd = new Date(`${decades[index - 1]?.endDate}T00:00:00Z`).getTime();
      const nextStart = new Date(`${decades[index]?.startDate}T00:00:00Z`).getTime();
      expect(nextStart - previousEnd).toBe(86_400_000);
    }
  });
});
