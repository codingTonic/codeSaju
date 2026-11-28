import { afterAll, describe, expect, it } from "vitest";
import { createDatabase, requireEnv } from "../src/index.ts";

const database = createDatabase(requireEnv("TEST_DATABASE_URL"), { max: 1 });
afterAll(() => database.close());

describe("database", () => {
  it("answers a ping", async () => {
    await expect(database.ping()).resolves.toBe(true);
  });

  it("requireEnv names the missing variable", () => {
    expect(() => requireEnv("PASEO_DEFINITELY_MISSING")).toThrow("PASEO_DEFINITELY_MISSING");
  });
});
