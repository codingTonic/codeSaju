// 움직임 도우미. 모두 프레임만으로 정해지는 순수 함수라 같은 프레임은 늘 같은 그림이 된다.
import { Easing, interpolate, spring } from "remotion";
import { VIDEO_FPS } from "../props.ts";

const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** start부터 frames 동안 0 → 1 (부드럽게) */
export function ease(frame: number, start: number, frames: number): number {
  return interpolate(frame, [start, start + Math.max(1, frames)], [0, 1], {
    ...CLAMP,
    easing: Easing.bezier(0.33, 0, 0.2, 1),
  });
}

/** 살짝 튀며 들어오는 0 → 1(조금 넘칠 수 있음) */
export function pop(frame: number, delay = 0, fps = VIDEO_FPS): number {
  return spring({ frame: frame - delay, fps, config: { damping: 12, mass: 0.7, stiffness: 120 } });
}

/** 넘치지 않는 부드러운 0 → 1 */
export function settle(frame: number, delay = 0, fps = VIDEO_FPS): number {
  return spring({ frame: frame - delay, fps, config: { damping: 200 } });
}

/** 주기 period(프레임)의 사인 흔들림, -1 ~ 1 */
export function wave(frame: number, period: number, phase = 0): number {
  return Math.sin(((frame + phase) / period) * Math.PI * 2);
}

/** 눈 뜬 정도 0~1. seed마다 깜빡이는 때가 다르다(약 3~4초에 한 번, 6프레임). */
export function eyeOpen(frame: number, seed = 0): number {
  const period = 96 + ((seed * 37) % 41);
  const local = (((frame + seed * 23) % period) + period) % period;
  if (local > 5) return 1;
  return [0.6, 0.15, 0.05, 0.15, 0.6, 0.9][local] ?? 1;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
