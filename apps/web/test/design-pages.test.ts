import { describe, expect, it } from "vitest";
import { designPagesEnabled } from "@/lib/server/design-pages";

describe("design pages gate", () => {
  it("opens in development and test, and in production only with ENABLE_DESIGN_PAGES=1", () => {
    expect(designPagesEnabled({ NODE_ENV: "development" })).toBe(true);
    expect(designPagesEnabled({ NODE_ENV: "test" })).toBe(true);
    expect(designPagesEnabled({ NODE_ENV: "production" })).toBe(false);
    expect(designPagesEnabled({ NODE_ENV: "production", ENABLE_DESIGN_PAGES: "true" })).toBe(false);
    expect(designPagesEnabled({ NODE_ENV: "production", ENABLE_DESIGN_PAGES: "1" })).toBe(true);
  });
});
