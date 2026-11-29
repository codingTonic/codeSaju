// 장면·전환·자막 시간표. 영상 길이 = 장면 합 + 전환 × (장면 수 − 1) (props.ts totalFrames와 같은 셈).
// 전환 구간에는 다음 장면이 앞 장면 위로 서서히 나타난다(앞 장면은 그동안 그대로 둔다).
import { totalFrames, VIDEO_FPS, type VideoProps, type VideoScene } from "../props.ts";

export interface SceneWindow {
  index: number;
  scene: VideoScene;
  /** 장면 본편 시작 프레임(전환이 끝난 때) */
  from: number;
  /** 장면 본편 끝 프레임(다음 전환이 시작되는 때, 미포함) */
  to: number;
  /** 앞 장면 위로 나타나는 전환 프레임 수(첫 장면은 0) */
  intro: number;
  /** 다음 장면이 덮을 때까지 남아 있는 프레임 수(마지막 장면은 0) */
  outro: number;
}

export function sceneTimeline(
  props: Pick<VideoProps, "scenes" | "transitionSeconds">,
  fps = VIDEO_FPS,
): SceneWindow[] {
  let seconds = 0;
  const raw = props.scenes.map((scene, index) => {
    const start = seconds + (index > 0 ? props.transitionSeconds : 0);
    seconds = start + scene.seconds;
    return { index, scene, from: Math.round(start * fps), to: Math.round(seconds * fps) };
  });
  return raw.map((window, index) => {
    const previous = raw[index - 1];
    const next = raw[index + 1];
    return {
      ...window,
      intro: previous ? window.from - previous.to : 0,
      outro: next ? next.from - window.to : 0,
    };
  });
}

/** 이 장면이 화면에 보이는 첫 프레임(전환 포함) */
export function visibleFrom(window: SceneWindow): number {
  return window.from - window.intro;
}

/** 이 장면이 화면에 보이는 마지막 프레임 다음(전환 포함) */
export function visibleTo(window: SceneWindow): number {
  return window.to + window.outro;
}

/** frame에 그려야 하는 장면(아래부터 위 순서). 전환 구간에는 둘. */
export function activeWindows(windows: readonly SceneWindow[], frame: number): SceneWindow[] {
  return windows.filter((w) => frame >= visibleFrom(w) && frame < visibleTo(w));
}

/** 시각 확인용 대표 프레임: 장면 본편의 가운데 */
export function middleFrame(window: SceneWindow): number {
  return window.from + Math.floor((window.to - window.from) / 2);
}

export function videoDuration(props: Pick<VideoProps, "scenes" | "transitionSeconds">, fps = VIDEO_FPS) {
  return Math.max(1, totalFrames(props, fps));
}

export interface CaptionCue {
  line: string;
  /** 장면 본편 시작 기준 프레임: 나타나기 시작 */
  enter: number;
  /** 장면 본편 시작 기준 프레임: 사라지기 시작 */
  exit: number;
}

export const CAPTION_LEAD_SECONDS = 0.3;
export const CAPTION_FADE_SECONDS = 0.25;

/**
 * 장면 안 자막 줄의 등장 시각. 줄은 차례로 나타나 장면 끝까지 함께 남는다.
 * 다음 줄은 앞 줄 글자 수에 비례해 늦게 나오되, 장면 앞쪽 절반 안에서 모두 나온다(가운데 프레임에 모든 줄이 보임).
 */
export function captionCues(lines: readonly string[], sceneFrames: number, fps = VIDEO_FPS): CaptionCue[] {
  const lead = Math.round(CAPTION_LEAD_SECONDS * fps);
  const fade = Math.round(CAPTION_FADE_SECONDS * fps);
  const exit = Math.max(lead + fade, sceneFrames - fade);
  const counts = lines.map((line) => [...line].length);
  const total = counts.reduce((sum, n) => sum + n, 0) || 1;
  const spread = Math.max(0, Math.floor(sceneFrames / 2) - lead - fade);
  let before = 0;
  return lines.map((line, index) => {
    const enter = lead + Math.round((spread * before) / total);
    before += counts[index] ?? 0;
    return { line, enter, exit };
  });
}
