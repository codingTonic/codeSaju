// 생성기 테스트 공용: 가짜 검사기(실제 검사기 대신), 스키마를 보고 맞는 JSON을 만드는 가짜 응답, 정답 입력 풀이.
import { computeReading, type FullReading, type Storyboard } from "@paseo/content";
import { type GoldenInput, readInputs } from "@paseo/golden";
import type { CheckContext, CheckResult, CheckText, Violation } from "../src/check/types.ts";
import type { FakeReply, GenerateJsonRequest, JsonSchema } from "../src/generate/index.ts";

export const REFERENCE_DATE = "2026-11-28";

export function goldenInput(index: number): GoldenInput {
  const input = readInputs()[index];
  if (!input) throw new Error(`no golden input ${index}`);
  return input;
}

export function goldenReading(index: number): { input: GoldenInput; reading: FullReading } {
  const input = goldenInput(index);
  return { input, reading: computeReading(input, REFERENCE_DATE, input.id) };
}

export interface CheckCall {
  text: string;
  context: CheckContext;
}

/**
 * 가짜 검사기: '반드시'(W04 hard)·'점수'(W06 hard) → 위반, '사주_요약' → auto 수정(W16),
 * '말 같아요'(soft), `한글(漢字)` 괄호 풀이를 새 용어로, '- '로 시작하는 줄을 행동으로 돌려준다.
 */
export function fakeCheck(calls: CheckCall[] = []): CheckText {
  return (text, context): CheckResult => {
    calls.push({ text, context });
    const violations: Violation[] = [];
    if (text.includes("반드시")) {
      violations.push({
        rule: "W04",
        severity: "hard",
        code: "certain-word",
        message: "‘반드시’ 같은 단정어를 빼고 다시 써 주세요.",
        excerpt: "반드시",
      });
    }
    if (text.includes("점수")) {
      violations.push({
        rule: "W06",
        severity: "hard",
        code: "off-limits",
        message: "점수 표현을 빼 주세요.",
      });
    }
    if (text.includes("말 같아요")) {
      violations.push({ rule: "W11", severity: "soft", code: "vague", message: "막연한 말" });
    }
    const newGlossedTerms = [...text.matchAll(/([가-힣]+)\(\p{Script=Han}+\)/gu)]
      .map((m) => m[1] ?? "")
      .filter((term) => term !== "" && !context.glossedTerms.includes(term));
    const actions = text
      .split("\n")
      .filter((line) => line.startsWith("- "))
      .map((line) => line.slice(2));
    return { text: text.replaceAll("사주_요약", "사주 요약"), violations, newGlossedTerms, actions };
  };
}

const PARAGRAPH_SENTENCE = "오늘의 흐름을 천천히 살펴보면서 내게 맞는 속도를 골라 봐요. ";

/** 공백 포함 n자 안팎의 문단 */
export function paragraph(chars: number, seed = ""): string {
  let text = seed;
  while ([...text].length < chars) text += PARAGRAPH_SENTENCE;
  return text.trim();
}

/** 장별 문단 합계 겨냥(하한과 상한(권장 최대 × 1.3) 사이, 권장 범위 안). 문단 넷으로 나눈다. */
const CHAPTER_CHARS: Record<string, number> = {
  intro: 400,
  question: 1300,
  months: 1000,
  years: 800,
  theme: 900,
  "contrast-life": 1100,
  "contrast-times": 900,
  "new-decade": 900,
  classics: 900,
  ritual: 450,
};

type Override = (path: string[], value: unknown) => unknown;

function fill(schema: JsonSchema, path: string[], index: number, override: Override | undefined): unknown {
  let value: unknown;
  const enumValues = schema.enum as unknown[] | undefined;
  if (enumValues) {
    value = enumValues[index % enumValues.length];
  } else if (schema.type === "object") {
    const props = (schema.properties ?? {}) as Record<string, JsonSchema>;
    const required = (schema.required ?? Object.keys(props)) as string[];
    // 배열 칸의 순번을 이어받아 enum 칸(절기·연도)이 항목마다 다른 값을 고르게 한다.
    value = Object.fromEntries(
      required.map((key) => [key, fill(props[key] ?? {}, [...path, key], index, override)]),
    );
  } else if (schema.type === "array") {
    const count = (schema.minItems as number | undefined) ?? 1;
    const items = (schema.items ?? {}) as JsonSchema;
    const key = path.at(-1);
    const n = key === "paragraphs" ? 4 : count;
    value = Array.from({ length: n }, (_, i) => fill(items, [...path, String(i)], i, override));
  } else if (schema.type === "string") {
    const key = path.at(-2) === "paragraphs" ? "paragraphs" : path.at(-1);
    value =
      key === "paragraphs"
        ? paragraph(
            Math.round((CHAPTER_CHARS[path[0] ?? ""] ?? 1280) / 4),
            `${path[0]} 장 ${path.at(-1)}번째 문단이에요. `,
          )
        : `${path.join(" ")} 칸에 맞춰 작은 일 하나를 해 봐요.`;
  } else if (schema.type === "number" || schema.type === "integer") {
    value = 0;
  }
  return override ? override(path, value) : value;
}

/** 요청의 JSON Schema를 보고 계약에 맞는 응답을 만든다(문단 합계는 장마다 하한과 상한 사이). override로 일부만 바꾼다. */
export function autoReply(override?: Override): FakeReply {
  return (request: GenerateJsonRequest) => ({ json: fill(request.schema, [], 0, override) });
}

/** 장면 계획에 맞는 자막 응답(줄당 12~22자, 꼭 넣을 낱말 포함). */
export function videoReply(
  board: Storyboard,
  override?: (id: string, lines: string[]) => string[],
): FakeReply {
  return {
    json: {
      scenes: board.scenes.map((scene) => {
        // 지금의 대운 장면은 '대운'도 꼭 넣는다(W21 decade-scene).
        const words =
          scene.caption.decade === "required"
            ? [...scene.caption.mustInclude, "대운"]
            : scene.caption.mustInclude;
        // 꼭 넣을 말이 여럿이면 두 개씩 한 줄로 나눠 줄 길이를 지킨다.
        const lines =
          words.length <= 1
            ? [`오늘도 ${words[0] ? `${words[0]} ` : ""}흐름을 따라가요`]
            : Array.from({ length: Math.ceil(words.length / 2) }, (_, i) => {
                const pair = words.slice(i * 2, i * 2 + 2).join("·");
                return `${pair}의 흐름을 따라가요`;
              });
        return { id: scene.id, lines: override ? override(scene.id, lines) : lines };
      }),
    },
  };
}

/** 요청에서 장 id 목록(응답 JSON의 최상위 키) */
export function requestedChapters(request: GenerateJsonRequest): string[] {
  return Object.keys((request.schema.properties ?? {}) as Record<string, unknown>);
}
