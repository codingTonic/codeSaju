// 리포트 영상의 세 문(월운 앞 세 칸의 시작 절기). 02 문서 b4절.
import { asString, get, isObject } from "./json.ts";

export const WINDOW_COUNT = 3;

/** 월운 한 칸에서 세 문이 보는 값. 원본처럼 형식을 믿지 않고 읽는다. */
export interface WindowItem {
  start?: { name?: unknown; date?: unknown } | null;
  end?: { date?: unknown } | null;
  lens?: unknown;
}

const YMD = /^(\d{4})-(\d{2})-(\d{2})$/;

/** `YYYY-MM-DD`(하이픈, ASCII 숫자)이고 달력에 있는 날짜만 인정한다. */
export function isYmd(value: unknown): value is string {
  const match = typeof value === "string" ? YMD.exec(value) : null;
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(2000, month - 1, day));
  date.setUTCFullYear(year);
  return year >= 1 && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** 시작·끝 절입 날짜가 있고 렌즈가 붙은 칸의 시작 절기 이름. 이름이 문자열이 아니면 "". 아니면 null. */
function windowName(item: unknown): string | null {
  const start = get(item, "start");
  if (!isYmd(get(start, "date")) || !isYmd(get(get(item, "end"), "date"))) return null;
  if (!isObject(get(item, "lens"))) return null;
  return asString(get(start, "name")) ?? "";
}

/**
 * 저장된 월운 앞에서부터 조건에 맞는 세 칸의 시작 절기 이름.
 * 셋을 못 채우면 저장분을 버리고 `recompute`(기준일로 월운 세 칸을 다시 계산해 렌즈를 붙인 것)를 같은 조건으로
 * 거른다 — 이때는 셋보다 적을 수 있다. 다시 계산할 수 없으면(`recompute` 없음) 빈 목록.
 */
export function reportWindows(
  stored: readonly unknown[] | null | undefined,
  recompute?: () => readonly unknown[] | null,
): string[] {
  const names = (items: readonly unknown[]) =>
    items.map(windowName).filter((name): name is string => name !== null);
  const kept = names(stored ?? []).slice(0, WINDOW_COUNT);
  if (kept.length === WINDOW_COUNT) return kept;
  return names(recompute?.() ?? []);
}
