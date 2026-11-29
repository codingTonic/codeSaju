// 동의 시트의 문 열기 조건. AI 전송 동의와 만 18세 이상 확인은 영상·책을 처음 요청할 때만 받는다(결정 M1, 04 문서 1.2).
import { type ReadingRequestBody, validateReading } from "@paseo/contract";
import type { ReadingSession } from "./storage";

export interface ConsentChoice {
  /** 계산 결과·별명·고민을 AI에 보내는 데 동의 */
  aiConsent: boolean;
  /** 만 18세 이상 확인 */
  adult: boolean;
}

export const NO_CONSENT: ConsentChoice = { aiConsent: false, adult: false };

/** 두 칸을 모두 골라야 '동의하고 만들기'를 누를 수 있다. */
export function canConfirm(choice: ConsentChoice): boolean {
  return choice.aiConsent && choice.adult;
}

/** 같은 풀이 안에서는 한 번만 묻는다: 이 탭에 서버 풀이가 아직 없을 때만 시트를 연다. */
export function needsConsent(session: ReadingSession | null): boolean {
  return session === null;
}

export type ConsentCheck = { ok: true; body: ReadingRequestBody } | { ok: false; message: string };

/**
 * 동의를 받은 뒤 서버에 보낼 본문을 만들고 계약으로 다시 검사한다(만 나이는 이때 생년월일로 확인).
 * 서버도 같은 함수로 다시 검사한다 — 화면 검사는 바로 알려 주기 위한 것.
 */
export function consentedBody(input: ReadingRequestBody, choice: ConsentChoice, today: string): ConsentCheck {
  const body: ReadingRequestBody = { ...input, consent: choice.aiConsent, adult: choice.adult };
  const result = validateReading(body, { today, requireConsent: true });
  return result.ok ? { ok: true, body } : { ok: false, message: result.message };
}
