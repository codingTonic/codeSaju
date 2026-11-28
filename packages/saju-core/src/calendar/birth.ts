// 입력 검증과 출생 벽시계 (01-calendar.md 1·2·8절).
// 오류 문장은 원본 엔진(pydantic)이 내는 그대로다. 정답 데이터의 {id, error} 줄과 글자까지 같아야 한다.
import { type BirthInput, BirthInputError } from "../types.ts";
import { type CivilDate, compareDates, isValidCivilDate, type WallClock } from "./dates.ts";
import { koreanLunarToSolar } from "./korean-lunar.ts";

const PREFIX = "Value error, ";
export const BIRTH_ERRORS = {
  invalidDate: `${PREFIX}올바른 생년월일을 입력해주세요.`,
  outOfRange: `${PREFIX}생년월일은 1900-01-01부터 오늘 사이여야 합니다.`,
  timeMissing: `${PREFIX}태어난 시간을 입력하거나 시간 모름을 선택해주세요.`,
  leapOnSolar: `${PREFIX}윤달은 음력을 선택했을 때만 사용할 수 있습니다.`,
  lunarConversion: `${PREFIX}음력 날짜를 변환할 수 없습니다. 날짜와 윤달 여부를 확인해주세요.`,
} as const;

const EARLIEST: CivilDate = { year: 1900, month: 1, day: 1 };
/** 시간 모름일 때 계산에 쓰는 시각 */
const UNKNOWN_TIME_HOUR = 12;

export interface ResolvedBirth {
  /** 한국 표준시(UTC+9 고정) 벽시계. 음력 입력은 한국 음력으로 바꾼 양력 */
  clock: WallClock;
  timeKnown: boolean;
}

function isIntegerIn(value: number, min: number, max: number): boolean {
  return Number.isInteger(value) && value >= min && value <= max;
}

function readTime(input: BirthInput): { hour: number; minute: number } | null {
  if (input.hour === null) return null;
  if (input.minute === null || !isIntegerIn(input.hour, 0, 23) || !isIntegerIn(input.minute, 0, 59)) {
    throw new BirthInputError(BIRTH_ERRORS.timeMissing);
  }
  return { hour: input.hour, minute: input.minute };
}

function toSolarDate(input: BirthInput): CivilDate {
  const entered = { year: input.year, month: input.month, day: input.day };
  if (input.calendar === "solar") {
    if (input.isLeapMonth) throw new BirthInputError(BIRTH_ERRORS.leapOnSolar);
    if (!isValidCivilDate(entered)) throw new BirthInputError(BIRTH_ERRORS.invalidDate);
    return entered;
  }
  const solar = koreanLunarToSolar({ ...entered, isLeapMonth: input.isLeapMonth });
  if (!solar) throw new BirthInputError(BIRTH_ERRORS.lunarConversion);
  return solar;
}

/**
 * 입력을 검증하고 출생 벽시계를 돌려준다. 검사 순서는 원본과 같다:
 * 날짜 모양 → 입력 연도(1900~올해) → 시각 → 윤달·음력 변환 → 바꾼 양력 날짜(1900-01-01~오늘).
 * `latest`(오늘)를 주지 않으면 위쪽 한계는 보지 않는다.
 */
export function resolveBirth(input: BirthInput, latest?: CivilDate): ResolvedBirth {
  const shapeOk =
    isIntegerIn(input.year, 1, 9999) && isIntegerIn(input.month, 1, 12) && isIntegerIn(input.day, 1, 31);
  if (!shapeOk) throw new BirthInputError(BIRTH_ERRORS.invalidDate);
  if (input.year < EARLIEST.year || (latest && input.year > latest.year)) {
    throw new BirthInputError(BIRTH_ERRORS.outOfRange);
  }
  const time = readTime(input);
  const date = toSolarDate(input);
  if (compareDates(date, EARLIEST) < 0 || (latest && compareDates(date, latest) > 0)) {
    throw new BirthInputError(BIRTH_ERRORS.outOfRange);
  }
  return {
    clock: { ...date, hour: time?.hour ?? UNKNOWN_TIME_HOUR, minute: time?.minute ?? 0, second: 0 },
    timeKnown: time !== null,
  };
}
