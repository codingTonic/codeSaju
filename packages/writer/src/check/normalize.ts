// 검사 전 입력 다듬기와 글자 세기. 규칙: docs/rules/03-writing.md 공통 원칙, 결정 T13.
// U+FEFF는 JS에서만 공백이고 U+0085는 Rust·Python에서만 공백이라(lexicon usage.whitespace) 검사 결과가
// 원본과 달라지는 두 글자를 진입부에서 없앤다. NFC는 호환 한자(U+F900~)를 통합 한자로 바꿔 한자 범위를 한 벌로 맞춘다.

const BOM = /\uFEFF/gu;
const NEL = /\u0085/gu;

/**
 * 검사기 진입부 전처리: U+FEFF 삭제 → U+0085를 줄바꿈으로 → NFC → 앞뒤 공백 자르기.
 * U+0085는 지우지 않고 `\n`으로 바꾼다(lexicon `usage.whitespace.recommendedPreprocess`, 03 C15) — 지우면 앞뒤 낱말이 붙는다.
 */
export function preprocess(text: string): string {
  return text.replace(BOM, "").replace(NEL, "\n").normalize("NFC").trim();
}

/** 길이는 코드포인트 수(lexicon `usage.charCount`). */
export function charCount(text: string): number {
  return [...text].length;
}

/** 문장 나누기(lexicon `regex.sentenceSplit`): 문장부호 묶음으로 나눠 trim, 빈 조각은 버린다. */
export function sentences(text: string): string[] {
  return text
    .split(/[.!?…]+/u)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

/** 코드포인트 기준 앞부분. */
export function headChars(text: string, n: number): string {
  return [...text].slice(0, n).join("");
}
