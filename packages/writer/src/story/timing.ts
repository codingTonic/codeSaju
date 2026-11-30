// 영상 B 장면 시간(P23): 내레이션이 없으므로 자막을 읽는 시간으로 정한다. 같은 시간을 나눠 주지 않는다.
// 장면 시간 = 들어오는 여유 + 글자 수 ÷ 읽는 속도 + 줄마다 눈 옮기는 시간 + 그림을 보는 시간(장면 종류마다 다름), 위아래 한도 안.
// 전체가 목표(약 60초)보다 길면 덜 중요한 장면(optional)부터 빼고, 그래도 길면 그림 보는 시간을 줄인다. 짧으면 그림 시간을 늘린다.
import type { StoryRole, StoryVisual } from "./types.ts";

/** 한국어 자막 읽기 속도(글자/초, 공백 제외). 모바일 숏폼은 넉넉히 6자 */
export const READ_CPS = 6;
export const TRANSITION_SECONDS = 0.6;
export const TARGET_SECONDS = 60;
export const MIN_TOTAL_SECONDS = 54;
export const MAX_TOTAL_SECONDS = 62;
export const SCENE_MIN_SECONDS = 4.5;
export const SCENE_MAX_SECONDS = 10.5;

/** 장면 종류마다 그림을 보는 시간(초): 움직임이 많거나 글판이 있는 그림은 길게 */
const DWELL: Record<StoryVisual, number> = {
  intro: 2.2,
  trait: 2.2,
  burden: 2,
  crossroads: 2.2,
  path: 2,
  door: 2,
  book: 1.6,
  rest: 1.6,
  together: 1.8,
  coins: 1.6,
  calendar: 1.8,
  seed: 1.8,
  closing: 2.6,
};

const ROLE_MIN: Partial<Record<StoryRole, number>> = { hook: 4.5, closing: 6 };

export function readingSeconds(lines: readonly string[]): number {
  const chars = lines.join("").replace(/\s/gu, "").length;
  return 0.5 + chars / READ_CPS + 0.4 * Math.max(0, lines.length - 1);
}

export function sceneSeconds(
  lines: readonly string[],
  visual: StoryVisual,
  role: StoryRole,
  dwellScale = 1,
): number {
  const raw = readingSeconds(lines) + DWELL[visual] * dwellScale;
  const min = ROLE_MIN[role] ?? SCENE_MIN_SECONDS;
  return Math.round(Math.min(SCENE_MAX_SECONDS, Math.max(min, raw)) * 10) / 10;
}

export function totalSeconds(seconds: readonly number[]): number {
  return (
    Math.round(
      (seconds.reduce((a, b) => a + b, 0) + Math.max(0, seconds.length - 1) * TRANSITION_SECONDS) * 10,
    ) / 10
  );
}

export interface TimedScene {
  id: string;
  role: StoryRole;
  visual: StoryVisual;
  lines: string[];
  optional: boolean;
}

/**
 * 장면마다 시간을 정하고 전체를 목표 안에 맞춘다. 돌려주는 것: 남길 장면 id와 시간, 뺀 장면 id.
 * 자막 글자 수가 읽는 시간을 정하므로 중요한 문장은 줄이지 않는다(자막은 이미 검증을 통과한 것).
 */
export function fitTiming(scenes: readonly TimedScene[]): {
  seconds: Map<string, number>;
  dropped: string[];
} {
  const kept = [...scenes];
  const dropped: string[] = [];
  const timesAt = (scale: number) => kept.map((s) => sceneSeconds(s.lines, s.visual, s.role, scale));
  let scale = 1;
  let times = timesAt(scale);
  // 길면: 덜 중요한 장면부터 빼고(뒤에서부터), 그래도 길면 그림 시간을 줄인다
  while (totalSeconds(times) > MAX_TOTAL_SECONDS) {
    const index = kept.map((s) => s.optional).lastIndexOf(true);
    if (index >= 0) {
      dropped.push(kept[index]?.id ?? "");
      kept.splice(index, 1);
      times = timesAt(scale);
      continue;
    }
    if (scale <= 0.2) break;
    scale = Math.round((scale - 0.1) * 10) / 10;
    times = timesAt(scale);
  }
  // 짧으면: 그림 시간을 늘린다(장면 최대 한도 안)
  while (totalSeconds(times) < MIN_TOTAL_SECONDS && scale < 3) {
    scale = Math.round((scale + 0.1) * 10) / 10;
    const next = timesAt(scale);
    if (next.every((t, i) => t === times[i])) break;
    times = next;
  }
  return { seconds: new Map(kept.map((s, i) => [s.id, times[i] ?? SCENE_MIN_SECONDS])), dropped };
}
