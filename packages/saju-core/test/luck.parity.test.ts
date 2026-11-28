// 운 정답 대조: 지금·다음·새 대운, 연간 전망, 월운 12칸, 무료 요약 선택(luck.jsonl).
import { describe, expect, it } from "vitest";
import { compareWithGolden, summarize } from "./interpretation.helpers.ts";

describe("luck.jsonl parity", () => {
  it("matches golden for every input", () => {
    const comparison = compareWithGolden("luck", (built) => built.luck);
    expect(summarize("luck", comparison)).toBe("");
    expect(comparison.skipped).toEqual(["r1163"]);
    expect(comparison.compared).toBe(2349);
  });
});
