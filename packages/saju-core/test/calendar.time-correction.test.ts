// 출생 시각 보정(결정 P5): 서머타임·옛 표준시 시기의 벽시계를 한국 표준시(UTC+9 고정)로.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { GOLDEN_DIR, isGoldenError, readGolden } from "@paseo/golden";
import { describe, expect, test } from "vitest";
import { parseClock } from "../src/calendar/dates.ts";
import { pillarGanzhi } from "../src/calendar/pillars.ts";
import { formatUtcOffset, SEOUL_OFFSET_PERIODS } from "../src/calendar/seoul-offsets.ts";
import { type BirthInput, BirthInputError, type Chart, toKoreanStandardTime } from "../src/index.ts";

function solar(date: string, time: string | null): BirthInput {
  const [year, month, day] = date.split("-").map(Number) as [number, number, number];
  const [hour, minute] = time === null ? [null, null] : (time.split(":").map(Number) as [number, number]);
  return { calendar: "solar", year, month, day, isLeapMonth: false, hour, minute, gender: "female" };
}

/** 보정 결과를 "YYYY-MM-DD HH:MM 분 이유 날짜이동 상태"로 줄여 본다 */
function corrected(date: string, time: string): string {
  const { input, correction } = toKoreanStandardTime(solar(date, time));
  const two = (value: number | null) => String(value).padStart(2, "0");
  const clock = `${input.year}-${two(input.month)}-${two(input.day)} ${two(input.hour)}:${two(input.minute)}`;
  const { offsetMinutes, reason, dayShift, wallClock } = correction;
  expect(correction.applied).toBe(offsetMinutes !== 0);
  return [clock, offsetMinutes, String(reason), dayShift, wallClock].join(" ");
}

describe("시기별 보정", () => {
  test.each([
    // 지금과 같은 UTC+9: 보정 없음
    ["2000-01-01", "00:00", "2000-01-01 00:00 0 null 0 normal"],
    ["1930-06-15", "12:00", "1930-06-15 12:00 0 null 0 normal"], // 1912~1945
    ["1946-07-01", "12:00", "1946-07-01 12:00 0 null 0 normal"],
    ["1953-07-01", "12:00", "1953-07-01 12:00 0 null 0 normal"], // 서머타임이 없던 1952~53
    ["1975-07-01", "12:00", "1975-07-01 12:00 0 null 0 normal"],
    ["1988-12-01", "12:00", "1988-12-01 12:00 0 null 0 normal"],
    // 1908-04-01 이전 지방평균시(+8:27:52): +32분(초 버림)
    ["1900-01-01", "00:00", "1900-01-01 00:32 32 lmt 0 normal"],
    ["1905-03-03", "23:40", "1905-03-04 00:12 32 lmt 1 normal"],
    // 동경 127.5° 표준시(+8:30): +30분
    ["1910-06-01", "12:00", "1910-06-01 12:30 30 meridian-127.5 0 normal"],
    ["1958-01-10", "23:45", "1958-01-11 00:15 30 meridian-127.5 1 normal"],
    ["1959-12-31", "23:50", "1960-01-01 00:20 30 meridian-127.5 1 normal"], // 해 넘어감
    ["1961-08-09", "23:59", "1961-08-10 00:29 30 meridian-127.5 1 normal"],
    // 서머타임(+10:00): −60분
    ["1948-07-01", "00:30", "1948-06-30 23:30 -60 dst -1 normal"], // 달 넘어감
    ["1950-08-15", "12:00", "1950-08-15 11:00 -60 dst 0 normal"],
    ["1987-07-01", "09:10", "1987-07-01 08:10 -60 dst 0 normal"],
    ["1988-09-17", "00:00", "1988-09-16 23:00 -60 dst -1 normal"],
    // 표준시 +8:30 위의 서머타임(+9:30): −30분
    ["1955-05-05", "01:00", "1955-05-05 00:30 -30 dst 0 normal"],
    ["1958-07-01", "00:10", "1958-06-30 23:40 -30 dst -1 normal"],
    ["1960-09-17", "22:59", "1960-09-17 22:29 -30 dst 0 normal"],
  ])("%s %s → %s", (date, time, expected) => {
    expect(corrected(date, time)).toBe(expected);
  });
});

describe("시계를 돌린 순간", () => {
  test.each([
    // 1987-05-10 02:00 → 03:00: 02시대는 없던 시각. 시계를 돌리기 전(UTC+9)으로 읽어 그대로 둔다
    ["1987-05-10", "01:59", "1987-05-10 01:59 0 null 0 normal"],
    ["1987-05-10", "02:00", "1987-05-10 02:00 0 null 0 nonexistent"],
    ["1987-05-10", "02:59", "1987-05-10 02:59 0 null 0 nonexistent"],
    ["1987-05-10", "03:00", "1987-05-10 02:00 -60 dst 0 normal"],
    // 1987-10-11 03:00 → 02:00: 02시대는 두 번 있었다. 먼저 온 쪽(서머타임)으로 읽는다
    ["1987-10-11", "01:59", "1987-10-11 00:59 -60 dst 0 normal"],
    ["1987-10-11", "02:00", "1987-10-11 01:00 -60 dst 0 ambiguous"],
    ["1987-10-11", "02:59", "1987-10-11 01:59 -60 dst 0 ambiguous"],
    ["1987-10-11", "03:00", "1987-10-11 03:00 0 null 0 normal"],
    // 1948-06-01 00:00 → 01:00, 1948-09-13 00:00 → 09-12 23:00
    ["1948-05-31", "23:59", "1948-05-31 23:59 0 null 0 normal"],
    ["1948-06-01", "00:30", "1948-06-01 00:30 0 null 0 nonexistent"],
    ["1948-06-01", "01:00", "1948-06-01 00:00 -60 dst 0 normal"],
    ["1948-09-12", "22:59", "1948-09-12 21:59 -60 dst 0 normal"],
    ["1948-09-12", "23:30", "1948-09-12 22:30 -60 dst 0 ambiguous"],
    ["1948-09-13", "00:00", "1948-09-13 00:00 0 null 0 normal"],
    // 1955-05-05 00:00 → 01:00 (+8:30 → +9:30): 없던 시각은 +8:30으로 읽는다
    ["1955-05-05", "00:30", "1955-05-05 01:00 30 meridian-127.5 0 nonexistent"],
    ["1955-09-08", "23:30", "1955-09-08 23:00 -30 dst 0 ambiguous"],
    ["1955-09-09", "00:00", "1955-09-09 00:30 30 meridian-127.5 0 normal"],
    // 표준시가 바뀐 날
    ["1908-04-01", "00:01", "1908-04-01 00:33 32 lmt 0 nonexistent"], // 00:00:00~00:02:07은 없던 시각
    ["1908-04-01", "00:03", "1908-04-01 00:33 30 meridian-127.5 0 normal"],
    ["1912-01-01", "00:10", "1912-01-01 00:40 30 meridian-127.5 0 nonexistent"], // 00:00 → 00:30
    ["1912-01-01", "00:30", "1912-01-01 00:30 0 null 0 normal"],
    ["1954-03-20", "23:29", "1954-03-20 23:29 0 null 0 normal"],
    ["1954-03-20", "23:45", "1954-03-20 23:45 0 null 0 ambiguous"], // 03-21 00:00 → 03-20 23:30
    ["1954-03-21", "00:00", "1954-03-21 00:30 30 meridian-127.5 0 normal"],
    ["1961-08-10", "00:10", "1961-08-10 00:40 30 meridian-127.5 0 nonexistent"], // 00:00 → 00:30
    ["1961-08-10", "00:30", "1961-08-10 00:30 0 null 0 normal"],
  ])("%s %s → %s", (date, time, expected) => {
    expect(corrected(date, time)).toBe(expected);
  });
});

describe("입력 종류", () => {
  test("보정이 없으면 받은 입력을 그대로 돌려준다", () => {
    const input = solar("1995-03-01", "08:00");
    const result = toKoreanStandardTime(input);
    expect(result.input).toBe(input);
    expect(result.correction).toEqual({
      applied: false,
      offsetMinutes: 0,
      reason: null,
      dayShift: 0,
      utcOffset: "+09:00",
      wallClock: "normal",
    });
  });

  test("그때 시계의 UTC 차를 알려 준다", () => {
    const offset = (date: string) => toKoreanStandardTime(solar(date, "12:00")).correction.utcOffset;
    expect(offset("1905-01-01")).toBe("+08:27:52");
    expect(offset("1910-01-01")).toBe("+08:30");
    expect(offset("1958-07-01")).toBe("+09:30");
    expect(offset("1988-07-01")).toBe("+10:00");
  });

  test("시간 모름은 서머타임 시기여도 보정하지 않는다", () => {
    const input = solar("1988-07-14", null);
    const result = toKoreanStandardTime(input);
    expect(result.input).toBe(input);
    expect(result.correction).toEqual({
      applied: false,
      offsetMinutes: 0,
      reason: null,
      dayShift: 0,
      utcOffset: null,
      wallClock: "normal",
    });
  });

  test("음력 입력은 양력으로 바꾼 뒤 보정하고, 보정했으면 양력 입력을 돌려준다", () => {
    // 한국 음력 1988-06-01 = 양력 1988-07-14 (서머타임)
    const lunar: BirthInput = { ...solar("1988-06-01", "00:30"), calendar: "lunar", gender: "male" };
    const result = toKoreanStandardTime(lunar);
    expect(result.input).toEqual({ ...solar("1988-07-13", "23:30"), gender: "male" });
    expect(result.correction).toMatchObject({
      applied: true,
      offsetMinutes: -60,
      reason: "dst",
      dayShift: -1,
    });
  });

  test("음력 입력이라도 보정이 없으면 음력 그대로 돌려준다", () => {
    const lunar: BirthInput = { ...solar("2001-02-30", "10:00"), calendar: "lunar" };
    expect(toKoreanStandardTime(lunar).input).toBe(lunar);
  });

  test("잘못된 입력은 computeChart와 같은 오류", () => {
    const badLunar: BirthInput = { ...solar("2012-04-01", "10:00"), calendar: "lunar", isLeapMonth: true };
    expect(() => toKoreanStandardTime(badLunar)).toThrow(BirthInputError);
    expect(() => toKoreanStandardTime(badLunar)).toThrow(
      "Value error, 음력 날짜를 변환할 수 없습니다. 날짜와 윤달 여부를 확인해주세요.",
    );
    expect(() => toKoreanStandardTime(solar("1899-12-31", "10:00"))).toThrow(BirthInputError);
    expect(() => toKoreanStandardTime({ ...solar("1988-07-14", "10:00"), minute: null })).toThrow(
      BirthInputError,
    );
  });
});

describe("시간대 표", () => {
  test("Node의 Asia/Seoul 역사(ICU)와 1899~1990년 내내 같다", () => {
    const format = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Seoul",
      timeZoneName: "longOffset",
      year: "numeric",
    });
    const icuOffset = (utcSeconds: number) =>
      format.formatToParts(new Date(utcSeconds * 1000)).find((part) => part.type === "timeZoneName")?.value;
    const tableOffset = (utcSeconds: number) => {
      const period = SEOUL_OFFSET_PERIODS.findLast((candidate) => candidate.startsAtUtc <= utcSeconds);
      return `GMT${formatUtcOffset(period?.offsetSeconds ?? Number.NaN)}`;
    };

    const instants: number[] = [];
    const end = Date.UTC(1990, 0, 1) / 1000;
    for (let at = Date.UTC(1899, 0, 1) / 1000; at < end; at += 3 * 3600) instants.push(at);
    for (const { startsAtUtc } of SEOUL_OFFSET_PERIODS.slice(1)) instants.push(startsAtUtc - 1, startsAtUtc);

    const mismatches = instants
      .filter((at) => icuOffset(at) !== tableOffset(at))
      .map((at) => `${new Date(at * 1000).toISOString()} ${icuOffset(at)} ≠ ${tableOffset(at)}`);
    expect(mismatches.slice(0, 5)).toEqual([]);
    expect(SEOUL_OFFSET_PERIODS).toHaveLength(29);
  });
});

describe("정답 데이터와 대조", () => {
  test("보정으로 기둥이 바뀌는 건수가 calendar-diff.json의 timezoneSensitivity와 같다", () => {
    const pillarKeys = ["year", "month", "day", "hour"] as const;
    type Group = {
      cases: number;
      anyPillarChanged: number;
      changed: Record<(typeof pillarKeys)[number], number>;
      examples: string[];
    };
    const groups: Record<string, Group> = {};

    for (const row of readGolden<Chart | { id: string; error: string }>("calendar")) {
      if (isGoldenError(row) || !row.timeKnown) continue;
      const clock = parseClock(row.solarBirth);
      const { input, correction } = toKoreanStandardTime({
        calendar: "solar",
        year: clock.year,
        month: clock.month,
        day: clock.day,
        isLeapMonth: false,
        hour: clock.hour,
        minute: clock.minute,
        gender: "female",
      });
      if (!correction.applied || correction.utcOffset === null) continue;

      const before = pillarGanzhi(clock);
      const after = pillarGanzhi({ ...clock, ...input, hour: input.hour ?? 0, minute: input.minute ?? 0 });
      const changed = pillarKeys.filter((key) => before[key] !== after[key]);
      groups[correction.utcOffset] ??= {
        cases: 0,
        anyPillarChanged: 0,
        changed: { year: 0, month: 0, day: 0, hour: 0 },
        examples: [],
      };
      const group = groups[correction.utcOffset] as Group;
      group.cases += 1;
      for (const key of changed) group.changed[key] += 1;
      if (changed.length > 0) {
        group.anyPillarChanged += 1;
        if (group.examples.length < 5) group.examples.push(row.id);
      }
    }

    const diff = JSON.parse(readFileSync(resolve(GOLDEN_DIR, "calendar-diff.json"), "utf8")) as {
      timezoneSensitivity: Record<string, Group>;
    };
    expect(groups).toEqual(diff.timezoneSensitivity);
    const total = Object.values(groups).reduce((sum, group) => sum + group.cases, 0);
    const moved = Object.values(groups).reduce((sum, group) => sum + group.anyPillarChanged, 0);
    expect([total, moved]).toEqual([373, 110]);
  });
});
