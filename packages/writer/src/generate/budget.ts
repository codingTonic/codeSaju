// 풀이 하나의 AI 요청 상한(T14·P06). 요청 전에 하나씩 차감하고, 다 쓰면 보내지 않는다.
// 영상·책이 하나를 함께 쓸지 따로 쓸지는 부르는 쪽이 정한다(같은 객체를 넘기면 공유, C14).

export class CallBudget {
  readonly limit: number;
  private used = 0;

  constructor(limit: number) {
    if (!Number.isInteger(limit) || limit < 0) throw new RangeError(`CallBudget: invalid limit ${limit}`);
    this.limit = limit;
  }

  get spent(): number {
    return this.used;
  }

  get remaining(): number {
    return this.limit - this.used;
  }

  /** 요청 하나를 쓸 수 있으면 차감하고 true. */
  take(): boolean {
    if (this.used >= this.limit) return false;
    this.used += 1;
    return true;
  }
}

/** 호출 하나의 최대 시도(T14·P04). */
export const MAX_ATTEMPTS = 2;

/**
 * 풀이 하나의 요청 상한 기본값(T14 값, 2026-11-28). 4단계 실측에서 풀이당 시도 수는 고민 없음 2~3,
 * 고민 기본편 3~4, 심화편까지 5~7 — 10이면 모든 실측이 들어가고 호출마다 한 번씩 다시 쓸 여유가 남는다.
 */
export const READING_BUDGET = 10;
