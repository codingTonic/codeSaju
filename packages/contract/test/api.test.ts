import { describe, expect, it } from "vitest";
import { readingInputView } from "../src/api.ts";
import { type ReadingRequestBody, validateReading } from "../src/input.ts";

const TODAY = "2026-11-29";

/** 화면 입력 → 검사 → 저장 모양 → 다시 화면 입력: 같은 입력이 나와야 다시 볼 때(P18) 카드가 같다. */
function roundTrip(body: ReadingRequestBody) {
  const first = validateReading(body, { today: TODAY, requireConsent: true });
  if (!first.ok) throw new Error(first.message);
  const view = readingInputView(first.value.name, first.value.birth, first.value.concern);
  const again = validateReading(
    { ...view, consent: true, adult: true },
    { today: TODAY, requireConsent: true },
  );
  return { first: first.value, view, again };
}

const base: ReadingRequestBody = {
  name: " 하루 ",
  birthDate: "1995-03-05",
  birthTime: "09:05:59",
  birthTimeUnknown: false,
  gender: "female",
  calendar: "solar",
  isLeapMonth: false,
  concernKind: "work",
  concernText: "  이직을 할지 말지 고민이 많아요 ",
  consent: true,
  adult: true,
};

describe("readingInputView", () => {
  it("gives back the owner's input without consent flags and validates to the same reading", () => {
    const { first, view, again } = roundTrip(base);
    expect(view).toEqual({
      name: "하루",
      birthDate: "1995-03-05",
      birthTime: "09:05",
      birthTimeUnknown: false,
      gender: "female",
      calendar: "solar",
      isLeapMonth: false,
      concernKind: "work",
      concernText: "이직을 할지 말지 고민이 많아요",
    });
    expect(again).toEqual({ ok: true, value: first });
  });

  it("keeps an unknown time, lunar leap months and a missing concern", () => {
    const { view, again, first } = roundTrip({
      ...base,
      birthDate: "1987-06-01",
      birthTime: null,
      birthTimeUnknown: true,
      calendar: "lunar",
      isLeapMonth: true,
      gender: "male",
      concernKind: null,
      concernText: null,
    });
    expect(view).toMatchObject({
      birthTime: null,
      birthTimeUnknown: true,
      calendar: "lunar",
      isLeapMonth: true,
      concernKind: null,
      concernText: null,
    });
    expect(again).toEqual({ ok: true, value: first });
  });
});
