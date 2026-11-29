// 화면 ↔ 서버 API 형식. 권한 값은 헤더(Authorization: Bearer <token>)로만 보낸다 — URL에 넣지 않는다(04 문서 2.4).
// 풀이는 만든 뒤 24시간 보관하고 지운다(04 문서 2.3). 틀린 토큰·없는 풀이·만료는 모두 404(존재 여부를 숨김).
import type { VideoProps } from "@paseo/video";

/** POST /api/readings → 201 */
export interface CreateReadingResponse {
  id: string;
  /** 이 탭의 sessionStorage에만 둔다(04 C3 결정 전 기본값) */
  token: string;
  expiresAt: string;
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
  video: VideoState;
  book: { basic: BookPartState; deep: BookPartState };
  /** 풀이 하나당 AI 호출 상한(T14) */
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
