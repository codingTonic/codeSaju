// 시간표·자막 시각·안전 영역·글자 맞춤 같은 배치 도우미(브라우저 없이).
import { describe, expect, it } from "vitest";
import {
  CAPTION_BOX,
  captionBoxHeight,
  fitFontSize,
  SAFE_AREA,
  splitTitle,
  TEXT_COLUMN,
  textEm,
} from "../../src/composition/layout.ts";
import { allSampleProps } from "../../src/composition/sample-props.ts";
import { DOOR, doorCenters } from "../../src/composition/scenes/journey.tsx";
import { HELP_CARD_TOP } from "../../src/composition/scenes/meeting.tsx";
import { RITUAL_CARD } from "../../src/composition/scenes/ritual.tsx";
import { captionFontSize, TITLE_COLUMN, TITLE_SIZE } from "../../src/composition/text.tsx";
import {
  activeWindows,
  captionCues,
  middleFrame,
  sceneTimeline,
  visibleFrom,
  visibleTo,
} from "../../src/composition/timeline.ts";
import { totalFrames, VIDEO_FPS, VIDEO_HEIGHT, VIDEO_WIDTH } from "../../src/props.ts";

const samples = Object.values(allSampleProps());

describe("scene timeline", () => {
  it("lays scenes and transitions end to end and ends exactly at totalFrames", () => {
    for (const props of samples) {
      const windows = sceneTimeline(props);
      expect(windows.map((w) => w.scene.id)).toEqual(props.scenes.map((s) => s.id));
      expect(windows[0]?.from).toBe(0);
      expect(windows.at(-1)?.to).toBe(totalFrames(props));
      const transition = Math.round(props.transitionSeconds * VIDEO_FPS);
      windows.forEach((w, i) => {
        expect(w.to - w.from).toBe(Math.round((props.scenes[i]?.seconds ?? 0) * VIDEO_FPS));
        const next = windows[i + 1];
        if (next) {
          expect(next.from - w.to).toBe(transition);
          expect(w.outro).toBe(transition);
          expect(next.intro).toBe(transition);
        }
      });
      const core = windows.reduce((sum, w) => sum + (w.to - w.from), 0);
      expect(core + transition * (windows.length - 1)).toBe(totalFrames(props));
    }
  });

  it("shows one scene per frame, two during a transition, and none missing", () => {
    for (const props of samples) {
      const windows = sceneTimeline(props);
      for (let frame = 0; frame < totalFrames(props); frame += 1) {
        const active = activeWindows(windows, frame);
        const inTransition = windows.some((w, i) => i > 0 && frame >= visibleFrom(w) && frame < w.from);
        expect(active.length, `frame ${frame}`).toBe(inTransition ? 2 : 1);
      }
      const last = windows.at(-1);
      if (!last) throw new Error("windows");
      expect(visibleTo(last)).toBe(totalFrames(props));
      for (const w of windows) {
        const mid = middleFrame(w);
        expect(mid).toBeGreaterThanOrEqual(w.from);
        expect(mid).toBeLessThan(w.to);
      }
    }
  });
});

describe("caption cues", () => {
  it("reveals lines in order within the first half of the scene and keeps them to the end", () => {
    for (const props of samples) {
      for (const scene of props.scenes) {
        const frames = Math.round(scene.seconds * VIDEO_FPS);
        const cues = captionCues(scene.lines, frames);
        expect(cues.map((c) => c.line)).toEqual(scene.lines);
        cues.forEach((cue, i) => {
          expect(cue.enter).toBeGreaterThan(0);
          expect(cue.enter + Math.round(0.25 * VIDEO_FPS)).toBeLessThanOrEqual(Math.floor(frames / 2));
          expect(cue.exit).toBeLessThan(frames);
          expect(cue.exit).toBeGreaterThan(cue.enter);
          if (i > 0) expect(cue.enter).toBeGreaterThan(cues[i - 1]?.enter ?? 0);
        });
      }
    }
  });
});

describe("safe areas and text fitting", () => {
  it("keeps clear of the top 10%, bottom 18% and right 12%", () => {
    expect(SAFE_AREA.top).toBeGreaterThanOrEqual(VIDEO_HEIGHT * 0.1);
    expect(SAFE_AREA.bottom).toBeLessThanOrEqual(VIDEO_HEIGHT * 0.82);
    expect(SAFE_AREA.right).toBeLessThanOrEqual(VIDEO_WIDTH * 0.88);
    expect(TEXT_COLUMN.left).toBeGreaterThanOrEqual(SAFE_AREA.left);
    expect(TEXT_COLUMN.right).toBeLessThanOrEqual(SAFE_AREA.right);
    expect(TITLE_COLUMN.left + TITLE_COLUMN.width).toBeLessThanOrEqual(SAFE_AREA.right);
    expect(TITLE_COLUMN.left + TITLE_COLUMN.width / 2).toBe(VIDEO_WIDTH / 2);
    expect(CAPTION_BOX.bottom).toBeLessThanOrEqual(SAFE_AREA.bottom);
    expect(HELP_CARD_TOP).toBeGreaterThan(SAFE_AREA.top);
    expect(RITUAL_CARD.top).toBeGreaterThan(SAFE_AREA.top);
    expect(RITUAL_CARD.bottom).toBeLessThanOrEqual(SAFE_AREA.bottom);
  });

  it("fits every sample caption line inside the caption plate, two lines staying below the art", () => {
    for (const props of samples) {
      for (const scene of props.scenes.filter((s) => s.id !== "hook")) {
        const size = captionFontSize(scene.lines);
        expect(size).toBeGreaterThanOrEqual(CAPTION_BOX.minFontSize);
        for (const line of scene.lines)
          expect(textEm(line) * size).toBeLessThanOrEqual(CAPTION_BOX.innerWidth);
        expect(CAPTION_BOX.bottom - captionBoxHeight(scene.lines.length, size)).toBeGreaterThan(1300);
      }
    }
  });

  it("fits a 22-character worst case at a readable size", () => {
    const worst = "가나다라마바사아자차카타파하가나다라마바사아";
    expect([...worst].length).toBe(22);
    expect(fitFontSize(worst, CAPTION_BOX.innerWidth, CAPTION_BOX.fontSize)).toBeGreaterThanOrEqual(38);
  });

  it("splits a long hook title at the space nearest the middle", () => {
    expect(splitTitle("연애 고민을 안고 온 오늘", TITLE_COLUMN.width, TITLE_SIZE)).toEqual([
      "연애 고민을",
      "안고 온 오늘",
    ]);
    expect(splitTitle("오늘", TITLE_COLUMN.width, TITLE_SIZE)).toEqual(["오늘"]);
    expect(splitTitle("띄어쓰기가없는아주아주긴제목이에요", 300, TITLE_SIZE)).toHaveLength(1);
  });

  it("places one to three doors inside the safe columns", () => {
    for (const count of [1, 2, 3]) {
      const centers = doorCenters(count);
      expect(centers).toHaveLength(count);
      expect((centers[0] ?? 0) - DOOR.width / 2).toBeGreaterThanOrEqual(SAFE_AREA.left);
      expect((centers.at(-1) ?? 0) + DOOR.width / 2).toBeLessThanOrEqual(SAFE_AREA.right);
    }
  });
});
