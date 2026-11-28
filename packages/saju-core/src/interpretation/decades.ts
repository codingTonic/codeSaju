// 대운 지도(10.1절)와 지금·다음·새 대운(01 문서 13.4절).
import type { Decade } from "../types.ts";
import { daysBetween } from "./dates.ts";
import { type LensContext, luckLens } from "./luck-lens.ts";
import type { Natal } from "./natal.ts";
import type { StoryDecade, When } from "./types.ts";

/** 세는나이. 대운 지도는 아흔 살 무렵까지만 보여 준다. */
export const DECADE_MAP_LAST_AGE = 90;
/** 시작 뒤 이 날수 안이면 지금 대운을 "새 대운"으로 부른다. */
const NEW_DECADE_DAYS = 730;

/** ISO 날짜 문자열 비교. now는 많아야 하나다. */
export function whenOf(decade: Pick<Decade, "startDate" | "endDate">, referenceDate: string): When {
  if (decade.endDate < referenceDate) return "past";
  return decade.startDate <= referenceDate ? "now" : "later";
}

export function buildDecadeMap(
  natal: Natal,
  context: LensContext,
  decades: readonly Decade[],
  referenceDate: string,
): StoryDecade[] {
  return decades
    .filter((decade) => decade.startAge <= DECADE_MAP_LAST_AGE)
    .map((decade) => {
      const lens = luckLens(natal, context, decade.ganzhi);
      return {
        ganZhi: decade.ganzhi,
        ganZhiKo: decade.ganzhiKo,
        startYear: Number(decade.startDate.slice(0, 4)),
        endYear: Number(decade.endDate.slice(0, 4)),
        startAge: decade.startAge,
        endAge: decade.endAge,
        transitionDate: decade.startDate,
        endDate: decade.endDate,
        readings: lens.readings,
        roles: lens.roles,
        climate: lens.climate,
        relations: lens.relations.map((relation) => relation.name),
        toneKey: lens.toneKey,
        when: whenOf(decade, referenceDate),
      };
    });
}

export interface DecadePicks {
  /** 기준일이 든 대운. 나이 제한이 없다(지도와 다르다). */
  current: Decade | null;
  next: Decade | null;
  /** 독자가 "새 대운"이라 부를 대운 */
  fresh: Decade | null;
  /** 새 대운 시작 연도부터 10개 연도 */
  freshYears: number[];
}

export function pickDecades(decades: readonly Decade[], referenceDate: string): DecadePicks {
  const current = decades.find((d) => d.startDate <= referenceDate && referenceDate <= d.endDate) ?? null;
  const next = decades.find((d) => d.startDate > referenceDate) ?? null;
  const isFresh = current !== null && daysBetween(current.startDate, referenceDate) < NEW_DECADE_DAYS;
  const fresh = isFresh ? current : (next ?? current);
  const firstYear = fresh ? Number(fresh.startDate.slice(0, 4)) : null;
  return {
    current,
    next,
    fresh,
    freshYears: firstYear === null ? [] : Array.from({ length: 10 }, (_, index) => firstYear + index),
  };
}
