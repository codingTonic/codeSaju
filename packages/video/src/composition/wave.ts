// Remotion 없이 쓰는 순수 움직임 도우미(프레임 → 값). 캐릭터 그림(characters/)이 이것만 써서, 영상 밖(카드 화면·카드 그림,
// @paseo/video/character)에서도 Remotion을 불러오지 않고 그릴 수 있다. motion.ts가 다시 내보낸다.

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
