// 배역 정답 대조: cast.jsonl의 배역과 세 문.
import { describe, expect, it } from "vitest";
import { compareWithGolden, summarize } from "./interpretation.helpers.ts";

describe("cast.jsonl parity", () => {
  it("matches golden for every input", () => {
    const comparison = compareWithGolden("cast", (built) => built.cast);
    expect(summarize("cast", comparison)).toBe("");
    expect(comparison.skipped).toEqual(["r1163"]);
    expect(comparison.compared).toBe(2349);
  });
});
