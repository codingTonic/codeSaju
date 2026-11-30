// 영상 B 장면 시간표와 자막 시각(P23). 장면 길이는 계획(writer story/timing.ts)이 읽는 시간으로 정해 두었다.
// 자막은 줄마다 차례로 나오는데, 다음 줄은 앞 줄을 읽을 시간(글자 수 ÷ 초당 글자)이 지난 뒤 나온다(같은 간격으로 나누지 않음).
import { VIDEO_FPS } from "../../props.ts";
import type { StoryScene, StoryVideoProps } from "../../story-props.ts";
import { storyTotalFrames } from "../../story-props.ts";

export interface StoryWindow {
  index: number;
  scene: StoryScene;
  from: number;
  to: number;
  intro: number;
  outro: number;
}

export function storyTimeline(
  props: Pick<StoryVideoProps, "scenes" | "transitionSeconds">,
  fps = VIDEO_FPS,
): StoryWindow[] {
  let seconds = 0;
  const raw = props.scenes.map((scene, index) => {
    const start = seconds + (index > 0 ? props.transitionSeconds : 0);
    seconds = start + scene.seconds;
    return { index, scene, from: Math.round(start * fps), to: Math.round(seconds * fps) };
  });
  return raw.map((w, i) => ({
    ...w,
    intro: i > 0 ? w.from - (raw[i - 1]?.to ?? w.from) : 0,
    outro: raw[i + 1] ? (raw[i + 1]?.from ?? w.to) - w.to : 0,
  }));
}

export function storyDuration(props: Pick<StoryVideoProps, "scenes" | "transitionSeconds">, fps = VIDEO_FPS) {
  return storyTotalFrames(props, fps);
}

export function activeStoryWindows(windows: readonly StoryWindow[], frame: number): StoryWindow[] {
  return windows.filter((w) => frame >= w.from - w.intro && frame < w.to + w.outro);
}

/** 초당 읽는 글자(공백 제외) — writer story/timing.ts READ_CPS와 같은 값 */
export const STORY_READ_CPS = 6;
export const STORY_CAPTION_LEAD = 0.35;

/** 장면 본편 시작 기준으로 줄마다 나타나는 프레임. 다음 줄은 앞 줄을 읽을 시간 뒤(장면 앞 60% 안). */
export function storyCaptionEnters(lines: readonly string[], sceneFrames: number, fps = VIDEO_FPS): number[] {
  const lead = Math.round(STORY_CAPTION_LEAD * fps);
  const limit = Math.max(lead, Math.round(sceneFrames * 0.6));
  let at = lead;
  return lines.map((line) => {
    const enter = Math.min(at, limit);
    at += Math.round((line.replace(/\s/gu, "").length / STORY_READ_CPS) * fps * 0.6);
    return enter;
  });
}
