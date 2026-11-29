// 해석층과 배역층. docs/rules/02-interpretation.md.
export * from "./cast/index.ts";
export { climateNeed } from "./climate.ts";
export { dayGanzhi, yearGanzhi } from "./dates.ts";
export { buildDecadeMap, DECADE_MAP_LAST_AGE, type DecadePicks, pickDecades, whenOf } from "./decades.ts";
export { type LensValues, lensValues, luckLensValues } from "./lens-values.ts";
export { buildLuck, luckRow } from "./luck.ts";
export {
  type LensContext,
  luckLens,
  readingOf,
  relationNames,
  TONE_STEMS,
  TONES,
  toneKeyOf,
  toneKeyOfPhrase,
} from "./luck-lens.ts";
export { type Natal, natalOf } from "./natal.ts";
export { attachParticle, objectParticle, pickParticle, withoutGloss } from "./particle.ts";
export { plainTies } from "./plain-tie.ts";
export { branchRelation, buildRelations, luckRelations, stemRelation } from "./relations.ts";
export { pickSpecialDates } from "./special-dates.ts";
export { buildStory } from "./story.ts";
export { buildForce, forceVerdict, leanOf, supportRatio, weigh } from "./strength.ts";
export { buildStructure, nameStructure, STRUCTURE_RULES } from "./structure.ts";
export {
  type EvidenceInput,
  isStrongSide,
  summaryEvidence,
  summaryPick,
  toneGroupOfKey,
  toneGroupOfPhrase,
} from "./summary.ts";
export { buildCrossing, buildSynthesis, findConflict, helperElements } from "./synthesis.ts";
export type { Category, Position } from "./tables.ts";
export { branchElement, categoryOfElement, stemElement } from "./tables.ts";
export type * from "./types.ts";
export { pickUseful, roleOfElement, rolesFor } from "./useful-god.ts";
