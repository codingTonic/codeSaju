// 화면 데이터 층 테스트 공용: 가상의 입력(개인정보 아님)과 메모리 저장소.
import type { ReadingRequestBody, ReadingStateResponse } from "@paseo/contract";
import { EMPTY_FORM, type FormState } from "@/lib/client/form";

export const TODAY = "2026-11-29";

export const FORM: FormState = {
  ...EMPTY_FORM,
  name: " 하루 ",
  year: "1995",
  month: "3",
  day: "15",
  time: "10:30",
  gender: "female",
};

export const BODY: ReadingRequestBody = {
  name: "하루",
  birthDate: "1995-03-15",
  birthTime: "10:30",
  birthTimeUnknown: false,
  gender: "female",
  calendar: "solar",
  isLeapMonth: false,
  concernKind: null,
  concernText: null,
  consent: false,
  adult: false,
};

export class MemoryStorage {
  readonly data = new Map<string, string>();
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
}

const idlePart = { status: "idle" as const, chapters: [], error: null };

export function readingState(patch: Partial<ReadingStateResponse> = {}): ReadingStateResponse {
  return {
    id: "r1",
    expiresAt: "2026-11-30T03:00:00.000Z",
    referenceDate: TODAY,
    input: {
      name: BODY.name,
      birthDate: BODY.birthDate,
      birthTime: BODY.birthTime,
      birthTimeUnknown: BODY.birthTimeUnknown,
      gender: BODY.gender,
      calendar: BODY.calendar,
      isLeapMonth: BODY.isLeapMonth,
      concernKind: BODY.concernKind,
      concernText: BODY.concernText,
    },
    video: { status: "idle", stage: null, props: null, fileReady: false, error: null },
    story: {
      status: "idle",
      stage: null,
      props: null,
      fileReady: false,
      error: null,
      sourceParts: [],
      updating: false,
    },
    book: { basic: idlePart, deep: idlePart },
    budget: { spent: 0, limit: 14 },
    ...patch,
  };
}
