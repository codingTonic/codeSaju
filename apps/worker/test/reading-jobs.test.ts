// reading.video · reading.book 작업 함수를 실제 DB(TEST_DATABASE_URL)와 대본 공급자(실제 글쓰기 검사 통과)로 돌린다.
// 렌더는 넣은 입력만 기록한다(실제 렌더는 pipeline.test.ts·video-render.test.ts).
import { CONCERN_LABELS } from "@paseo/content";
import {
  createDatabase,
  deleteReading,
  getReading,
  insertReading,
  READING_BUDGET_LIMIT,
  type ReadingRow,
  requireEnv,
  VIDEO_BUDGET_LIMIT,
} from "@paseo/db";
import { migrate } from "@paseo/db/migrate";
import { FakeProvider, type FakeReply, type Provider, ProviderError, READING_BUDGET } from "@paseo/writer";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { ProviderFactory } from "../src/ai/provider.ts";
import { scriptedProvider } from "../src/ai/scripted.ts";
import { JOB_MESSAGES } from "../src/jobs/messages.ts";
import { runReadingBook } from "../src/jobs/reading-book.ts";
import { runReadingVideo } from "../src/jobs/reading-video.ts";

const url = requireEnv("TEST_DATABASE_URL");
const database = createDatabase(url, { max: 6 });
const created: string[] = [];

const birth = {
  calendar: "solar" as const,
  year: 1990,
  month: 7,
  day: 21,
  isLeapMonth: false,
  hour: 14,
  minute: 30,
  gender: "female" as const,
};

async function reading(concern: { kind: "love" | "money"; text: string | null } | null = null) {
  const { id } = await insertReading(database.db, {
    name: "하루",
    birth,
    concern,
    referenceDate: "2026-11-29",
    now: new Date(),
  });
  created.push(id);
  return id;
}

const row = async (id: string) => {
  const found = await getReading(database.db, id, new Date());
  if (!found) throw new Error("reading missing");
  return found;
};

/** 대본 공급자를 감싸 받은 요청 수를 센다. */
function counting(base: ProviderFactory = scriptedProvider) {
  const providers: Provider[] = [];
  const factory: ProviderFactory = (r, c) => {
    const provider = base(r, c);
    if (provider) providers.push(provider);
    return provider;
  };
  const requests = () => providers.reduce((sum, p) => sum + ((p as FakeProvider).requests?.length ?? 0), 0);
  return { factory, requests };
}

function deps(providerFor: ProviderFactory) {
  const renders: string[] = [];
  return {
    renders,
    deps: {
      database,
      providerFor,
      enqueueRender: async (id: string) => {
        renders.push(id);
      },
    },
  };
}

beforeAll(async () => {
  await migrate(url);
});

afterAll(async () => {
  for (const id of created) await deleteReading(database.db, id);
  await database.close();
});

describe("budget constant", () => {
  it("matches the writer's per-reading budget (T14)", () => {
    expect(READING_BUDGET_LIMIT).toBe(READING_BUDGET);
  });
});

describe("reading.video", () => {
  it("writes captions, stores props without personal data, and hands them to the renderer", async () => {
    const id = await reading({ kind: "love", text: "요즘 연락이 뜸해져서 마음이 쓰여요" });
    const { factory, requests } = counting();
    const { deps: d, renders } = deps(factory);
    expect(await runReadingVideo(d, id)).toBe("rendering");
    const after = await row(id);
    expect(after.video.status).toBe("running");
    expect(after.video.stage).toBe("rendering");
    expect(after.video.props?.concernKind).toBe("love");
    expect(after.video.props?.scenes.length).toBeGreaterThanOrEqual(7);
    expect(after.budgetSpent).toBe(requests());
    // 렌더 작업에는 풀이 id만 넘긴다(영상 입력은 풀이 줄에 저장)
    expect(renders).toEqual([id]);
    // 영상 입력에는 별명·생년월일·고민 글이 없다(P11)
    const text = JSON.stringify(after.video.props);
    for (const secret of ["하루", "1990", "연락이 뜸해"]) expect(text).not.toContain(secret);
    expect(text).not.toContain(CONCERN_LABELS.money);

    // 다시 돌려도 자막을 다시 쓰지 않고 렌더만 다시 넣는다
    expect(await runReadingVideo(d, id)).toBe("rendering");
    expect(requests()).toBe(after.budgetSpent);
    expect(renders).toHaveLength(2);
  });

  it("fails with a Korean message when no writer is configured", async () => {
    const id = await reading();
    const { deps: d } = deps(() => null);
    expect(await runReadingVideo(d, id)).toBe("failed");
    expect((await row(id)).video).toMatchObject({ status: "failed", error: JOB_MESSAGES.unavailable });
  });

  it("stops on a halting provider error and says so", async () => {
    const id = await reading();
    const busy: FakeReply = { error: "busy", message: "quota" };
    const { deps: d } = deps(() => new FakeProvider([busy, busy]));
    expect(await runReadingVideo(d, id)).toBe("failed");
    const after = await row(id);
    expect(after.video).toMatchObject({ status: "failed", stage: null, error: JOB_MESSAGES.provider });
    expect(after.budgetSpent).toBe(1);
  });

  it("does nothing for a deleted reading", async () => {
    const id = await reading();
    await deleteReading(database.db, id);
    const { deps: d, renders } = deps(scriptedProvider);
    expect(await runReadingVideo(d, id)).toBe("gone");
    expect(renders).toEqual([]);
  });
});

describe("reading.book", () => {
  it("writes the basic then the deep part, sharing one budget with the video", async () => {
    const id = await reading({ kind: "money", text: null });
    const { factory, requests } = counting();
    const { deps: d } = deps(factory);
    expect(await runReadingVideo(d, id)).toBe("rendering");
    expect(await runReadingBook(d, id, "basic")).toBe("done");
    const basic = await row(id);
    expect(basic.bookBasic.status).toBe("done");
    expect(basic.bookBasic.error).toBeNull();
    expect(basic.bookBasic.chapters.length).toBeGreaterThanOrEqual(3);
    for (const chapter of basic.bookBasic.chapters) {
      expect(chapter.status).toBe("done");
      expect(chapter.paragraphs.length).toBeGreaterThanOrEqual(2);
    }
    // 돈 고민 → 고정 안전 문장(AI 글 밖)
    expect(basic.bookBasic.chapters.some((c) => c.notes?.some((n) => n.includes("금융 전문가")))).toBe(true);
    // 칸 값은 이름표와 함께
    expect(basic.bookBasic.chapters.flatMap((c) => c.actions).some((a) => a.label.includes("부터"))).toBe(
      true,
    );

    expect(await runReadingBook(d, id, "deep")).toBe("done");
    const deep = await row(id);
    expect(deep.bookDeep.status).toBe("done");
    expect(deep.bookDeep.chapters.length).toBeGreaterThanOrEqual(3);
    expect(deep.budgetSpent).toBe(requests());
    expect(deep.budgetSpent).toBeLessThanOrEqual(READING_BUDGET_LIMIT);
    // 끝난 편은 다시 돌려도 그대로
    expect(await runReadingBook(d, id, "basic")).toBe("done");
    expect(requests()).toBe(deep.budgetSpent);
  });

  it("refuses the deep part before the basic part is done", async () => {
    const id = await reading();
    const { deps: d } = deps(scriptedProvider);
    expect(await runReadingBook(d, id, "deep")).toBe("failed");
    expect((await row(id)).bookDeep).toMatchObject({ status: "failed", error: JOB_MESSAGES.deepNeedsBasic });
  });

  it("keeps finished chapters after a halting error and resumes only the rest", async () => {
    // 고민 글이 있으면 기본편이 호출 둘로 나뉜다(design.md 5.2)
    const id2 = await reading({ kind: "love", text: "요즘 연락이 뜸해져서 마음이 쓰여요" });
    // 첫 호출은 대본, 다음 호출에서 공급자가 하루 한도로 멈춤 → 일부만 끝남
    let n = 0;
    const halting: ProviderFactory = (r, c) => {
      const script = scriptedProvider(r, c);
      return {
        name: "halting",
        generateJson: async (request) => {
          n += 1;
          if (n >= 2) throw new ProviderError("exhausted", "daily quota");
          return script.generateJson(request);
        },
      };
    };
    const { deps: d1 } = deps(halting);
    expect(await runReadingBook(d1, id2, "basic")).toBe("failed");
    const stopped = await row(id2);
    expect(stopped.bookBasic.error).toBe(JOB_MESSAGES.provider);
    const doneBefore = stopped.bookBasic.chapters.filter((c) => c.status === "done").map((c) => c.id);
    expect(doneBefore.length).toBeGreaterThan(0);
    expect(stopped.bookBasic.chapters.some((c) => c.status !== "done")).toBe(true);
    const spentBefore = stopped.budgetSpent;

    const { factory, requests } = counting();
    const { deps: d2 } = deps(factory);
    expect(await runReadingBook(d2, id2, "basic")).toBe("done");
    const resumed = await row(id2);
    expect(resumed.bookBasic.chapters.every((c) => c.status === "done")).toBe(true);
    // 끝난 장의 글은 그대로, 요청은 남은 호출만
    for (const chapterId of doneBefore) {
      expect(resumed.bookBasic.chapters.find((c) => c.id === chapterId)).toEqual(
        stopped.bookBasic.chapters.find((c) => c.id === chapterId),
      );
    }
    expect(resumed.budgetSpent).toBe(spentBefore + requests());
  });

  it("fails with the budget message once the shared budget is used up", async () => {
    const id = await reading();
    await database.sql`update readings set budget_spent = ${READING_BUDGET_LIMIT} where id = ${id}`;
    const { factory, requests } = counting();
    const { deps: d } = deps(factory);
    expect(await runReadingBook(d, id, "basic")).toBe("failed");
    expect((await row(id)).bookBasic).toMatchObject({ status: "failed", error: JOB_MESSAGES.budget });
    expect(requests()).toBe(0);
  });

  it("serializes video and book of one reading so the shared budget is never exceeded", async () => {
    const id = await reading({ kind: "love", text: "요즘 연락이 뜸해져서 마음이 쓰여요" });
    await database.sql`update readings set budget_spent = ${READING_BUDGET_LIMIT - 3} where id = ${id}`;
    const { factory, requests } = counting();
    const { deps: d } = deps(factory);
    await Promise.all([runReadingVideo(d, id), runReadingBook(d, id, "basic")]);
    const after = await row(id);
    expect(after.budgetSpent).toBe(READING_BUDGET_LIMIT - 3 + requests());
    expect(after.budgetSpent).toBeLessThanOrEqual(READING_BUDGET_LIMIT);
  });

  it("saves each finished call's chapters while the part is still running", async () => {
    // 고민 글이 있으면 기본편이 호출 둘 — 두 번째 호출을 보낼 때 첫 호출의 장은 이미 저장돼 있어야 한다
    const id = await reading({ kind: "love", text: "요즘 연락이 뜸해져서 마음이 쓰여요" });
    const seen: ReadingRow["bookBasic"][] = [];
    let calls = 0;
    const watching: ProviderFactory = (r, c) => {
      const script = scriptedProvider(r, c);
      return {
        name: "watching",
        generateJson: async (request) => {
          calls += 1;
          if (calls > 1) seen.push((await row(id)).bookBasic);
          return script.generateJson(request);
        },
      };
    };
    const { deps: d } = deps(watching);
    expect(await runReadingBook(d, id, "basic")).toBe("done");
    expect(seen.length).toBeGreaterThan(0);
    const mid = seen[0];
    expect(mid?.status).toBe("running");
    const midDone = mid?.chapters.filter((c) => c.status === "done") ?? [];
    expect(midDone.length).toBeGreaterThan(0);
    expect(mid?.chapters.some((c) => c.status === "pending")).toBe(true);
    for (const chapter of midDone) expect(chapter.paragraphs.length).toBeGreaterThan(0);
    // 중간 저장도 이어서 쓰기용 원본(result)을 함께 남긴다
    expect((mid?.result as { chapters: unknown[] } | null)?.chapters.length).toBe(mid?.chapters.length);
    const done = await row(id);
    expect(done.bookBasic.chapters.every((c) => c.status === "done")).toBe(true);
    for (const chapter of midDone) {
      expect(done.bookBasic.chapters.find((c) => c.id === chapter.id)).toEqual(chapter);
    }
  });

  it("keeps the book's share of the budget even after the video used all of its own", async () => {
    const id = await reading();
    await database.sql`update readings set budget_spent = ${VIDEO_BUDGET_LIMIT}, video_budget_spent = ${VIDEO_BUDGET_LIMIT} where id = ${id}`;
    const { factory, requests } = counting();
    const { deps: d, renders } = deps(factory);
    // 영상 몫을 다 썼으면 자막은 쓰지 못한다(예산 문구)
    expect(await runReadingVideo(d, id)).toBe("failed");
    expect((await row(id)).video.error).toBe(JOB_MESSAGES.budget);
    expect(renders).toEqual([]);
    // 책은 자기 몫(8)으로 끝까지 쓴다
    expect(await runReadingBook(d, id, "basic")).toBe("done");
    const after = await row(id);
    expect(after.videoBudgetSpent).toBe(VIDEO_BUDGET_LIMIT);
    expect(after.budgetSpent).toBe(VIDEO_BUDGET_LIMIT + requests());
  });
});
