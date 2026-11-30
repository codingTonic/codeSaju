// 영상 B(P23) 시간표: 장면 시간·전환이 전체 길이와 맞고, 자막 줄은 앞 줄을 읽을 시간 뒤에 나온다.
import { describe, expect, it } from "vitest";
import { storyTextByWeight } from "../../src/composition/story/text.tsx";
import {
  activeStoryWindows,
  storyCaptionEnters,
  storyTimeline,
} from "../../src/composition/story/timeline.ts";
import { storySampleProps, storyTotalFrames, VIDEO_FPS } from "../../src/index.ts";

describe("story timeline", () => {
  it("lays scenes end to end with transitions and matches the total length (about a minute)", () => {
    const windows = storyTimeline(storySampleProps);
    expect(windows).toHaveLength(storySampleProps.scenes.length);
    const total = storyTotalFrames(storySampleProps, VIDEO_FPS);
    expect(windows.at(-1)?.to).toBe(total);
    const seconds = total / VIDEO_FPS;
    expect(seconds).toBeGreaterThanOrEqual(50);
    expect(seconds).toBeLessThanOrEqual(65);
    for (let i = 1; i < windows.length; i += 1) {
      const gap = (windows[i]?.from ?? 0) - (windows[i - 1]?.to ?? 0);
      expect(gap).toBe(Math.round(storySampleProps.transitionSeconds * VIDEO_FPS));
    }
    // 전환 동안에만 두 장면이 겹친다
    const middle = windows[2];
    if (!middle) throw new Error("no scene");
    expect(activeStoryWindows(windows, Math.round((middle.from + middle.to) / 2))).toHaveLength(1);
  });

  it("shows the second line after the first one has had time to be read", () => {
    const sceneFrames = 7 * VIDEO_FPS;
    const [first, second] = storyCaptionEnters(
      ["사람들 사이에서 길을 내요", "한 걸음씩 가면 돼요"],
      sceneFrames,
    );
    expect(first).toBeGreaterThan(0);
    expect(second).toBeGreaterThan(first ?? 0);
    expect(second).toBeLessThanOrEqual(Math.round(sceneFrames * 0.6));
  });

  it("lists every on-screen text for font loading", () => {
    const texts = storyTextByWeight(storySampleProps);
    for (const scene of storySampleProps.scenes)
      for (const line of scene.lines) expect(texts["700"]).toContain(line);
    expect(texts["900"]).toContain(storySampleProps.title);
  });
});
