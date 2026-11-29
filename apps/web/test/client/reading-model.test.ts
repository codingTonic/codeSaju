// 책 근거 칸(P21): 본문에서 뺀 고전 책 이름·별 이름과 풀이, 격 풀이, 10년 흐름의 시작 연도를 싣는다.
import { describe, expect, it } from "vitest";
import { buildBrowserReading } from "@/lib/client/reading-model";
import { BODY, TODAY } from "./fixtures";

describe("book evidence lines", () => {
  const result = buildBrowserReading(BODY, TODAY);
  if (!result.ok) throw new Error(result.message);
  const { evidence, reading } = result.value;
  const text = evidence.join("\n");

  it("names the five classics and which lens each one reads", () => {
    for (const name of ["연해자평", "적천수", "궁통보감", "자평진전", "삼명통회"])
      expect(text).toContain(name);
    expect(text).toContain(`타고난 틀(자평진전): ${reading.story.structure.name} — `);
  });

  it("lists every 10-year flow by start year and marks the current one", () => {
    for (const d of reading.story.decades) expect(text).toContain(`10년 흐름(대운) ${d.startYear}년부터`);
    expect(evidence.filter((line) => line.endsWith("지금 지나는 10년")).length).toBe(
      reading.story.decades.filter((d) => d.when === "now").length,
    );
  });

  it("explains each star in one line instead of listing bare names", () => {
    const stars = [...new Set(reading.story.encyclopedia.stars.map((s) => s.name))];
    const line = evidence.find((l) => l.startsWith("별(삼명통회"));
    if (stars.length === 0) expect(line).toBeUndefined();
    for (const name of stars) expect(line).toMatch(new RegExp(`${name}\\([^)]+\\)`, "u"));
  });

  it("keeps the surface element counts the cards use", () => {
    expect(text).toMatch(/겉으로 드러난 오행\(다섯 가지 기운\): 나무 \d · 불 \d · 흙 \d · 쇠 \d · 물 \d/u);
  });
});
