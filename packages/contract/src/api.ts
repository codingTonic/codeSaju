// 화면 ↔ 서버 API 형식. 권한 값은 헤더(Authorization: Bearer <token>)로만 보낸다 — URL에 넣지 않는다(04 문서 2.4).
// 풀이는 만든 뒤 24시간 보관하고 지운다(04 문서 2.3). 틀린 토큰·없는 풀이·만료는 모두 404(존재 여부를 숨김).
import type { BirthInput } from "@paseo/saju-core";
import type { VideoProps } from "@paseo/video";
import type { ReadingRequestBody, ValidReading } from "./input.ts";

/** POST /api/readings → 201 */
export interface CreateReadingResponse {
  id: string;
  /** 이 탭의 sessionStorage와, 같은 기기 다시 보기용으로 localStorage에 만료 시각까지 둔다(P18) */
  token: string;
  expiresAt: string;
}

/**
 * 이 풀이를 만들 때 보낸 입력(동의·성인 확인은 빼고). 탭을 닫은 뒤 같은 기기에서 다시 볼 때(P18) 카드를
 * 브라우저에서 다시 계산하려고 토큰을 가진 주인에게만 돌려준다(no-store). 기기에는 이 값을 저장해 두지 않는다.
 */
export type ReadingInputView = Omit<ReadingRequestBody, "consent" | "adult">;

const pad = (n: number, width = 2) => String(n).padStart(width, "0");

/** 저장한 입력(검사를 통과한 모양) → 화면 입력 모양. validateReading에 다시 넣으면 같은 입력이 된다. */
export function readingInputView(
  name: string,
  birth: BirthInput,
  concern: ValidReading["concern"],
): ReadingInputView {
  const timeKnown = birth.hour !== null && birth.minute !== null;
  return {
    name,
    birthDate: `${pad(birth.year, 4)}-${pad(birth.month)}-${pad(birth.day)}`,
    birthTime: timeKnown ? `${pad(birth.hour as number)}:${pad(birth.minute as number)}` : null,
    birthTimeUnknown: !timeKnown,
    gender: birth.gender,
    calendar: birth.calendar,
    isLeapMonth: birth.isLeapMonth,
    concernKind: concern?.kind ?? null,
    concernText: concern?.text ?? null,
  };
}

export type JobStatus = "idle" | "queued" | "running" | "done" | "failed";

export interface VideoState {
  /** writing(자막 쓰는 중) → rendering(그리는 중) → done */
  status: JobStatus;
  stage: "writing" | "rendering" | null;
  /** 브라우저 미리보기용(@remotion/player). 자막이 끝나면 채워진다 */
  props: VideoProps | null;
  /** MP4가 준비되면 true — GET /api/readings/:id/video 로 받는다 */
  fileReady: boolean;
  /** 한국어 안내 문구(실패 때) */
  error: string | null;
}

export interface BookChapterView {
  id: string;
  title: string;
  status: "done" | "failed" | "pending";
  /** 장 본문(문단 배열). 해요체·첫 언급 괄호 한자(P1·P2) */
  paragraphs: string[];
  /** Q3·Q4 칸(할 일·멈출 조건 등) — 있을 때만 */
  actions: { label: string; text: string }[];
  /** 장 아래 서버가 고정으로 붙이는 안전 문장(돈·건강·법률·통제 — AI 글 밖, W17-5). 없으면 생략 */
  notes?: string[];
}

export interface BookPartState {
  status: JobStatus;
  chapters: BookChapterView[];
  error: string | null;
}

/** GET /api/readings/:id → 200 */
export interface ReadingStateResponse {
  id: string;
  expiresAt: string;
  /** 계산 기준일(만든 날의 한국 날짜). 다시 볼 때 카드도 이 날로 계산해 영상·책과 맞춘다 */
  referenceDate: string;
  /** 주인의 입력(P18 다시 보기용) */
  input: ReadingInputView;
  video: VideoState;
  book: { basic: BookPartState; deep: BookPartState };
  /** 풀이 하나당 AI 호출 상한(T14 — 영상 몫 2, 책 몫 8) */
  budget: { spent: number; limit: number };
}

/** POST /api/readings/:id/video, POST /api/readings/:id/book (body: { part: "basic" | "deep" }) → 202 ReadingStateResponse */
export interface StartBookRequest {
  part: "basic" | "deep";
}

/** 모든 오류 응답 */
export interface ErrorResponse {
  error: {
    code: "invalid" | "not_found" | "rate_limited" | "budget" | "unavailable" | "internal";
    message: string;
  };
}
