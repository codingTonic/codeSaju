// W12 자막 길이(새 한도: docs/content/design.md 4장 — 옛 B 값 12~40자·2~4줄을 대신한다) · W13 빈 글.
// 장면마다 줄 수, 줄당 글자 수(12~22자), 장면 합계(min(44, 초 × 6.3)자), 꼭 들어갈 낱말을 본다.
// W21 decade-scene(2026-11-29, P15): '대운'은 지금의 대운 장면(caption.decade = "required")에만 쓰고 그 장면에는 꼭 넣는다.
// 첫 장면(훅, 제목 겸용)은 1줄 ≤22자, 맺음(오늘의 작은 의식)은 ≤31자 — 모두 @paseo/content의 ScenePlan.caption에 들어 있다.
import type { CaptionRule } from "@paseo/content";
import { fill, MESSAGES, quotesOf, violation } from "./messages.ts";
import { charCount, preprocess } from "./normalize.ts";
import { DECADE_TERM_CAPTION, has } from "./patterns.ts";
import type { Violation } from "./types.ts";

/** 빈 글(W13). 앞뒤 공백을 자른 뒤 비면 hard. */
export function checkEmpty(text: string, place?: string): Violation[] {
  return text.trim() === ""
    ? [violation("W13", "hard", "empty-field", fill(MESSAGES.empty, { key: place ?? "글" }))]
    : [];
}

/** 장면 하나의 자막 줄. `scene`은 ScenePlan 그대로 넘겨도 된다(id·caption만 읽음). */
export function checkCaptionLines(
  lines: readonly string[],
  scene: { readonly id: string; readonly caption: CaptionRule },
): Violation[] {
  const { id, caption } = scene;
  const kept = lines.map(preprocess).filter((line) => line !== "");
  if (kept.length === 0) return checkEmpty("", `${id} 장면 자막`);

  const out: Violation[] = [];
  const [minLines, maxLines] = caption.lines;
  if (kept.length < minLines || kept.length > maxLines) {
    out.push(
      violation(
        "W12",
        "hard",
        "line-count",
        fill(MESSAGES.lineCount, { id, min: minLines, max: maxLines, n: kept.length }),
      ),
    );
  }
  const [minChars, maxChars] = caption.lineChars;
  kept.forEach((line, index) => {
    const n = charCount(line);
    if (n < minChars || n > maxChars) {
      out.push(
        violation(
          "W12",
          "hard",
          "length",
          fill(MESSAGES.lineLength, { id, i: index + 1, n, min: minChars, max: maxChars }),
          line,
        ),
      );
    }
  });
  const total = kept.reduce((sum, line) => sum + charCount(line), 0);
  if (total > caption.maxChars) {
    out.push(
      violation(
        "W12",
        "hard",
        "length",
        fill(MESSAGES.tooLong, { key: `${id} 장면 자막`, n: total, limit: caption.maxChars }),
      ),
    );
  }
  const joined = kept.join(" ");
  const missing = caption.mustInclude.filter((word) => !joined.includes(word));
  if (missing.length > 0) {
    out.push(
      violation("W12", "hard", "must-include", fill(MESSAGES.mustInclude, { id, words: missing.join(", ") })),
    );
  }
  if (caption.decade === "required" && !has(DECADE_TERM_CAPTION, joined)) {
    out.push(violation("W21", "hard", "decade-missing", fill(MESSAGES.decadeMissing, { id })));
  }
  if (caption.decade === "forbidden" && has(DECADE_TERM_CAPTION, joined)) {
    const quotes = quotesOf(DECADE_TERM_CAPTION, joined);
    out.push(
      violation(
        "W21",
        "hard",
        "decade-scene",
        fill(MESSAGES.decadeScene, { quotes: quotes.join(" / ") }),
        quotes[0],
      ),
    );
  }
  return out;
}
