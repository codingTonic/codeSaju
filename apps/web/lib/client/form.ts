// 입력 화면의 칸 값 ↔ 계약(ReadingRequestBody) 변환과 칸별 오류 위치. 검사 자체는 계약의 validateReading 하나만 쓴다.
import type { ConcernKind } from "@paseo/content";
import { MESSAGES, type ReadingRequestBody, type ValidationResult, validateReading } from "@paseo/contract";

/** 화면 칸 그대로의 값(모두 문자열·불리언). 생년월일은 연·월·일 칸을 따로 받는다(음력 30일 같은 날짜를 막지 않게). */
export interface FormState {
  name: string;
  year: string;
  month: string;
  day: string;
  calendar: "solar" | "lunar";
  isLeapMonth: boolean;
  time: string;
  timeUnknown: boolean;
  gender: "male" | "female" | "";
  concernKind: ConcernKind | "";
  concernText: string;
}

export type FieldKey = "name" | "birthDate" | "calendar" | "time" | "gender" | "concernKind" | "concernText";

export const EMPTY_FORM: FormState = {
  name: "",
  year: "",
  month: "",
  day: "",
  calendar: "solar",
  isLeapMonth: false,
  time: "",
  timeUnknown: false,
  gender: "",
  concernKind: "",
  concernText: "",
};

function pad(value: string, length: number): string {
  const digits = value.trim();
  return /^[0-9]+$/.test(digits) ? digits.padStart(length, "0") : digits;
}

/** 연·월·일 칸을 "YYYY-MM-DD"로. 하나라도 비면 빈 문자열(계약이 '생년월일을 입력해주세요.'로 거절). */
export function birthDateOf(form: Pick<FormState, "year" | "month" | "day">): string {
  if (!form.year.trim() || !form.month.trim() || !form.day.trim()) return "";
  return `${pad(form.year, 4)}-${pad(form.month, 2)}-${pad(form.day, 2)}`;
}

/** 칸 값 → 계약 본문. 동의·성인 확인은 영상·책을 요청할 때만 true로 채운다(결정 M1). */
export function toRequestBody(
  form: FormState,
  agreement = { consent: false, adult: false },
): ReadingRequestBody {
  const kind = form.concernKind === "" ? null : form.concernKind;
  const text = form.concernText.trim();
  return {
    name: form.name.trim(),
    birthDate: birthDateOf(form),
    birthTime: form.timeUnknown || form.time === "" ? null : form.time,
    birthTimeUnknown: form.timeUnknown,
    gender: form.gender as ReadingRequestBody["gender"],
    calendar: form.calendar,
    isLeapMonth: form.calendar === "lunar" && form.isLeapMonth,
    concernKind: kind,
    concernText: kind === null || text === "" ? null : text,
    consent: agreement.consent,
    adult: agreement.adult,
  };
}

/** 저장해 둔 본문 → 칸 값(입력 화면으로 돌아와 고칠 때). */
export function toFormState(body: ReadingRequestBody): FormState {
  const [year = "", month = "", day = ""] = body.birthDate.split("-");
  return {
    name: body.name,
    year,
    month: month === "" ? "" : String(Number(month)),
    day: day === "" ? "" : String(Number(day)),
    calendar: body.calendar,
    isLeapMonth: body.isLeapMonth,
    time: body.birthTime?.slice(0, 5) ?? "",
    timeUnknown: body.birthTimeUnknown,
    gender: body.gender,
    concernKind: body.concernKind ?? "",
    concernText: body.concernText ?? "",
  };
}

const FIELD_OF_MESSAGE = new Map<string, FieldKey>([
  [MESSAGES.name, "name"],
  [MESSAGES.dateMissing, "birthDate"],
  [MESSAGES.dateFormat, "birthDate"],
  [MESSAGES.dateInvalid, "birthDate"],
  [MESSAGES.dateRange, "birthDate"],
  [MESSAGES.lunar, "birthDate"],
  [MESSAGES.leapSolar, "calendar"],
  [MESSAGES.calendar, "calendar"],
  [MESSAGES.timeFormat, "time"],
  [MESSAGES.timeMissing, "time"],
  [MESSAGES.gender, "gender"],
  [MESSAGES.concernKind, "concernKind"],
  [MESSAGES.concernShort, "concernText"],
  [MESSAGES.concernLong, "concernText"],
]);

/** 계약 오류 문구가 가리키는 칸. 칸에 묶이지 않는 문구(입력 확인 등)는 null. */
export function fieldOfMessage(message: string): FieldKey | null {
  return FIELD_OF_MESSAGE.get(message) ?? null;
}

export type FormCheck =
  | { ok: true; body: ReadingRequestBody }
  | { ok: false; message: string; field: FieldKey | null };

/** 카드 계산용 검사(동의·성인 확인 없이, 결정 P8). */
export function checkForm(form: FormState, today: string): FormCheck {
  const body = toRequestBody(form);
  const result: ValidationResult = validateReading(body, { today, requireConsent: false });
  if (result.ok) return { ok: true, body };
  return { ok: false, message: result.message, field: fieldOfMessage(result.message) };
}

/** 고민 글 글자 수(앞뒤 공백을 자른 코드포인트 수, 04 문서 1.1). */
export function concernLength(text: string): number {
  return [...text.trim()].length;
}
