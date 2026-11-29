// 글쓰기 검사기. 규칙: docs/rules/03-writing.md (W01~W16, W18~W21), 사전: fixtures/golden/writing-lexicon.json.
// 쓰는 법:
// - 글 조각마다 checkText(문단·자막 한 줄·행동 칸). 결과의 newGlossedTerms·actions를 다음 호출의 glossedTerms·priorActions에 더한다.
// - 숏폼 장면마다 checkCaptionLines(lines, scenePlan)로 줄 수·길이·필수 낱말(W12), 줄마다 checkText(mode: "caption").
// - 장의 근거 id는 checkEvidenceIds(ids, factIds)(W08).
// - 응답 전체를 한 번에 정리할 때는 tidyGlosses(W03 auto), 영상 자막 겸용 한 줄은 stripGlosses.
export { checkCaptionLines, checkEmpty } from "./captions.ts";
export { checkText } from "./check-text.ts";
export { checkComputed, checkEvidenceIds, EVIDENCE_COUNT } from "./computed.ts";
export {
  checkDigitsBody,
  checkDigitsCaption,
  digitsAllowedBody,
  digitsAllowedCaption,
  numbersIn,
} from "./digits.ts";
export { checkEndings, formalSentences } from "./endings.ts";
export {
  bare,
  CLASSICS,
  checkHanja,
  glossedTermsIn,
  spaced,
  stripGlosses,
  tidyGlosses,
  tidyText,
} from "./hanja.ts";
export { checkJargon, JARGON_PER_PARAGRAPH, jargonIn } from "./jargon.ts";
export { MESSAGES } from "./messages.ts";
export { charCount, preprocess, sentences } from "./normalize.ts";
export { checkCertain, checkConcernKind, checkOffLimits, checkUnsafe } from "./phrases.ts";
export { checkComingYear, checkReaderWords } from "./reader-words.ts";
export {
  ACTION_MIN_CHARS,
  actionLines,
  checkRepetition,
  normalizeAction,
  REPEAT_RATIO,
  repeatedActions,
  wholeAction,
} from "./repetition.ts";
export { checkFinanceNumber, checkHealthSymptom } from "./scope.ts";
export { sequenceRatio } from "./sequence-matcher.ts";
export {
  checkAbstractWords,
  checkGeneralLaw,
  checkGiDensity,
  checkPlainJargon,
  checkRepeatedPhrase,
  checkSimilarSentences,
  checkTwoSided,
  collapseSpaces,
  comparableSentences,
  SIMILAR_MIN_CHARS,
  SIMILAR_RATIO,
} from "./style.ts";
export { checkTieNames, PUNISH_HARM_NAMES, tieNamesIn } from "./ties.ts";
export * from "./types.ts";
