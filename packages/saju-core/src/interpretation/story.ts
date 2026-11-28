// 원국 하나의 해석 결과(story.jsonl 한 줄). 02 문서 11절과 "정답 데이터 형식".
import type { Chart } from "../types.ts";
import { buildSeason } from "./climate.ts";
import { buildDecadeMap } from "./decades.ts";
import { buildEncyclopedia } from "./encyclopedia.ts";
import { natalOf } from "./natal.ts";
import { buildRelations } from "./relations.ts";
import { buildSkeleton } from "./skeleton.ts";
import { pickSpecialDates } from "./special-dates.ts";
import { buildForce } from "./strength.ts";
import { buildStructure } from "./structure.ts";
import { buildCrossing, buildSynthesis } from "./synthesis.ts";
import { branchElement, isYangStem, mainStem, stemReading, tenGod } from "./tables.ts";
import type { InterpretOptions, Story } from "./types.ts";

/**
 * 다섯 고전 렌즈, 강약·용신, 격국, 갈림길, 대운 지도, 추천일.
 * 순수 함수다: 기준일은 `options.referenceDate`로만 받는다.
 */
export function buildStory(chart: Chart, options: InterpretOptions): Story {
  const natal = natalOf(chart);
  const relations = buildRelations(natal);
  const force = buildForce(natal);
  const season = buildSeason(natal);
  const structure = buildStructure(natal, relations);
  const synthesis = buildSynthesis(natal.dayElement, force, season, structure);
  const stemKo = stemReading(natal.dayStem);
  const monthMain = mainStem(natal.monthBranch);
  return {
    id: chart.id,
    referenceDate: options.referenceDate,
    timeKnown: chart.timeKnown,
    scope: natal.positions.length === 4 ? "여덟 글자 기준" : "시주를 뺀 여섯 글자 기준",
    dayMaster: {
      stem: natal.dayStem,
      stemKo,
      element: natal.dayElement,
      polarity: isYangStem(natal.dayStem) ? "양" : "음",
      label: `${stemKo}${natal.dayElement} 일간`,
    },
    monthCommand: {
      branch: natal.monthBranch,
      element: branchElement(natal.monthBranch),
      mainStem: monthMain,
      mainTenGod: tenGod(natal.dayStem, monthMain),
    },
    season,
    force,
    structure,
    skeleton: buildSkeleton(natal, options.gender),
    encyclopedia: buildEncyclopedia(natal),
    relations,
    synthesis,
    crossing: buildCrossing(force, season, synthesis),
    decades: buildDecadeMap(natal, { force, season, structure }, chart.luck.decades, options.referenceDate),
    specialDates: pickSpecialDates(natal.dayStem, options.referenceDate),
  };
}
