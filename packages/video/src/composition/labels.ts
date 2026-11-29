// 서버(영상)가 직접 그리는 고정 글. 자막(AI 글)과 따로 둔다. 한자 0자, 숫자 없음.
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
