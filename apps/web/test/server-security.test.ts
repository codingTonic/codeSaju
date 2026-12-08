import { describe, expect, it } from "vitest";
import { configWarnings } from "@/lib/server/config";
import { HSTS_HEADER, securityHeaders } from "@/lib/server/security-headers";

describe("production security config & headers", () => {
  it("warns in production when IP_HASH_SECRET is missing or TRUST_PROXY is off", () => {
    expect(configWarnings({ NODE_ENV: "development" })).toEqual([]);
    expect(configWarnings({ NODE_ENV: "production", WRITER_PROVIDER: "fake" })).toEqual([]);
    expect(configWarnings({ NODE_ENV: "production" })).toHaveLength(2);
    expect(configWarnings({ NODE_ENV: "production", IP_HASH_SECRET: "secret", TRUST_PROXY: "true" })).toEqual(
      [],
    );
  });

  it("includes HSTS only in production", () => {
    expect(securityHeaders(false)).not.toContainEqual(HSTS_HEADER);
    expect(securityHeaders(true)).toContainEqual(HSTS_HEADER);
  });
});
