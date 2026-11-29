// W21 독자가 모르는 말(5단계 독자 피드백 뒤 추가, 03 W21). 사주를 모르는 독자가 '열 해'와 절기 이름(입동·대설·소한)을 알아듣지 못했다.
// - decade-word(hard, 두 모드): '열 해' → 본문 '10년', 자막 '십 년'.
// - solar-term(hard, 자막 모드): 절기 이름과 '절기'라는 말 → '이번 달·다음 달·새해 첫 달'. 본문은 날짜를 먼저 쓰고 이름은 괄호 보조로 둘 수 있어 보지 않는다.
// 둘 다 낱말 하나를 보는 문장 안 규칙이라 2번째 시도에서 문장·장면 고치기 대상이다(P05).
import { fill, MESSAGES, quotesOf, violation } from "./messages.ts";
import { DECADE_WORD, SOLAR_TERM } from "./patterns.ts";
import type { TextMode, Violation } from "./types.ts";

export function checkReaderWords(text: string, mode: TextMode): Violation[] {
  const out: Violation[] = [];
  const decade = quotesOf(DECADE_WORD, text);
  if (decade.length > 0) {
    out.push(
      violation(
        "W21",
        "hard",
        "decade-word",
        fill(MESSAGES.decadeWord, { quotes: decade.join(" / ") }),
        decade[0],
      ),
    );
  }
  if (mode === "caption") {
    const terms = quotesOf(SOLAR_TERM, text);
    if (terms.length > 0) {
      out.push(
        violation(
          "W21",
          "hard",
          "solar-term",
          fill(MESSAGES.solarTerm, { quotes: terms.join(" / ") }),
          terms[0],
        ),
      );
    }
  }
  return out;
}
