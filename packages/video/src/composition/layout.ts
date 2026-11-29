// 화면 배치: SNS 안전 영역과 글자 폭 어림. 릴스·쇼츠 UI가 덮는 아래 18%·오른쪽 12%·위 10%를 비운다.
import { VIDEO_HEIGHT, VIDEO_WIDTH } from "../props.ts";

export const SAFE_AREA = {
  top: Math.ceil(VIDEO_HEIGHT * 0.1),
  bottom: Math.floor(VIDEO_HEIGHT * 0.82),
  left: 64,
  right: Math.floor(VIDEO_WIDTH * 0.88),
} as const;

/** 글자가 놓이는 가로 띠(안전 영역 안). 그림은 화면 가운데(540)에, 글은 이 띠의 가운데에 둔다. */
const TEXT_LEFT = SAFE_AREA.left + 8;
export const TEXT_COLUMN = {
  left: TEXT_LEFT,
  right: SAFE_AREA.right,
  width: SAFE_AREA.right - TEXT_LEFT,
  center: (TEXT_LEFT + SAFE_AREA.right) / 2,
} as const;

const CAPTION_PADDING_X = 40;
export const CAPTION_BOX = {
  /** 자막판 아래 끝(안전 영역 아래 경계에서 띄움) */
  bottom: SAFE_AREA.bottom - 28,
  paddingX: CAPTION_PADDING_X,
  paddingY: 30,
  fontSize: 48,
  minFontSize: 34,
  lineHeight: 1.42,
  innerWidth: TEXT_COLUMN.width - CAPTION_PADDING_X * 2,
} as const;

/** 장면 이름 머리글이 놓이는 높이(위 안전 경계 바로 아래) */
export const HEADER_TOP = SAFE_AREA.top + 24;

/**
 * Noto Sans KR 기준 글자 폭 어림(em). 한글은 약 0.92em(조금 넉넉히 0.94), 공백·문장부호는 좁게.
 * 실제보다 조금 넓게 잡아 넘치지 않게 한다.
 */
export function charEm(char: string): number {
  const code = char.codePointAt(0) ?? 0;
  if (char === " ") return 0.26;
  if (".,·'\"!:;()".includes(char)) return 0.32;
  if (char === "~" || char === "-") return 0.6;
  if (code >= 0x30 && code <= 0x39) return 0.58;
  if (code < 0x80) return 0.62;
  return 0.94;
}

export function textEm(text: string): number {
  let sum = 0;
  for (const char of text) sum += charEm(char);
  return sum;
}

/** 한 줄이 maxWidth 안에 들어가는 글자 크기(base를 넘지 않고 min 아래로 내려가지 않음). */
export function fitFontSize(text: string, maxWidth: number, base: number, min = 0): number {
  const em = textEm(text);
  if (em === 0) return base;
  return Math.max(min, Math.min(base, Math.floor(maxWidth / em)));
}

/**
 * 제목 한 줄을 크게 보이려고 두 줄로 나눈다. 한 줄로 base 크기에 들어가면 그대로,
 * 아니면 가운데에 가장 가까운 띄어쓰기에서 나눈다(띄어쓰기가 없으면 그대로).
 */
export function splitTitle(text: string, maxWidth: number, base: number): string[] {
  if (textEm(text) * base <= maxWidth) return [text];
  const chars = [...text];
  const middle = textEm(text) / 2;
  let best = -1;
  let bestDistance = Number.POSITIVE_INFINITY;
  let running = 0;
  chars.forEach((char, index) => {
    if (char === " ") {
      const distance = Math.abs(running - middle);
      if (distance < bestDistance) {
        best = index;
        bestDistance = distance;
      }
    }
    running += charEm(char);
  });
  if (best < 0) return [text];
  return [chars.slice(0, best).join(""), chars.slice(best + 1).join("")];
}

/** 자막판 높이(px): 줄 수와 글자 크기로 정한다. */
export function captionBoxHeight(lineCount: number, fontSize: number = CAPTION_BOX.fontSize): number {
  return Math.round(lineCount * fontSize * CAPTION_BOX.lineHeight + CAPTION_BOX.paddingY * 2);
}

/**
 * 가운데 기준 글(이름표·작은 글)의 x를 글자 띠(TEXT_COLUMN) 안으로 당긴다. 오른쪽 12%는 릴스·쇼츠 버튼이 덮는다.
 * extra = 글 밖 여백(띠 테두리·안쪽 여백 등, 한쪽 기준 px).
 */
export function clampCenterX(x: number, text: string, fontSize: number, extra = 0): number {
  const half = (textEm(text) * fontSize) / 2 + extra;
  const min = TEXT_COLUMN.left + half;
  const max = TEXT_COLUMN.right - half;
  return min > max ? TEXT_COLUMN.center : Math.min(max, Math.max(min, x));
}
