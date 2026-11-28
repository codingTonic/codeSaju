import { afterAll, beforeAll, describe, expect, it } from "vitest";

beforeAll(() => {
  // 테스트는 개발 DB가 아니라 테스트 DB에 붙는다.
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
});

afterAll(async () => {
  const { getDatabase } = await import("@/lib/database");
  await getDatabase().close();
});

describe("GET /api/health", () => {
  it("reports ok when the database answers", async () => {
    const { GET } = await import("@/app/api/health/route");
    const response = await GET();
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ status: "ok", database: "ok" });
  });
});
