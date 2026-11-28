// 영상 글에 써도 되는 연도. 02 문서 b5절(글쓰기 검사 03이 쓴다).
import type { Cast } from "./cast.ts";
import { asString, get } from "./json.ts";

const FIRST_YEAR = 1900;
const LAST_YEAR = 2199;

/**
 * 기준 연도 = referenceDate의 앞 4바이트를 부호 있는 정수로 읽은 값(원본 Rust `get(..4)?.parse::<i64>()`).
 * 4바이트보다 짧거나 ASCII가 아니면 없음. "+2026-11-28"은 202다.
 */
export function referenceYear(story: unknown): number | null {
  const text = asString(get(story, "referenceDate"));
  if (text === null) return null;
  const head = text.slice(0, 4);
  // 앞 네 글자가 모두 ASCII일 때만 "앞 4바이트"가 글자 경계에서 끊긴다. 아니면 숫자로 읽히지 않는다.
  return /^[+-]?[0-9]+$/.test(head) && head.length === 4 ? Number.parseInt(head, 10) : null;
}

/**
 * hardship·peace·now의 시작·끝 연도 + 기준 연도 + 재료(JSON으로 쓴 글)의 숫자 묶음 중
 * ASCII 숫자 정확히 네 글자이고 1900~2199인 것. 오름차순, 중복 없음.
 */
export function allowedYears(story: unknown, cast: Cast, excerpts: readonly unknown[]): number[] {
  const years = new Set<number>();
  for (const decade of [cast.hardship, cast.peace, cast.now]) {
    if (decade) years.add(decade.startYear).add(decade.endYear);
  }
  const reference = referenceYear(story);
  if (reference !== null) years.add(reference);
  // JS의 \d는 ASCII 숫자만이라 전각 숫자 묶음(２０２５)은 잡히지 않는다.
  for (const run of JSON.stringify(excerpts).match(/\d+/g) ?? []) {
    const year = Number(run);
    if (run.length === 4 && year >= FIRST_YEAR && year <= LAST_YEAR) years.add(year);
  }
  return [...years].sort((a, b) => a - b);
}
