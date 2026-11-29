import { describe, expect, it } from "vitest";
import { MESSAGES, type ReadingRequestBody, validateReading } from "../src/input.ts";

const TODAY = "2026-11-29";
const base: ReadingRequestBody = {
  name: "하루",
  birthDate: "1995-03-15",
  birthTime: "10:30",
  birthTimeUnknown: false,
  gender: "female",
  calendar: "solar",
  isLeapMonth: false,
  concernKind: null,
  concernText: null,
  consent: true,
  adult: true,
};
const check = (
  patch: Partial<Record<keyof ReadingRequestBody, unknown>> & Record<string, unknown>,
  requireConsent = true,
) => validateReading({ ...base, ...patch }, { today: TODAY, requireConsent });
const message = (r: ReturnType<typeof check>) => (r.ok ? "ok" : r.message);

describe("validateReading", () => {
  it("accepts a valid request", () => {
    const r = check({});
    expect(r.ok && r.value.birth).toEqual({
      calendar: "solar",
      year: 1995,
      month: 3,
      day: 15,
      isLeapMonth: false,
      hour: 10,
      minute: 30,
      gender: "female",
    });
  });
  it.each([
    [{ extra: 1 }, MESSAGES.check],
    [{ name: "" }, MESSAGES.name],
    [{ name: "가".repeat(21) }, MESSAGES.name],
    [{ birthDate: "" }, MESSAGES.dateMissing],
    [{ birthDate: "1995/03/15" }, MESSAGES.dateFormat],
    [{ birthDate: "1995-13-01" }, MESSAGES.dateInvalid],
    [{ birthTime: "", birthTimeUnknown: true }, MESSAGES.timeFormat],
    [{ birthTime: null }, MESSAGES.timeMissing],
    [{ gender: "x" }, MESSAGES.gender],
    [{ calendar: "x" }, MESSAGES.calendar],
    [{ isLeapMonth: true }, MESSAGES.leapSolar],
    [{ birthDate: "1995-02-30" }, MESSAGES.dateInvalid],
    [{ calendar: "lunar", birthDate: "2012-04-01", isLeapMonth: true }, MESSAGES.lunar],
    [{ concernKind: "money", concernText: "짧아요" }, MESSAGES.concernShort],
    [{ concernKind: "money", concernText: "가".repeat(601) }, MESSAGES.concernLong],
    [{ concernKind: "travel" }, MESSAGES.concernKind],
    [{ consent: false }, MESSAGES.consent],
    [{ adult: false }, MESSAGES.adult],
    [{ birthDate: "2010-01-01" }, MESSAGES.adult],
    [{ birthDate: "2027-01-01" }, MESSAGES.dateRange],
    [{ birthDate: "1899-12-31" }, MESSAGES.dateRange],
  ] as const)("%o → %s", (patch, expected) => {
    expect(message(check(patch as Record<string, unknown>))).toBe(expected);
  });
  it("skips consent and adult checks for browser card calculation", () => {
    expect(message(check({ consent: false, adult: false, birthDate: "2015-05-05" }, false))).toBe("ok");
  });
  it("keeps concern text only with a kind, trimmed", () => {
    const r = check({ concernKind: "money", concernText: "  매달 남는 돈이 거의 없어요  " });
    expect(r.ok && r.value.concern).toEqual({ kind: "money", text: "매달 남는 돈이 거의 없어요" });
    const kindOnly = check({ concernKind: "love", concernText: "   " });
    expect(kindOnly.ok && kindOnly.value.concern).toEqual({ kind: "love", text: null });
    const noKind = check({ concernText: "글만 있어요 열 글자 넘게" });
    expect(noKind.ok && noKind.value.concern).toBeNull();
  });
  it("accepts unknown time and lunar leap month", () => {
    // 2023년생은 만 18세 미만이라 성인 확인은 끄고 음력 윤달 변환만 본다(2023 윤2월 1일 → 양력 2023-03-22)
    const r = check(
      {
        birthTime: null,
        birthTimeUnknown: true,
        calendar: "lunar",
        birthDate: "2023-02-01",
        isLeapMonth: true,
      },
      false,
    );
    expect(r.ok && r.value.birth.hour).toBeNull();
  });
});
