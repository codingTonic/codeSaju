// 책 행동 칸 이름표(P14·P21): 날짜 먼저, 이미 시작된 구간은 "지금부터 끝 날짜까지".
import { computeReading, monthDay, windowFacts } from "@paseo/content";
import { describe, expect, it } from "vitest";
import { fieldActions } from "../src/jobs/book-view.ts";

const birth = {
  calendar: "solar" as const,
  year: 1995,
  month: 3,
  day: 15,
  isLeapMonth: false,
  hour: 10,
  minute: 30,
  gender: "female" as const,
};

describe("window action labels", () => {
  it("labels a started window from today and later windows from their start date", () => {
    const reading = computeReading(birth, "2026-11-29");
    const [first, second] = windowFacts(reading);
    if (!first || !second) throw new Error("windows");
    const actions = fieldActions(
      {
        windows: [
          { term: first.name, doOne: "하나", stopCondition: "멈춤" },
          { term: second.name, doOne: "둘", stopCondition: "멈춤" },
        ],
      },
      reading,
    );
    expect(actions[0]?.label).toBe(`지금부터 ${monthDay(first.endDate)}까지 (${first.name}) 해 볼 일`);
    expect(actions[2]?.label).toBe(`${monthDay(second.startDate)}부터 (${second.name}) 해 볼 일`);
  });

  it("keeps the start date when the window starts today", () => {
    const probe = computeReading(birth, "2026-11-29");
    const start = windowFacts(probe)[1]?.startDate;
    if (!start) throw new Error("start");
    const reading = computeReading(birth, start);
    const [first] = windowFacts(reading);
    if (!first) throw new Error("window");
    const [action] = fieldActions(
      { windows: [{ term: first.name, doOne: "하나", stopCondition: "멈춤" }] },
      reading,
    );
    expect(action?.label).toBe(`${monthDay(first.startDate)}부터 (${first.name}) 해 볼 일`);
  });
});
