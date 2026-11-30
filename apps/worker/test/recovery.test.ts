// 재시작 복구(P23): 앞선 프로세스가 잡은 채로 끝난 작업(active)을 시작할 때 실패로 돌려 재시도가 바로 돌게 한다.
// 다른 테스트와 섞이지 않게 전용 스키마(pgboss_test_recovery)를 쓴다.
import { newReadingId, requireEnv } from "@paseo/db";
import { enqueueReadingStory, ensureReadingQueues, READING_STORY_QUEUE } from "@paseo/db/queue";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createBoss } from "../src/boss.ts";
import { recoverInterruptedJobs } from "../src/jobs/recovery.ts";

const boss = createBoss(requireEnv("TEST_DATABASE_URL"), { schema: "pgboss_test_recovery" });

beforeAll(async () => {
  await boss.start();
  await ensureReadingQueues(boss);
  await boss.deleteQueuedJobs(READING_STORY_QUEUE);
});

afterAll(async () => {
  await boss.stop({ graceful: false });
});

describe("startup recovery", () => {
  it("returns jobs left active by a dead worker to the queue for one retry", async () => {
    const readingId = newReadingId();
    const id = await enqueueReadingStory(boss, readingId);
    // 죽은 작업자가 가져간 상태를 흉내 낸다(가져가기만 하고 끝내지 않음)
    const [taken] = await boss.fetch(READING_STORY_QUEUE);
    expect(taken?.id).toBe(id);
    const [before] = await boss.findJobs(READING_STORY_QUEUE, { id: id as string });
    expect(before?.state).toBe("active");

    expect(await recoverInterruptedJobs(boss, { enabled: false })).toBe(0);
    expect(await recoverInterruptedJobs(boss, { enabled: true })).toBe(1);
    const [after] = await boss.findJobs(READING_STORY_QUEUE, { id: id as string });
    expect(after?.state).toBe("retry");
    // 다시 시작하면 같은 작업을 다시 가져갈 수 있다(retryDelay가 지나면)
    expect(await recoverInterruptedJobs(boss, { enabled: true })).toBe(0);
    await boss.deleteJob(READING_STORY_QUEUE, id as string);
  });
});
