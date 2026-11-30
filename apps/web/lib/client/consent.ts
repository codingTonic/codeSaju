// 동의 시트의 문 열기 조건. AI 전송 동의와 만 18세 이상 확인은 영상·책을 처음 요청할 때만 받는다(결정 M1, 04 문서 1.2).
import { type ReadingRequestBody, validateReading } from "@paseo/contract";
import type { ReadingSession } from "./storage";

export interface ConsentChoice {
  /** AI 전송 동의(보내는 항목은 consentCopy가 영상·책마다 정확히 적는다) */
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

/** 동의 시트를 연 버튼 */
export type ConsentIntent = "video" | "basic" | "deep";

/** 적은 고민의 모양(입력 그대로 — 시트 문구를 실제로 보내는 것에 맞추려고) */
export type ConcernShape = "none" | "kind" | "text";

export function concernShape(input: Pick<ReadingRequestBody, "concernKind" | "concernText">): ConcernShape {
  if (input.concernKind === null) return "none";
  return input.concernText?.trim() ? "text" : "kind";
}

export interface ConsentCopy {
  /** 영상 · 책 */
  word: string;
  /** 서버가 받는 것(입력 전부 — 한 번 보내 이 풀이의 영상·책이 함께 쓴다) */
  server: string;
  /** 이 버튼의 AI가 받는 것 */
  ai: string;
  /** 같은 동의로 나중에 만들 다른 쪽의 AI가 받는 것 */
  other: string;
  /** 동의 칸 문구 */
  checkbox: string;
}

const join = (items: string[]) => items.join(", ");

/** 목적격 조사: 마지막 낱말(괄호 풀이는 빼고)에 받침이 있으면 '을', 없으면 '를'. */
function withObject(items: string[]): string {
  const text = join(items);
  const last = text.replace(/\([^)]*\)$/, "").at(-1) ?? "";
  const code = last.charCodeAt(0) - 0xac00;
  const batchim = code >= 0 && code < 11172 && code % 28 !== 0;
  return `${text}${batchim ? "을" : "를"}`;
}

/**
 * 동의 시트 문구를 실제 전송과 맞춘다(리뷰 Fable U4·Gemini, 결정 P11·T16):
 * - 서버: 별명·생년월일·시각·성별·고민(종류·글) — 사주를 다시 계산하고, 책에서 고민 글을 쓰려고 한 번에 보낸다.
 * - 영상 AI: 계산 결과와 고민 종류만(@paseo/writer videoPrompt — 별명·고민 글 없음).
 * - 책 AI: 계산 결과·별명·고민 종류·고민 글(고민 글은 기본편 호출에만, 심화편에는 보내지 않음).
 * - 영상 B(내 인생 이야기, P23) AI: 다 쓴 책에서 코드가 고른 문장 몇 개뿐(@paseo/writer storyPrompt — 새 입력 없음).
 */
export function consentCopy(intent: ConsentIntent, concern: ConcernShape): ConsentCopy {
  const kind = concern !== "none" ? ["고민 종류"] : [];
  const text = concern === "text" ? ["고민 글"] : [];
  const server = `${join(["별명", "생년월일·태어난 시각·성별", ...kind, ...text])}. 생년월일과 시각은 서버에서 사주를 다시 계산하는 데만 써요.${
    concern === "text" ? " 고민 글은 책에만 쓰고 '나의 사주 여행' 영상에는 쓰지 않아요." : ""
  }`;
  const videoItems = ["계산 결과(쉬운 말로 바꾼 것)", ...kind];
  const bookItems = ["계산 결과(쉬운 말로 바꾼 것)", "별명", ...kind, ...text];
  const videoAi = `영상의 AI에는 ${join(videoItems)}만 보내요. 별명${concern === "text" ? "·고민 글" : ""}·생년월일·태어난 시각은 보내지 않아요.`;
  const bookAi = `책의 AI에는 ${withObject(bookItems)} 보내요. 생년월일과 태어난 시각은 보내지 않아요.${
    concern === "text" ? " 고민 글은 기본편을 쓸 때만 보내요." : ""
  } 책이 완성되면 책에서 고른 문장 몇 개를 다시 AI에 보내 '내 인생 이야기' 영상의 자막으로 줄여요.`;
  if (intent === "video") {
    return {
      word: "영상",
      server,
      ai: videoAi,
      other: `이 동의는 이 풀이의 책에도 쓰여요. 나중에 '책으로 읽기'를 누르면 ${bookAi}`,
      checkbox: `${withObject(videoItems)} AI에 보내 영상의 글을 쓰는 데 동의해요. 책을 고르면 책의 AI에는 ${withObject(bookItems)} 보내요.`,
    };
  }
  return {
    word: "책",
    server,
    ai: bookAi,
    other: `이 동의는 이 풀이의 영상에도 쓰여요. 나중에 '영상 만들기'를 누르면 ${videoAi}`,
    checkbox: `${withObject(bookItems)} AI에 보내 책의 글을 쓰는 데 동의해요. 영상을 고르면 영상의 AI에는 ${join(videoItems)}만 보내요.`,
  };
}
