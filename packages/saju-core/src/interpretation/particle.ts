// 조사 고르기. 02 문서 b5절, 11b절.

/** 마지막 글자의 종성 번호. 받침이 없거나 한글 음절이 아니면 0, ㄹ이면 8. */
function finalConsonant(word: string): number {
  const last = [...word].at(-1);
  if (last === undefined || last < "가" || last > "힣") return 0;
  return ((last.codePointAt(0) ?? 0xac00) - 0xac00) % 28;
}

/** 받침이 있으면 `closed`, 없으면(빈 문자열·한글이 아닌 끝 글자 포함) `open`. 조사만 돌려준다. */
export function pickParticle(word: string, closed: string, open: string): string {
  return finalConsonant(word) !== 0 ? closed : open;
}

/**
 * 낱말에 조사를 붙인다: 쇠를, 물을, 불이, 나무가.
 * `으로`/`로`만 예외: 받침이 없거나 ㄹ받침이면 `로`(물로, 나무로), 그 밖의 받침이면 `으로`(책임으로).
 * 낱말 끝 공백은 떼고 본다.
 */
export function attachParticle(word: string, closed: string, open: string): string {
  const final = finalConsonant(word.trimEnd());
  if (closed === "으로") return word + (final !== 0 && final !== 8 ? "으로" : "로");
  return word + (final !== 0 ? closed : open);
}

const GLOSS = /\s*\(\s*\p{Script=Han}[\p{Script=Han}·,\s]*\)/gu;

/** 첫 언급 괄호 풀이를 뗀 글: 정관(正官) → 정관. */
export function withoutGloss(text: string): string {
  return text.replace(GLOSS, "");
}

/** 목적격 조사. 괄호 풀이 `(漢字)`를 뗀 뒤 마지막 글자로 고른다: 신강을, 사화(巳火)를. */
export function objectParticle(text: string): "을" | "를" {
  return finalConsonant(withoutGloss(text)) !== 0 ? "을" : "를";
}
