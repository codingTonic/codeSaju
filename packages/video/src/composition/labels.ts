// 서버(영상)가 직접 그리는 고정 글. 자막(AI 글)과 따로 둔다. 한자 0자. 숫자는 계산값(도움 카드의 해, 문 위의 날짜, 대운 연도)만.
import type { StoryDecade } from "@paseo/content";

export const STATIC_LABELS = {
  cta: "카드 보기",
  helpPrefix: "도움이 되는",
  helpSuffix: "기운",
  zodiac: "이런 띠의 사람",
  months: "힘이 나는 달",
  years: "이런 해에 태어난 사람",
} as const;

/**
 * 지금의 대운 장면 그림 글(화면 고정 글 — AI 글이 아니라 숫자를 쓸 수 있다). 풀이는 @paseo/content DECADE_GLOSS(카드 4 용어 칸)와
 * 같은 뜻이다(test/composition/scenes.test.tsx). 2026-11-29 P15: 대운은 이 장면에서만 말하고 연도는 여기서만 보인다.
 */
export const DECADE_LABELS = {
  gloss: "10년마다 바뀌는 큰 운의 흐름",
  next: "다음 대운",
  calmer: "더 편안한 흐름",
} as const;

/** "지금의 대운 · 2025~2034년"(시작 연도 ~ 시작 + 9). 지나온 뒤면 제목만. */
export function decadeTitleLabel(decade: StoryDecade): string {
  return decade.years ? `${decade.title} · ${decade.years[0]}~${decade.years[1]}년` : decade.title;
}

/** "다음 대운 · 2035년부터 · 더 편안한 흐름". 다음 대운이 더 편안하지 않으면 null. */
export function calmerNextLabel(decade: StoryDecade): string | null {
  return decade.calmerNextYear === null
    ? null
    : `${DECADE_LABELS.next} · ${decade.calmerNextYear}년부터 · ${DECADE_LABELS.calmer}`;
}

export function helpCardTitle(word: string): string {
  return `${STATIC_LABELS.helpPrefix} ${word} ${STATIC_LABELS.helpSuffix}`;
}

/** 문 위의 날짜: "2026-11-07" → "11월 7일"(@paseo/content monthDay와 같은 표기, 컴포지션 번들에 계산 엔진을 넣지 않으려고 따로 둔다). */
export function doorDateLabel(startDate: string): string {
  return `${Number(startDate.slice(5, 7))}월 ${Number(startDate.slice(8, 10))}일`;
}
