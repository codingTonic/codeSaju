import { buildStoryboard, CONCERN_KINDS, computeReading } from "@paseo/content";
import { readGolden, readInputs } from "@paseo/golden";
import { describe, expect, it } from "vitest";
import { buildVideoProps, totalFrames, VIDEO_FPS } from "../src/props.ts";

const rejected = new Set(
  readGolden<{ id: string; error?: string }>("story")
    .filter((r) => r.error)
    .map((r) => r.id),
);
const inputs = readInputs().filter((i) => !rejected.has(i.id));

describe("buildVideoProps", () => {
  it("builds serialisable props of at most 60 seconds for every golden input", () => {
    for (const [index, input] of inputs.entries()) {
      const reading = computeReading(input, "2026-11-28", input.id);
      const kind = index % 6 === 0 ? null : (CONCERN_KINDS[index % CONCERN_KINDS.length] ?? null);
      const storyboard = buildStoryboard(reading, kind ? { kind, hasText: false } : null);
      if (!storyboard) continue;
      const script = { scenes: storyboard.scenes.map((s) => ({ id: s.id, lines: [`${s.name} 자막`] })) };
      const props = buildVideoProps(reading, kind, storyboard, script);
      expect(JSON.parse(JSON.stringify(props))).toEqual(props);
      expect(totalFrames(props) / VIDEO_FPS).toBeLessThanOrEqual(60);
      expect(props.scenes.map((s) => s.id)).toEqual(storyboard.scenes.map((s) => s.id));
      expect(props.doors.length).toBeLessThanOrEqual(3);
      // 문은 장면 계획과 같은 구간: 날짜(시작일)·할 일 낱말·절기 이름을 함께 싣는다
      expect(props.doors).toEqual(storyboard.doors);
      for (const door of props.doors) {
        expect(door.startDate).toMatch(/^\d{4}-\d{2}-\d{2}$/u);
        expect(door.action.length).toBeGreaterThan(0);
      }
      expect(props.doors.length > 0).toBe(storyboard.scenes.some((s) => s.id === "months"));
      // 지금의 대운 그림 글과 기운의 생활 뜻은 장면 계획 그대로
      expect(props.decade).toEqual(storyboard.decade);
      expect(props.meanings).toEqual(storyboard.meanings);
      // P20: 첫 장면 큰 글·고민 칩·고민 배지·다섯 기운 줄도 장면 계획 그대로
      expect(props.plateName).toBe(storyboard.plateName);
      expect(props.concernLabel).toBe(storyboard.concernLabel);
      expect(props.concernBadge).toEqual(storyboard.concernBadge);
      expect(props.nature).toEqual(storyboard.nature);
      // 태어난 해는 영상 입력 어디에도 없다(도움 카드에서 뺐다 — P20). 연애 고민이면 띠도 없다.
      expect(props.helpCard).not.toHaveProperty("years");
      for (const year of reading.cast?.helper?.years ?? []) {
        expect(JSON.stringify(props.helpCard), input.id).not.toContain(String(year));
      }
      if (kind === "love") expect(props.helpCard?.zodiac, input.id).toEqual([]);
      expect(props.scenes.length).toBeLessThanOrEqual(8);
    }
  });

  it("rejects a script that misses a planned scene", () => {
    const reading = computeReading(inputs[0] as (typeof inputs)[number], "2026-11-28", "x");
    const storyboard = buildStoryboard(reading, null);
    if (!storyboard) throw new Error("expected storyboard");
    const script = { scenes: storyboard.scenes.slice(1).map((s) => ({ id: s.id, lines: ["줄"] })) };
    expect(() => buildVideoProps(reading, null, storyboard, script)).toThrow("자막이 없는 장면");
  });
});
