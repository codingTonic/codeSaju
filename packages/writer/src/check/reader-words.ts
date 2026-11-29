// W21 독자가 모르는 말(5단계 독자 피드백 뒤 추가, 03 W21). 사주를 모르는 독자가 '열 해'와 절기 이름(입동·대설·소한)을 알아듣지 못했다.
// - decade-word(hard): '열 해'(두 모드) → 본문 '10년'. 자막 모드는 '십 년'도(2026-11-29 P15 — 자막은 지금의 대운 장면에서만 '대운').
// - decade-scene(hard, 자막 모드): '대운'은 지금의 대운 장면에만(context.decade = "forbidden"인 장면 줄에서 '대운'이면 위반).
//   그 장면에 '대운'이 빠졌는지(decade-missing)는 장면 단위라 checkCaptionLines가 본다.
// - solar-term(hard, 자막 모드): 절기 이름과 '절기'라는 말 → '이번 달·다음 달·새해 첫 달'. 본문은 날짜를 먼저 쓰고 이름은 괄호 보조로 둘 수 있어 보지 않는다.
// 모두 낱말 하나를 보는 문장 안 규칙이라 2번째 시도에서 문장·장면 고치기 대상이다(P05).
import { fill, MESSAGES, quotesOf, violation } from "./messages.ts";
import { DECADE_CAPTION, DECADE_TERM_CAPTION, DECADE_WORD, SOLAR_TERM } from "./patterns.ts";
import type { CheckContext, TextMode, Violation } from "./types.ts";

function found(pattern: RegExp, text: string, code: string, message: string): Violation[] {
  const quotes = quotesOf(pattern, text);
  return quotes.length > 0
    ? [violation("W21", "hard", code, fill(message, { quotes: quotes.join(" / ") }), quotes[0])]
    : [];
}

export function checkReaderWords(text: string, mode: TextMode, decade?: CheckContext["decade"]): Violation[] {
  const out = found(DECADE_WORD, text, "decade-word", MESSAGES.decadeWord);
  if (mode === "caption") {
    out.push(...found(DECADE_CAPTION, text, "decade-word", MESSAGES.decadeCaption));
    if (decade === "forbidden")
      out.push(...found(DECADE_TERM_CAPTION, text, "decade-scene", MESSAGES.decadeScene));
    out.push(...found(SOLAR_TERM, text, "solar-term", MESSAGES.solarTerm));
  }
  return out;
}
