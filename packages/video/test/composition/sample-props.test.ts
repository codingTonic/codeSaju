// 견본 자막이 자막 규칙(W01~W21, 자막 모드)을 지키는지 4단계 검사기로 확인한다.
import { buildStoryboard, computeReading } from "@paseo/content";
import { checkCaptionLines, checkText, videoCheckContext } from "@paseo/writer";
import { describe, expect, it } from "vitest";
import {
  allSampleProps,
  monthsScenePlan,
  SAMPLE_DEFINITIONS,
  SAMPLE_REFERENCE_DATE,
  sampleProps,
} from "../../src/composition/sample-props.ts";
import { totalFrames, VIDEO_FPS } from "../../src/props.ts";

describe("sample props", () => {
  const all = allSampleProps();

  it("covers varied characters, seasons, concerns, door counts and help cards", () => {
    const props = Object.values(all);
    expect(new Set(props.map((p) => p.character.stemKo)).size).toBeGreaterThanOrEqual(6);
    expect(new Set(props.map((p) => p.season))).toEqual(new Set(["봄", "여름", "가을", "겨울"]));
    expect(new Set(props.map((p) => p.concernKind))).toEqual(
      new Set([null, "love", "work", "money", "people", "other"]),
    );
    expect(new Set(props.map((p) => p.doors.length))).toEqual(new Set([1, 2, 3]));
    // 도움 카드는 늘 그리고, 그 기운을 가진 사람이 어떤 사람인지 한 줄이 들어간다
    for (const p of props) expect(p.helpCard?.person.length ?? 0).toBeGreaterThan(0);
    expect(sampleProps).toEqual(all[SAMPLE_DEFINITIONS[0]?.key ?? ""]);
    // 다음 대운이 더 편안한 견본과 아닌 견본이 모두 있다(지금의 대운 장면 두 번째 줄)
    expect(props.some((p) => p.decade.calmerNextYear !== null)).toBe(true);
    expect(props.some((p) => p.decade.calmerNextYear === null)).toBe(true);
    // 고민이 있으면 8장면, 없으면 7장면(세 문일 때)
    for (const p of props.filter((x) => x.doors.length === 3)) {
      expect(p.scenes.length).toBe(p.concernKind ? 8 : 7);
    }
  });

  it("keeps every video at most 60 seconds and serialisable", () => {
    for (const props of Object.values(all)) {
      expect(JSON.parse(JSON.stringify(props))).toEqual(props);
      expect(totalFrames(props) / VIDEO_FPS).toBeLessThanOrEqual(60);
    }
  });

  for (const definition of SAMPLE_DEFINITIONS) {
    it(`${definition.key}: captions pass the caption checker`, () => {
      const reading = computeReading(definition.birth, SAMPLE_REFERENCE_DATE, definition.key);
      const concern = definition.concern ? { kind: definition.concern, hasText: false } : null;
      const board = buildStoryboard(reading, concern);
      if (!board) throw new Error("storyboard");
      const props = all[definition.key];
      if (!props) throw new Error("props");
      const context = videoCheckContext(reading, concern, board);
      for (const scene of props.scenes) {
        const plan = board.scenes.find((s) => s.id === scene.id);
        if (!plan) throw new Error(scene.id);
        const caption =
          scene.id === "months"
            ? {
                ...plan.caption,
                maxChars: Math.min(44, Math.floor(monthsScenePlan(props.doors.length).seconds * 6.3)),
              }
            : plan.caption;
        expect(checkCaptionLines(scene.lines, { id: scene.id, caption }), scene.id).toEqual([]);
        for (const line of scene.lines) {
          // P15: 숫자 0자, '십 년' 없음, '대운'은 지금의 대운 장면에만
          expect(line, scene.id).not.toMatch(/\p{Nd}|십\s?년/u);
          if (scene.id !== "decade") expect(line, scene.id).not.toContain("대운");
          const hard = checkText(line, {
            ...context,
            decade: plan.caption.decade,
            place: scene.id,
            isTitle: scene.id === "hook",
          }).violations.filter((v) => v.severity === "hard");
          expect(hard, `${scene.id}: ${line}`).toEqual([]);
        }
      }
    });
  }
});
