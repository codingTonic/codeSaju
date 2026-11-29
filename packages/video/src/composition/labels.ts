// 서버(영상)가 직접 그리는 고정 글. 자막(AI 글)과 따로 둔다. 한자 0자. 숫자는 계산값(도움 카드의 해, 문 위의 날짜)만.
export const STATIC_LABELS = {
  cta: "카드 보기",
  helpPrefix: "도움이 되는",
  helpSuffix: "기운",
  zodiac: "띠",
  months: "달",
  years: "해",
} as const;

export function helpCardTitle(word: string): string {
  return `${STATIC_LABELS.helpPrefix} ${word} ${STATIC_LABELS.helpSuffix}`;
}

/** 문 위의 날짜: "2026-11-07" → "11월 7일"(@paseo/content monthDay와 같은 표기, 컴포지션 번들에 계산 엔진을 넣지 않으려고 따로 둔다). */
export function doorDateLabel(startDate: string): string {
  return `${Number(startDate.slice(5, 7))}월 ${Number(startDate.slice(8, 10))}일`;
}
