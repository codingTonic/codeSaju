// 영상 배역. 02 문서 b1·b2절. 입력은 buildStory 결과지만, 원본처럼 빠진 값이 있어도 던지지 않고 null을 낸다.
import type { Element } from "../../types.ts";
import { controlledBy, generatedBy, isElement } from "../tables.ts";
import { type Helper, helperFor } from "./helper.ts";
import { asInteger, asString, get } from "./json.ts";

/** 일간(한글 읽기) → 그려지는 캐릭터 */
const CHARACTERS: Record<string, string> = {
  갑: "큰 나무",
  을: "풀꽃",
  병: "해",
  정: "등불",
  무: "산",
  기: "밭",
  경: "쇳덩이",
  신: "보석",
  임: "큰 강",
  계: "이슬",
};
const ELEMENT_WORDS: Record<Element, string> = { 목: "나무", 화: "불", 토: "흙", 금: "쇠", 수: "물" };
const BURDEN_TONES = ["burden", "lean_burden"];
const SUPPORT_TONES = ["support", "lean_support"];

export interface CastDecade {
  ganZhiKo: string;
  startYear: number;
  endYear: number;
  startAge: number;
  endAge: number;
}

export interface Cast {
  stem: string;
  stemKo: string;
  character: string;
  element: Element;
  season: string;
  seasonLabel: string;
  /** [나와 같은 오행, 나를 낳는 오행] */
  companions: [Element, Element];
  /** 나를 누르는 오행 */
  burden: Element;
  meeting: Element;
  hardship: CastDecade | null;
  peace: CastDecade | null;
  now: CastDecade | null;
  helper: Helper | null;
  /** 리포트 영상에서만, 비어 있지 않을 때만 */
  windows?: string[];
}

/** 오행 낱말(나무·불·흙·쇠·물). 오행이 아니면 받은 값 그대로. */
export function elementWord(element: string): string {
  return isElement(element) ? ELEMENT_WORDS[element] : element;
}

/** 고른 대운에 읽기가 비었거나 숫자가 정수가 아니면 null(다음 후보로 넘어가지 않는다). */
function castDecade(decade: unknown): CastDecade | null {
  const ganZhiKo = asString(get(decade, "ganZhiKo"));
  const startYear = asInteger(get(decade, "startYear"));
  const endYear = asInteger(get(decade, "endYear"));
  const startAge = asInteger(get(decade, "startAge"));
  const endAge = asInteger(get(decade, "endAge"));
  if (!ganZhiKo || startYear === null || endYear === null || startAge === null || endAge === null)
    return null;
  return { ganZhiKo, startYear, endYear, startAge, endAge };
}

export function buildCast(story: unknown): Cast | null {
  const day = get(story, "dayMaster");
  const stemKo = asString(get(day, "stemKo"));
  const character = stemKo === null ? undefined : CHARACTERS[stemKo];
  const me = get(day, "element");
  if (stemKo === null || character === undefined || !isElement(me)) return null;

  // 만날 오행: 세 렌즈가 함께 찾는 첫 오행, 없으면 억부 용신
  const agree = get(get(story, "crossing"), "agree");
  const agreed: unknown = Array.isArray(agree) ? agree[0] : undefined;
  const useful = get(get(get(story, "force"), "useful"), "element");
  const meeting = isElement(agreed) ? agreed : isElement(useful) ? useful : null;
  if (meeting === null) return null;

  const season = get(story, "season");
  const seasonName = asString(get(season, "season"));
  if (!seasonName) return null;

  const listed = get(story, "decades");
  const decades: unknown[] = Array.isArray(listed) ? listed : [];
  const is = (decade: unknown, key: string, wanted: readonly string[]) => {
    const value = asString(get(decade, key));
    return value !== null && wanted.includes(value);
  };
  const first = (tones: readonly string[], when: readonly string[]) => {
    const found =
      decades.find((d) => is(d, "toneKey", tones) && is(d, "when", when)) ??
      decades.find((d) => is(d, "toneKey", tones));
    return found === undefined ? null : castDecade(found);
  };
  const nowRow = decades.find((d) => is(d, "when", ["now"]));

  // 태어난 해 = 첫 대운의 시작 연도 − 세는나이 + 1
  const startYear = asInteger(get(decades[0], "startYear"));
  const startAge = asInteger(get(decades[0], "startAge"));
  const birthYear = startYear !== null && startAge !== null ? startYear - startAge + 1 : null;

  return {
    stem: asString(get(day, "stem")) ?? "",
    stemKo,
    character,
    element: me,
    season: seasonName,
    seasonLabel: asString(get(season, "label")) ?? "",
    companions: [me, generatedBy(me)],
    burden: controlledBy(me),
    meeting,
    hardship: first(BURDEN_TONES, ["past", "now"]),
    peace: first(SUPPORT_TONES, ["now", "later"]),
    now: nowRow === undefined ? null : castDecade(nowRow),
    helper: birthYear === null ? null : helperFor(meeting, birthYear),
  };
}

/** 리포트 배역 = 배역 + 세 문. windows는 비어 있지 않을 때만 맨 끝에 붙는다. */
export function withWindows(cast: Cast, windows: readonly string[]): Cast {
  const { windows: _dropped, ...rest } = cast;
  return windows.length > 0 ? { ...rest, windows: [...windows] } : rest;
}
