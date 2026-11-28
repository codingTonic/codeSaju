// W07 아라비아 숫자(결정 T12: 엄격, 원본 검사 순서 유지). lexicon `algorithms.digitsAllowedReport`·`digitsAllowedCaption`.
import { around, fill, firstQuotes, MESSAGES, violation } from "./messages.ts";
import { DIGITS } from "./patterns.ts";
import type { Violation } from "./types.ts";

const U32_MAX = 4_294_967_295;
/** 작은 일상 수량의 단위와, 단위처럼 보이지만 기간·주소인 말. lexicon `lists.everydayUnits` */
const EVERYDAY_UNITS = ["분", "시간", "번", "가지", "개"] as const;
const NOT_EVERYDAY = ["개월", "분기", "번지", "번호"] as const;
const EVERYDAY_MAX = 99;
const JOINED = /[0-9][,.]$/u;
const SHARE = /^분의\s*[0-9]/u;

/** ASCII 숫자만이고 u32 안이면 그 값, 아니면 null(전각 숫자·너무 큰 수는 값으로 읽지 않는다). */
function asciiValue(run: string): number | null {
  if (!/^[0-9]+$/u.test(run)) return null;
  const n = Number(run);
  return n <= U32_MAX ? n : null;
}

/** 본문 모드: 계산이 준 값이면 허용하고 끝, 아니면 0~99 + 일상 단위일 때만(이어진 수·N분의 M 제외). */
export function digitsAllowedBody(
  text: string,
  start: number,
  end: number,
  allowed: ReadonlySet<number>,
): boolean {
  const n = asciiValue(text.slice(start, end));
  if (n === null) return false;
  if (allowed.has(n)) return true;
  const joined = JOINED.test(text.slice(0, start));
  const after = text.slice(end);
  const rest = after.startsWith(" ") ? after.slice(1) : after;
  const share = SHARE.test(rest);
  return (
    !joined &&
    !share &&
    n <= EVERYDAY_MAX &&
    EVERYDAY_UNITS.some((unit) => rest.startsWith(unit)) &&
    !NOT_EVERYDAY.some((not) => rest.startsWith(not))
  );
}

/** 자막 모드: ASCII 네 글자이고 허용 연도에 있을 때만. 날짜·나이·횟수는 안 된다. */
export function digitsAllowedCaption(run: string, years: ReadonlySet<number>): boolean {
  const n = asciiValue(run);
  return run.length === 4 && n !== null && years.has(n);
}

/** 고민 글에 적힌 숫자(본문 모드 허용 값에 더한다, W07). */
export function numbersIn(text: string): number[] {
  return [...text.matchAll(DIGITS)].map((m) => asciiValue(m[0])).filter((n): n is number => n !== null);
}

export function checkDigitsBody(
  text: string,
  allowedNumbers: readonly number[],
  concernText: string | null,
): Violation[] {
  const allowed = new Set([...allowedNumbers, ...(concernText ? numbersIn(concernText) : [])]);
  const bad = [...text.matchAll(DIGITS)].filter(
    (m) => !digitsAllowedBody(text, m.index, m.index + m[0].length, allowed),
  );
  if (bad.length === 0) return [];
  const quotes = firstQuotes(bad.map((m) => around(text, m.index, m.index + m[0].length)));
  const numbers = [...allowed].sort((a, b) => a - b).join(", ");
  return [
    violation(
      "W07",
      "hard",
      "digits",
      fill(MESSAGES.digitsReport, { numbers, quotes: quotes.join(" / ") }),
      quotes[0],
    ),
  ];
}

export function checkDigitsCaption(text: string, allowedYears: readonly number[]): Violation[] {
  const years = new Set(allowedYears);
  const bad = [...text.matchAll(DIGITS)].map((m) => m[0]).filter((run) => !digitsAllowedCaption(run, years));
  if (bad.length === 0) return [];
  const digits = [...new Set(bad)].sort().join(", ");
  const message =
    years.size === 0
      ? fill(MESSAGES.digitsNone, { digits })
      : fill(MESSAGES.digitsStrict, { years: [...years].sort((a, b) => a - b).join(", "), digits });
  return [violation("W07", "hard", "digits", message, bad[0])];
}
