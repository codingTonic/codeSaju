// 정답 데이터(원본 엔진 B의 결과) 2,350건과 한 건도 빠짐없이 같은지 본다.
import { isDeepStrictEqual } from "node:util";
import { isGoldenError, readGolden, readInputs } from "@paseo/golden";
import { expect, test } from "vitest";
import { BirthInputError, type Chart, computeChart } from "../src/index.ts";

const REFERENCE_DATE = "2026-11-28";
const EXAMPLES_PER_FIELD = 5;

type Row = Chart | { id: string; error: string };

function run(input: ReturnType<typeof readInputs>[number]): Row {
  try {
    return computeChart(input, { id: input.id, referenceDate: REFERENCE_DATE });
  } catch (error) {
    if (error instanceof BirthInputError) return { id: input.id, error: error.message };
    throw error;
  }
}

/** 다른 최상위 항목 이름들(오류 여부가 다르면 "error") */
function differingFields(actual: Row, expected: Row): string[] {
  if ("error" in actual || "error" in expected) return isDeepStrictEqual(actual, expected) ? [] : ["error"];
  const keys = new Set([...Object.keys(actual), ...Object.keys(expected)]) as Set<keyof Chart>;
  return [...keys].filter((key) => !isDeepStrictEqual(actual[key], expected[key]));
}

test("computeChart가 정답 데이터 2,350건과 모두 같다", () => {
  const inputs = readInputs();
  const golden = readGolden<Row>("calendar");
  expect(inputs).toHaveLength(2350);
  expect(golden.map((row) => row.id)).toEqual(inputs.map((input) => input.id));
  expect(golden.filter(isGoldenError)).toHaveLength(1);

  const byField = new Map<string, string[]>();
  let failed = 0;
  inputs.forEach((input, index) => {
    const fields = differingFields(run(input), golden[index] as Row);
    if (fields.length > 0) failed += 1;
    for (const field of fields) byField.set(field, [...(byField.get(field) ?? []), input.id]);
  });

  const summary = [...byField]
    .sort((a, b) => b[1].length - a[1].length)
    .map(([field, ids]) => `${field}: ${ids.length}건 (${ids.slice(0, EXAMPLES_PER_FIELD).join(", ")})`);
  expect(summary, `정답과 다른 입력 ${failed}/${inputs.length}건`).toEqual([]);
});
