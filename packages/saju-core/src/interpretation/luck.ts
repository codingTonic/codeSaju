// 대운 지도 밖의 운 값(luck.jsonl 한 줄): 지금·다음·새 대운, 연간 전망, 월운 12칸, 무료 요약 선택.
import type { Chart, Decade } from "../types.ts";
import { yearGanzhi } from "./dates.ts";
import { pickDecades } from "./decades.ts";
import { luckLens } from "./luck-lens.ts";
import { natalOf } from "./natal.ts";
import { summaryPick } from "./summary.ts";
import type { Position } from "./tables.ts";
import type { DecadeRef, Luck, LuckLens, LuckRow, Story } from "./types.ts";

export function luckRow(ganZhi: string, lens: LuckLens): LuckRow {
  return {
    ganZhi,
    readings: lens.readings,
    roles: lens.roles,
    climate: lens.climate,
    relations: lens.relations.map((relation) => ({ name: relation.name, with: relation.with })),
    toneKey: lens.toneKey,
  };
}

/**
 * `story`는 같은 차트로 만든 `buildStory` 결과다(렌즈와 기준일을 거기서 읽는다).
 * 세운 연도와 월운 구간은 차트가 기준일로 계산해 둔 것을 쓴다.
 */
export function buildLuck(chart: Chart, story: Story): Luck {
  const natal = natalOf(chart);
  const read = (ganzhi: string) => luckLens(natal, story, ganzhi);
  const decadeRef = (decade: Decade | null): DecadeRef | null =>
    decade && {
      ganZhi: decade.ganzhi,
      transitionDate: decade.startDate,
      endDate: decade.endDate,
      startAge: decade.startAge,
      toneKey: read(decade.ganzhi).toneKey,
    };
  const picks = pickDecades(chart.luck.decades, story.referenceDate);
  const current = decadeRef(picks.current);

  const annualYear = chart.annual[0]?.year;
  if (annualYear === undefined) throw new RangeError(`${chart.id}: the chart has no annual flow`);
  const years = new Set([
    ...Array.from({ length: 10 }, (_, index) => annualYear + index),
    ...picks.freshYears,
  ]);

  const uncertainPillars: Position[] = [];
  if (chart.pillars.year.estimated) uncertainPillars.push("year");
  if (chart.pillars.month.estimated) uncertainPillars.push("month");

  return {
    id: chart.id,
    elementCountsEstimated: uncertainPillars.length > 0,
    uncertainPillars,
    currentDecade: current,
    nextDecade: decadeRef(picks.next),
    newDecade: decadeRef(picks.fresh),
    newDecadeYears: picks.freshYears,
    annualYear,
    annualOutlook: [...years]
      .sort((a, b) => a - b)
      .map((year) => {
        const ganZhi = yearGanzhi(year);
        return { year, ...luckRow(ganZhi, read(ganZhi)) };
      }),
    monthly: chart.monthly.map((month) => ({
      start: month.start.name,
      startDate: month.start.datetime.slice(0, 10),
      ...luckRow(month.ganzhi, read(month.ganzhi)),
    })),
    summaryPick: summaryPick(story.force.side, current?.toneKey ?? null),
  };
}
