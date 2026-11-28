// W08 계산값 일치: 본문이 단정한 격국·조후용신이 계산과 같은지, 근거 id가 이 풀이의 것인지.
import { bare } from "./hanja.ts";
import { fill, MESSAGES, violation } from "./messages.ts";
import { CLIMATE_SAID, STRUCTURE_SAID } from "./patterns.ts";
import type { CheckContext, Violation } from "./types.ts";

/** 근거 id 개수. lexicon `limits.basisCount` */
export const EVIDENCE_COUNT: readonly [number, number] = [1, 6];

function saidValues(pattern: RegExp, text: string): string[] {
  return [...text.matchAll(pattern)].map((m) => m[1] ?? "");
}

/** 괄호 풀이를 뺀 글에서 '격국은 ○○격', '조후용신은 병화'로 단정한 값이 계산과 다르면 hard. 계산값이 비면 보지 않는다. */
export function checkComputed(text: string, computed: CheckContext["computed"]): Violation[] {
  const plain = bare(text);
  const out: Violation[] = [];
  if (computed.structureName !== "") {
    const wrong = saidValues(STRUCTURE_SAID, plain).find((said) => said !== computed.structureName);
    if (wrong !== undefined) {
      out.push(
        violation(
          "W08",
          "hard",
          "structure-mismatch",
          fill(MESSAGES.structure, { structure: computed.structureName, said: wrong }),
          wrong,
        ),
      );
    }
  }
  if (computed.climatePrimary !== "") {
    const wrong = saidValues(CLIMATE_SAID, plain).find((said) => said !== computed.climatePrimary);
    if (wrong !== undefined) {
      out.push(
        violation(
          "W08",
          "hard",
          "climate-mismatch",
          fill(MESSAGES.climate, { primary: computed.climatePrimary, said: wrong }),
          wrong,
        ),
      );
    }
  }
  return out;
}

/**
 * 장마다 붙는 근거 id(evidenceIds): 이 풀이에 없는 id는 hard, 개수는 1~6개(B report.rs:1153-1176).
 * 응답 스키마의 enum·개수 제한과 같은 판정을 코드로 한 번 더 본다.
 */
export function checkEvidenceIds(ids: readonly string[], factIds: readonly string[]): Violation[] {
  const known = new Set(factIds);
  const out: Violation[] = [];
  for (const id of new Set(ids)) {
    if (!known.has(id))
      out.push(violation("W08", "hard", "basis-unknown", fill(MESSAGES.basisUnknown, { id }), id));
  }
  // 개수는 이 풀이에 있는 id를 중복 없이 센다(B와 같음).
  const valid = new Set(ids.filter((id) => known.has(id))).size;
  const [min, max] = EVIDENCE_COUNT;
  if (valid < min || valid > max) {
    out.push(violation("W08", "hard", "basis-count", MESSAGES.basisCount));
  }
  return out;
}
