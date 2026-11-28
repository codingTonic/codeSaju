import { requireEnv } from "@paseo/db";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createBoss } from "../src/boss.ts";

const boss = createBoss(requireEnv("TEST_DATABASE_URL"));
const queue = `test.roundtrip.${process.pid}`;

beforeAll(async () => {
  await boss.start();
  await boss.createQueue(queue);
});

afterAll(async () => {
  await boss.deleteQueue(queue);
  await boss.stop({ graceful: false });
});

describe("job queue", () => {
  it("delivers a sent job to a worker", async () => {
    const received = new Promise<{ value: number }>((resolve) => {
      void boss.work<{ value: number }>(queue, { pollingIntervalSeconds: 0.5 }, async ([job]) => {
        if (job) resolve(job.data);
      });
    });
    const id = await boss.send(queue, { value: 42 });
    expect(id).toBeTruthy();
    await expect(received).resolves.toEqual({ value: 42 });
  });
});
