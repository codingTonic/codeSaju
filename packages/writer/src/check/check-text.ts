// 글 조각 하나(문단·자막 한 줄·행동 칸)를 W01~W16으로 검사하고 auto 규칙을 적용한다. docs/rules/03-writing.md.
// 조각마다 따로 부른다 — 이어 붙이면 \s가 문단 경계를 넘어 오탐이 난다(lexicon usage.perText).
// 자막 장면의 줄 수·길이(W12)는 checkCaptionLines가 맡는다.
import { checkEmpty } from "./captions.ts";
import { checkComputed } from "./computed.ts";
import { checkDigitsBody, checkDigitsCaption } from "./digits.ts";
import { checkEndings } from "./endings.ts";
import { checkHanja, classicGlossViolation, glossRepeatViolation, spaced, tidyText } from "./hanja.ts";
import { checkJargon } from "./jargon.ts";
import { MESSAGES, violation } from "./messages.ts";
import { preprocess } from "./normalize.ts";
import { checkCertain, checkConcernKind, checkOffLimits, checkUnsafe } from "./phrases.ts";
import { actionLines, checkRepetition, wholeAction } from "./repetition.ts";
import { checkFinanceNumber, checkHealthSymptom } from "./scope.ts";
import { checkTieNames } from "./ties.ts";
import type { CheckContext, CheckResult, CheckText, Violation } from "./types.ts";

interface Fixed {
  text: string;
  auto: Violation[];
  newGlossedTerms: string[];
}

/** auto 규칙: W16 밑줄 → 공백, 본문 모드의 W03 두 번째 풀이 삭제와 고전 이름 풀이 삭제(W02). */
function applyAutoFixes(text: string, context: CheckContext): Fixed {
  const auto: Violation[] = [];
  const respaced = spaced(text);
  if (respaced !== text) auto.push(violation("W16", "auto", "spaced-label", MESSAGES.spaced));
  if (context.mode === "caption") return { text: respaced, auto, newGlossedTerms: [] };

  const tidy = tidyText(respaced, context.glossedTerms);
  if (tidy.fixed.length > 0) auto.push(glossRepeatViolation(tidy.fixed));
  if (tidy.classics.length > 0) auto.push(classicGlossViolation(tidy.classics));
  return { text: tidy.text, auto, newGlossedTerms: tidy.kept };
}

export const checkText: CheckText = (raw: string, context: CheckContext): CheckResult => {
  const input = preprocess(raw);
  const empty = checkEmpty(input, context.place);
  if (empty.length > 0) return { text: input, violations: empty, newGlossedTerms: [], actions: [] };

  const { text, auto, newGlossedTerms } = applyAutoFixes(input, context);
  const { mode, place } = context;
  const actions = context.isAction ? wholeAction(text) : actionLines(text);

  const violations: Violation[] = [
    ...auto,
    ...(context.isTitle ? [] : checkEndings(text, place)),
    ...checkHanja(text, mode, place),
    ...checkCertain(text),
    ...checkUnsafe(text),
    ...checkOffLimits(text),
    ...(mode === "caption"
      ? checkDigitsCaption(text, context.allowedNumbers)
      : checkDigitsBody(text, context.allowedNumbers, context.concernText)),
    ...checkComputed(text, context.computed),
    ...checkTieNames(text),
    ...(mode === "body" ? checkJargon(text, place) : []),
    ...checkRepetition(actions, context.priorActions),
    ...checkConcernKind(text, context.concernKind),
    ...checkHealthSymptom(text),
    ...checkFinanceNumber(text),
  ];
  return { text, violations, newGlossedTerms, actions };
};
