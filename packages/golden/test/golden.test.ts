import { describe, expect, it } from "vitest";
import { type GoldenName, isGoldenError, readGolden, readInputs } from "../src/index.ts";

const inputs = readInputs();
const ids = inputs.map((input) => input.id);

describe("golden fixtures", () => {
  it("has 2350 inputs with unique ids", () => {
    expect(inputs).toHaveLength(2350);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each<GoldenName>(["calendar", "story", "luck", "cast"])(
    "%s rows line up with inputs by id and order",
    (name) => {
      const rows = readGolden<{ id: string }>(name);
      expect(rows.map((row) => row.id)).toEqual(ids);
    },
  );

  it("records exactly one engine rejection in story (Korean calendar has no leap 4th month in 2012)", () => {
    const errors = readGolden("story").filter(isGoldenError);
    expect(errors.map((row) => row.id)).toEqual(["r1163"]);
  });

  it("parses every writing case", () => {
    expect(readGolden("writing-cases").length).toBeGreaterThan(0);
  });
});
