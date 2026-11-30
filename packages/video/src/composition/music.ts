// 배경음악 계획(결정 P13): 장면 분위기(시작·고비·평안)마다 한 곡. 같은 분위기가 이어지는 장면은 한 구간으로 묶고,
// 구간 사이는 약 1초 겹쳐 서로 스며들게(크로스페이드), 처음은 부드럽게 들어오고 끝은 1.5초에 걸쳐 사라진다.
// 자막만 있는 영상이라 전체 음량은 낮게(0.5) 둔다. 곡 파일과 라이선스: packages/video/public/music/.
import type { Mood } from "@paseo/content";
import { interpolate } from "remotion";
import { VIDEO_FPS } from "../props.ts";
import type { SceneWindow } from "./timeline.ts";

export const MUSIC_TRACKS: Record<Mood, string> = {
  시작: "music/theme.mp3",
  고비: "music/tense.mp3",
  평안: "music/calm.mp3",
};

export const MUSIC_VOLUME = 0.5;
export const MUSIC_CROSSFADE_SECONDS = 1;
export const MUSIC_FADE_IN_SECONDS = 0.8;
export const MUSIC_FADE_OUT_SECONDS = 1.5;

export interface MusicSegment {
  mood: Mood;
  /** staticFile에 넘길 public/ 기준 경로 */
  track: string;
  /** 소리가 나기 시작하는 프레임(포함) */
  from: number;
  /** 소리가 끝나는 프레임(미포함) */
  to: number;
  /** 구간 앞에서 0 → 1로 커지는 프레임 수 */
  fadeIn: number;
  /** 구간 끝에서 1 → 0으로 줄어드는 프레임 수 */
  fadeOut: number;
}

/**
 * 장면 시간표 → 음악 구간. 분위기가 바뀌는 곳의 경계는 두 장면 사이 전환의 가운데이고,
 * 앞 구간은 경계 뒤로, 뒤 구간은 경계 앞으로 크로스페이드 절반씩 늘어나 겹친다.
 */
export function musicSegments(
  /** 장면 시간표(영상 A·B 공통 — 분위기와 본편 구간만 본다) */
  windows: readonly (Pick<SceneWindow, "from" | "to"> & { scene: { mood: Mood } })[],
  durationInFrames: number,
  fps = VIDEO_FPS,
): MusicSegment[] {
  const groups: { mood: Mood; start: number; end: number }[] = [];
  windows.forEach((window, index) => {
    const next = windows[index + 1];
    const start = index === 0 ? 0 : (groups.at(-1)?.end ?? 0);
    const end = next ? Math.round((window.to + next.from) / 2) : durationInFrames;
    const last = groups.at(-1);
    if (last && last.mood === window.scene.mood) last.end = end;
    else groups.push({ mood: window.scene.mood, start, end });
  });
  const half = Math.round((MUSIC_CROSSFADE_SECONDS * fps) / 2);
  return groups.map((group, index) => {
    const first = index === 0;
    const last = index === groups.length - 1;
    const from = first ? 0 : Math.max(0, group.start - half);
    const to = last ? durationInFrames : Math.min(durationInFrames, group.end + half);
    const length = to - from;
    const fadeIn = Math.min(
      Math.round(first ? MUSIC_FADE_IN_SECONDS * fps : half * 2),
      Math.floor(length / 2),
    );
    const fadeOut = Math.min(
      Math.round(last ? MUSIC_FADE_OUT_SECONDS * fps : half * 2),
      Math.floor(length / 2),
    );
    return { mood: group.mood, track: MUSIC_TRACKS[group.mood], from, to, fadeIn, fadeOut };
  });
}

/** 구간 안 프레임(0 = 구간 시작)의 음량 */
export function segmentVolume(segment: MusicSegment, frame: number, volume = MUSIC_VOLUME): number {
  const length = segment.to - segment.from;
  const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
  const rise = segment.fadeIn > 0 ? interpolate(frame, [0, segment.fadeIn], [0, 1], clamp) : 1;
  const fall =
    segment.fadeOut > 0 ? interpolate(frame, [length - segment.fadeOut, length], [1, 0], clamp) : 1;
  return volume * Math.min(rise, fall);
}
