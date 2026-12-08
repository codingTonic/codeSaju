import type { Db } from "@paseo/db";
import { describe, expect, it } from "vitest";
import { ReadingBudget } from "../src/ai/budget.ts";

const fakeDb = {} as Db;
const row = {
  id: "AAAAAAAAAAAAAAAAAAAAAA",
  budgetSpent: 0,
  videoBudgetSpent: 0,
  storyBudgetSpent: 0,
};

describe("ReadingBudget", () => {
  it("captures write rejections immediately without unhandledRejection and throws them on flush", async () => {
    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown) => {
      unhandled.push(reason);
    };
    process.on("unhandledRejection", onUnhandled);
    try {
      const budget = new ReadingBudget(fakeDb, row, "book", async () => {
        throw new Error("db connection lost");
      });
      expect(budget.take()).toBe(true);
      // flush()를 부르기 전에 이벤트 루프가 한 바퀴 돌아도 unhandledRejection이 나지 않아야 한다
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(unhandled).toEqual([]);
      await expect(budget.flush()).rejects.toThrow("db connection lost");
      // 한 번 던진 뒤에는 초기화된다
      await expect(budget.flush()).resolves.toBeUndefined();
    } finally {
      process.off("unhandledRejection", onUnhandled);
    }
  });

  it("stops taking once the reading is reported deleted", async () => {
    const budget = new ReadingBudget(fakeDb, row, "video", async () => null);
    expect(budget.take()).toBe(true);
    await budget.flush();
    expect(budget.readingDeleted).toBe(true);
    expect(budget.take()).toBe(false);
  });
});
