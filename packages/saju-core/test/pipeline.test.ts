// 처음부터 끝까지: 생년월일 입력 → computeChart → 해석·운세·배역.
// 해석층 대조 테스트는 만세력 정답을 입력으로 쓰지만, 여기서는 TS 만세력이 만든 결과를 그대로 이어 붙여
// 두 층을 합친 결과가 정답과 같은지 본다. 공개 진입점(src/index.ts)만 쓴다.
import { isDeepStrictEqual } from "node:util";
import { type GoldenError, isGoldenError, readGolden, readInputs } from "@paseo/golden";
import { describe, expect, it } from "vitest";
import {
  BirthInputError,
  buildCastRow,
  buildLuck,
  buildStory,
  type CastRow,
  computeChart,
  type Luck,
  type Story,
} from "../src/index.ts";

const REFERENCE_DATE = "2026-11-28";

describe("full pipeline from birth input", () => {
  it("reproduces story, luck and cast golden for every input", () => {
    const inputs = readInputs();
    const golden = {
      story: readGolden<Story | GoldenError>("story"),
      luck: readGolden<Luck | GoldenError>("luck"),
      cast: readGolden<CastRow | GoldenError>("cast"),
    };
    const mismatches: string[] = [];
    const rejected: string[] = [];

    inputs.forEach((input, index) => {
      let chart: ReturnType<typeof computeChart>;
      try {
        chart = computeChart(input, { id: input.id, referenceDate: REFERENCE_DATE });
      } catch (error) {
        if (!(error instanceof BirthInputError)) throw error;
        rejected.push(input.id);
        if (!isGoldenError(golden.story[index])) mismatches.push(`${input.id}:rejected-but-golden-ok`);
        return;
      }
      const story = buildStory(chart, { gender: input.gender, referenceDate: REFERENCE_DATE });
      const luck = buildLuck(chart, story);
      const cast = buildCastRow(chart, story, luck);
      for (const [name, actual] of [
        ["story", story],
        ["luck", luck],
        ["cast", cast],
      ] as const) {
        if (!isDeepStrictEqual(actual, golden[name][index])) mismatches.push(`${input.id}:${name}`);
      }
    });

    expect(mismatches.slice(0, 20)).toEqual([]);
    expect(rejected).toEqual(["r1163"]);
  });
});
