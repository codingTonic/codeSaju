// 출생 시각 보정 (결정 P5, 01-calendar.md 18절).
// 계산 엔진(`computeChart`)은 입력을 UTC+9 고정 벽시계로 본다. 서머타임이나 옛 표준시(동경 127.5°, UTC+8:30)
// 시기에 태어난 사람의 "그때 시계" 시각은 이 단계에서 지금의 한국 표준시로 바꿔 엔진에 넣는다.
// 진태양시(출생지 경도·균시차) 보정은 하지 않는다.
import type { BirthInput } from "../types.ts";
import { resolveBirth } from "./birth.ts";
import { daysBetween, fromEpochSeconds, toEpochSeconds } from "./dates.ts";
import {
  formatUtcOffset,
  KST_OFFSET_SECONDS,
  type OffsetKind,
  resolveSeoulWallClock,
  type WallClockStatus,
} from "./seoul-offsets.ts";

export interface TimeCorrection {
  /** 시각을 바꿨으면 true */
  applied: boolean;
  /** 입력 시각에 더한 분. 서머타임 −60, UTC+9:30 −30, UTC+8:30 +30, 1908년 이전 지방평균시 +32 */
  offsetMinutes: number;
  /** 서머타임(UTC+9:30이던 1955~60년 포함)이면 "dst" */
  reason: "dst" | "meridian-127.5" | "lmt" | null;
  /** 보정으로 양력 날짜가 바뀌었으면 ±1 */
  dayShift: -1 | 0 | 1;
  /** 그때 한국 시계의 UTC 차, 예: "+08:30". 시간 모름이면 null */
  utcOffset: string | null;
  /** 서머타임 전환 때 건너뛴 시각("nonexistent")이나 두 번 있었던 시각("ambiguous")이면 표시 */
  wallClock: WallClockStatus;
}

export interface KoreanStandardTime {
  /** `computeChart`에 넣을 입력. 보정하지 않았으면 받은 입력 그대로 */
  input: BirthInput;
  correction: TimeCorrection;
}

const REASONS: Readonly<Record<OffsetKind, TimeCorrection["reason"]>> = {
  standard: null,
  dst: "dst",
  "meridian-127.5": "meridian-127.5",
  lmt: "lmt",
};

/**
 * 그때 한국에서 쓰던 시계로 적힌 출생 시각을 한국 표준시(UTC+9 고정)로 바꾼다.
 *
 * - 시간 모름: 보정하지 않는다.
 * - 음력 입력: 한국 음력으로 양력 날짜를 먼저 구한 뒤 보정한다. 보정했으면 돌려주는 입력은 양력이다.
 * - 날짜가 넘어가면 돌려주는 입력의 날짜도 바뀌고 `dayShift`에 적는다.
 * - 초는 버린다(지방평균시 +32분 8초 → +32분). 입력이 분 단위이기 때문이다.
 * - 건너뛴 시각은 시계를 돌리기 전 기준으로, 두 번 있었던 시각은 먼저 온 쪽으로 읽고 `wallClock`에 표시한다.
 * - 날짜·시각·음력 변환이 잘못된 입력은 `computeChart`와 같은 `BirthInputError`를 던진다.
 *   "오늘"보다 뒤인지는 여기서 보지 않는다(`computeChart`가 본다).
 */
export function toKoreanStandardTime(input: BirthInput): KoreanStandardTime {
  const { clock, timeKnown } = resolveBirth(input);
  if (!timeKnown) {
    return {
      input,
      correction: {
        applied: false,
        offsetMinutes: 0,
        reason: null,
        dayShift: 0,
        utcOffset: null,
        wallClock: "normal",
      },
    };
  }

  const wallSeconds = toEpochSeconds(clock);
  const { period, status } = resolveSeoulWallClock(wallSeconds);
  const offsetMinutes = Math.trunc((KST_OFFSET_SECONDS - period.offsetSeconds) / 60);
  const applied = offsetMinutes !== 0;
  const corrected = fromEpochSeconds(wallSeconds + offsetMinutes * 60);
  const dayShift = Math.sign(daysBetween(clock, corrected)) as -1 | 0 | 1;

  return {
    input: applied
      ? {
          calendar: "solar",
          year: corrected.year,
          month: corrected.month,
          day: corrected.day,
          isLeapMonth: false,
          hour: corrected.hour,
          minute: corrected.minute,
          gender: input.gender,
        }
      : input,
    correction: {
      applied,
      offsetMinutes,
      reason: applied ? REASONS[period.kind] : null,
      dayShift,
      utcOffset: formatUtcOffset(period.offsetSeconds),
      wallClock: status,
    },
  };
}
