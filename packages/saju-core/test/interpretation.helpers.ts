// 정답 대조 테스트가 함께 쓰는 것: 정답 읽기, 줄 단위 비교, 실패 요약.
import { isDeepStrictEqual } from "node:util";
import { type GoldenError, type GoldenInput, isGoldenError, readGolden, readInputs } from "@paseo/golden";
import {
  buildCastRow,
  buildLuck,
  buildStory,
  type CastRow,
  type Luck,
  type Story,
} from "../src/interpretation/index.ts";
import type { Chart } from "../src/types.ts";

export const REFERENCE_DATE = "2026-11-28";

export interface GoldenCase {
  input: GoldenInput;
  /** 만세력 정답 한 줄. 엔진이 거부한 입력이면 null. */
  chart: Chart | null;
}

let cases: GoldenCase[] | undefined;

/** 입력 2,350건과 그 만세력 정답(해석층의 입력). */
export function goldenCases(): GoldenCase[] {
  if (cases) return cases;
  const charts = readGolden<Chart | GoldenError>("calendar");
  cases = readInputs().map((input, index) => {
    const row = charts[index];
    if (row === undefined || row.id !== input.id)
      throw new Error(`calendar golden is out of step at ${input.id}`);
    return { input, chart: isGoldenError(row) ? null : row };
  });
  return cases;
}

export interface Built {
  story: Story;
  luck: Luck;
  cast: CastRow;
}

const built = new Map<string, Built>();

export function build(input: GoldenInput, chart: Chart): Built {
  let result = built.get(chart.id);
  if (!result) {
    const story = buildStory(chart, { gender: input.gender, referenceDate: REFERENCE_DATE });
    const luck = buildLuck(chart, story);
    result = { story, luck, cast: buildCastRow(chart, story, luck) };
    built.set(chart.id, result);
  }
  return result;
}

export interface Comparison {
  compared: number;
  skipped: string[];
  /** 최상위 필드 → 어긋난 id들 */
  mismatches: Map<string, string[]>;
}

/**
 * 정답 파일을 한 줄씩 깊은 비교한다. 만세력 정답이 {id, error}인 입력은 해석 정답도 {id, error}여야 하고,
 * 그 줄은 건너뛴다.
 */
export function compareWithGolden<T extends { id: string }>(
  name: "story" | "luck" | "cast",
  pick: (built: Built) => T,
): Comparison {
  const golden = readGolden<T | GoldenError>(name);
  const result: Comparison = { compared: 0, skipped: [], mismatches: new Map() };
  const miss = (field: string, id: string) => {
    result.mismatches.set(field, [...(result.mismatches.get(field) ?? []), id]);
  };
  goldenCases().forEach(({ input, chart }, index) => {
    const expected = golden[index];
    if (expected === undefined || expected.id !== input.id)
      throw new Error(`${name} golden is out of step at ${input.id}`);
    if (chart === null || isGoldenError(expected)) {
      // 한쪽만 오류면 두 정답 파일이 서로 맞지 않는 것
      if (chart !== null || !isGoldenError(expected)) miss("(error row)", input.id);
      else result.skipped.push(input.id);
      return;
    }
    result.compared += 1;
    const actual = pick(build(input, chart)) as Record<string, unknown>;
    const want = expected as Record<string, unknown>;
    for (const field of new Set([...Object.keys(want), ...Object.keys(actual)])) {
      if (!isDeepStrictEqual(actual[field], want[field])) miss(field, input.id);
    }
  });
  return result;
}

/** 어긋난 필드별 건수와 앞쪽 id 몇 개. 모두 맞으면 빈 문자열. */
export function summarize(name: string, comparison: Comparison): string {
  if (comparison.mismatches.size === 0) return "";
  const lines = [...comparison.mismatches]
    .sort((a, b) => b[1].length - a[1].length)
    .map(
      ([field, ids]) =>
        `  ${field}: ${ids.length} (${ids.slice(0, 5).join(", ")}${ids.length > 5 ? ", …" : ""})`,
    );
  const rows = new Set([...comparison.mismatches.values()].flat()).size;
  return [`${name}: ${rows} of ${comparison.compared} rows differ from golden`, ...lines].join("\n");
}
