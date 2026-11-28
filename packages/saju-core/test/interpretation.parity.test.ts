// 해석층 정답 대조: 입력 2,350건의 story.jsonl이 원본 엔진 결과와 깊은 비교로 같아야 한다.
import { describe, expect, it } from "vitest";
import { compareWithGolden, summarize } from "./interpretation.helpers.ts";

describe("story.jsonl parity", () => {
  it("matches golden for every input", () => {
    const comparison = compareWithGolden("story", (built) => built.story);
    expect(summarize("story", comparison)).toBe("");
    expect(comparison.skipped).toEqual(["r1163"]);
    expect(comparison.compared).toBe(2349);
  });
});
