// 풀이 요청 입력과 그 검사. 규칙: docs/rules/04-privacy-input.md 1.2·1.2b(B 순서·문구).
// 화면(브라우저 카드 계산, 결정 P8)과 서버(API)가 같은 함수를 쓴다. 첫 오류 하나만 돌려준다.
// 바꾼 점 한 가지: 04 문서 권고대로 날짜 범위 검사를 성인 검사보다 앞에 둔다(미래 날짜에 '성인만' 문구가 나오지 않게).
import { CONCERN_KINDS, type ConcernKind } from "@paseo/content";
import { type BirthInput, BirthInputError, computeChart } from "@paseo/saju-core";

export const MESSAGES = {
  check: "입력을 확인해주세요.",
  name: "이름(별명)을 1~20자로 적어주세요.",
  dateMissing: "생년월일을 입력해주세요.",
  dateFormat: "생년월일은 YYYY-MM-DD 형식으로 입력해주세요.",
  dateInvalid: "올바른 생년월일을 입력해주세요.",
  dateRange: "생년월일은 1900-01-01부터 오늘 사이여야 합니다.",
  timeFormat: "태어난 시간은 HH:MM 형식으로 입력해주세요.",
  timeMissing: "태어난 시간을 입력하거나 시간 모름을 선택해주세요.",
  gender: "성별을 선택해주세요.",
  calendar: "양력 또는 음력을 선택해주세요.",
  leapSolar: "윤달은 음력을 선택했을 때만 사용할 수 있습니다.",
  lunar: "음력 날짜를 변환할 수 없습니다. 날짜와 윤달 여부를 확인해주세요.",
  concernShort: "고민을 10자 이상 적어주세요.",
  concernLong: "고민은 600자 이내로 적어주세요.",
  concernKind: "고민 종류를 골라주세요.",
  consent: "풀이를 만들려면 계산 결과를 AI에 보내는 데 동의해주세요.",
  adult: "만 18세 이상만 이용할 수 있어요.",
} as const;

/** 화면이 보내는 원래 모양(문자열 칸). */
export interface ReadingRequestBody {
  name: string;
  birthDate: string;
  birthTime: string | null;
  birthTimeUnknown: boolean;
  gender: "male" | "female";
  calendar: "solar" | "lunar";
  isLeapMonth: boolean;
  /** 고민 종류. 없으면 null(결정 P4: 고민은 선택) */
  concernKind: ConcernKind | null;
  /** 고민 글. 종류가 있을 때만, 없으면 null */
  concernText: string | null;
  /** AI 전송 동의(영상·책을 만들 때만 받는다, 결정 M1) */
  consent: boolean;
  adult: boolean;
}

export interface ValidReading {
  name: string;
  birth: BirthInput;
  concern: { kind: ConcernKind; text: string | null } | null;
}

export type ValidationResult = { ok: true; value: ValidReading } | { ok: false; message: string };

export interface ValidateOptions {
  /** 오늘(한국 날짜) "YYYY-MM-DD" */
  today: string;
  /** false면 동의·성인 확인을 보지 않는다(브라우저 카드 계산용 — 카드는 AI를 쓰지 않는다) */
  requireConsent: boolean;
}

const KEYS = new Set<string>([
  "name",
  "birthDate",
  "birthTime",
  "birthTimeUnknown",
  "gender",
  "calendar",
  "isLeapMonth",
  "concernKind",
  "concernText",
  "consent",
  "adult",
]);
const DATE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const TIME = /^([01][0-9]|2[0-3]):([0-5][0-9])(?::[0-5][0-9])?$/;

const fail = (message: string): ValidationResult => ({ ok: false, message });
const isStringOrNull = (v: unknown) => v === null || v === undefined || typeof v === "string";
const isBool = (v: unknown) => typeof v === "boolean";

function ageOn(birth: { y: number; m: number; d: number }, today: string): number {
  const [ty, tm, td] = today.split("-").map(Number) as [number, number, number];
  let age = ty - birth.y;
  if (tm < birth.m || (tm === birth.m && td < birth.d)) age -= 1;
  return age;
}

function solarExists(y: number, m: number, d: number): boolean {
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/** 공백을 다듬은 고민 글. 비면 null. */
function trimConcern(text: unknown): string | null {
  if (typeof text !== "string") return null;
  const trimmed = text.trim();
  return trimmed.length === 0 ? null : trimmed;
}

export function validateReading(raw: unknown, options: ValidateOptions): ValidationResult {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return fail(MESSAGES.check);
  const body = raw as Record<string, unknown>;
  for (const key of Object.keys(body)) if (!KEYS.has(key)) return fail(MESSAGES.check);

  // 2. 이름
  if (!isStringOrNull(body.name)) return fail(MESSAGES.check);
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const nameLength = [...name].length;
  if (nameLength < 1 || nameLength > 20) return fail(MESSAGES.name);

  // 3. 생년월일
  if (!isStringOrNull(body.birthDate)) return fail(MESSAGES.check);
  if (typeof body.birthDate !== "string" || body.birthDate.length === 0) return fail(MESSAGES.dateMissing);
  if (!DATE.test(body.birthDate)) return fail(MESSAGES.dateFormat);
  const [y, m, d] = body.birthDate.split("-").map(Number) as [number, number, number];
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 1) return fail(MESSAGES.dateInvalid);

  // 4~5. 시간(형식은 모름 여부보다 먼저)
  if (!isStringOrNull(body.birthTime)) return fail(MESSAGES.check);
  const time = typeof body.birthTime === "string" ? body.birthTime : null;
  if (time !== null && !TIME.test(time)) return fail(MESSAGES.timeFormat);
  if (!isBool(body.birthTimeUnknown)) return fail(MESSAGES.check);
  const timeUnknown = body.birthTimeUnknown === true;

  // 6~8.
  if (body.gender !== "male" && body.gender !== "female") return fail(MESSAGES.gender);
  if (body.calendar !== "solar" && body.calendar !== "lunar") return fail(MESSAGES.calendar);
  if (!isBool(body.isLeapMonth)) return fail(MESSAGES.check);

  // 10~11. 고민(선택): 종류가 없으면 글도 받지 않는다
  const kind = body.concernKind ?? null;
  if (kind !== null && !CONCERN_KINDS.includes(kind as ConcernKind)) return fail(MESSAGES.concernKind);
  if (!isStringOrNull(body.concernText)) return fail(MESSAGES.check);
  const concernText = kind === null ? null : trimConcern(body.concernText);
  if (concernText !== null) {
    const length = [...concernText].length;
    if (length < 10) return fail(MESSAGES.concernShort);
    if (length > 600) return fail(MESSAGES.concernLong);
  }

  // 12~13. 동의·성인(자료형·동의)
  if (options.requireConsent) {
    if (!isBool(body.consent) || body.consent !== true) return fail(MESSAGES.consent);
    if (!isBool(body.adult)) return fail(MESSAGES.adult);
  }

  // 14. 윤달·없는 양력 날짜
  if (body.calendar === "solar" && body.isLeapMonth === true) return fail(MESSAGES.leapSolar);
  if (body.calendar === "solar" && !solarExists(y, m, d)) return fail(MESSAGES.dateInvalid);

  // 범위(입력 연도) — 04 권고대로 성인 검사보다 앞
  const thisYear = Number(options.today.slice(0, 4));
  if (y < 1900 || y > thisYear) return fail(MESSAGES.dateRange);
  if (body.calendar === "solar" && body.birthDate > options.today) return fail(MESSAGES.dateRange);

  // 18. 시간 필수
  if (!timeUnknown && time === null) return fail(MESSAGES.timeMissing);
  const [hh, mm] = time && !timeUnknown ? (time.split(":").map(Number) as [number, number]) : [null, null];

  const birth: BirthInput = {
    calendar: body.calendar,
    year: y,
    month: m,
    day: d,
    isLeapMonth: body.isLeapMonth === true,
    hour: hh,
    minute: mm,
    gender: body.gender,
  };

  // 15·19. 음력 변환과 변환 뒤 범위: 계산 엔진이 같은 규칙(01 문서)으로 거절한다
  let solarBirth: string;
  try {
    solarBirth = computeChart(birth, { id: "validate", referenceDate: options.today }).solarBirth;
  } catch (error) {
    if (error instanceof BirthInputError) {
      return fail(body.calendar === "lunar" ? MESSAGES.lunar : MESSAGES.dateRange);
    }
    throw error;
  }
  const solarDate = solarBirth.slice(0, 10);
  if (solarDate < "1900-01-01" || solarDate > options.today) return fail(MESSAGES.dateRange);

  // 16. 성인(만 나이, 한국 날짜 기준)
  if (options.requireConsent) {
    const [sy, sm, sd] = solarDate.split("-").map(Number) as [number, number, number];
    if (body.adult !== true || ageOn({ y: sy, m: sm, d: sd }, options.today) < 18)
      return fail(MESSAGES.adult);
  }

  return {
    ok: true,
    value: { name, birth, concern: kind === null ? null : { kind: kind as ConcernKind, text: concernText } },
  };
}
