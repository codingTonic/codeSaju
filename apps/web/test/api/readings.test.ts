// 풀이 API 라우트 처리기를 직접 부른다(TEST_DATABASE_URL). 시계는 실제 날짜와 겹치지 않는 먼 날로 고정해
// 하루 상한 카운터·풀이가 다른 테스트·worker 정리와 섞이지 않게 하고, 만든 것은 끝나면 지운다.
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { CreateReadingResponse, ErrorResponse, ReadingStateResponse } from "@paseo/contract";
import {
  deleteReading,
  getReading,
  IDLE_BOOK_PART,
  IDLE_STORY,
  patchReading,
  READING_BUDGET_LIMIT,
  requireEnv,
  STORY_BUDGET_LIMIT,
  VIDEO_BUDGET_LIMIT,
} from "@paseo/db";
import { migrate } from "@paseo/db/migrate";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { ServerConfig } from "@/lib/server/config";
import type { JobQueue } from "@/lib/server/context";

const url = requireEnv("TEST_DATABASE_URL");
process.env.DATABASE_URL = url;

const { configureServer, stopServerQueue } = await import("@/lib/server/context");
const { getDatabase } = await import("@/lib/database");
const readingsRoute = await import("@/app/api/readings/route");
const readingRoute = await import("@/app/api/readings/[id]/route");
const videoRoute = await import("@/app/api/readings/[id]/video/route");
const bookRoute = await import("@/app/api/readings/[id]/book/route");
const storyRoute = await import("@/app/api/readings/[id]/story/route");

// 이 파일 전용의 먼 날(한국 날짜 2998-03-01 낮)
const NOW = new Date("2998-03-01T03:00:00Z");
const DAY = "2998-03-01";
let clock = NOW;

const enqueued: string[] = [];
const fakeQueue: JobQueue = {
  startVideo: async (id) => enqueued.push(`video:${id}`),
  startBook: async (id, part) => enqueued.push(`book:${part}:${id}`),
  startStory: async (id) => enqueued.push(`story:${id}`),
  purge: async (id) => enqueued.push(`purge:${id}`),
};
const baseConfig: ServerConfig = {
  dailyLimitPerIp: 100,
  dailyLimitGlobal: 1000,
  trustProxy: true,
  ipHashSecret: "test-secret",
  writerAvailable: true,
};
const created: string[] = [];

function configure(config: Partial<ServerConfig> = {}, queue: JobQueue = fakeQueue) {
  configureServer({ config: { ...baseConfig, ...config }, now: () => clock, queue });
}

const body = {
  name: "하루",
  birthDate: "1990-07-21",
  birthTime: "14:30",
  birthTimeUnknown: false,
  gender: "female",
  calendar: "solar",
  isLeapMonth: false,
  concernKind: "work",
  concernText: "이직을 할지 말지 고민이 많아요",
  consent: true,
  adult: true,
};

function post(payload: unknown, headers: Record<string, string> = {}) {
  return readingsRoute.POST(
    new Request("http://localhost/api/readings", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.7", ...headers },
      body: typeof payload === "string" ? payload : JSON.stringify(payload),
    }),
  );
}

const params = (id: string) => ({ params: Promise.resolve({ id }) });
const authed = (token: string, init: RequestInit = {}) => ({
  ...init,
  headers: { authorization: `Bearer ${token}`, ...(init.headers as Record<string, string> | undefined) },
});
const at = (id: string, tail = "") => `http://localhost/api/readings/${id}${tail}`;

async function create(): Promise<CreateReadingResponse> {
  const response = await post(body);
  expect(response.status).toBe(201);
  const created_ = (await response.json()) as CreateReadingResponse;
  created.push(created_.id);
  return created_;
}

const getState = (id: string, token: string) =>
  readingRoute.GET(new Request(at(id), authed(token)), params(id));
const startVideo = (id: string, token: string) =>
  videoRoute.POST(new Request(at(id, "/video"), authed(token, { method: "POST" })), params(id));
const startStory = (id: string, token: string) =>
  storyRoute.POST(new Request(at(id, "/story"), authed(token, { method: "POST" })), params(id));
const startBook = (id: string, token: string, payload: unknown) =>
  bookRoute.POST(
    new Request(
      at(id, "/book"),
      authed(token, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      }),
    ),
    params(id),
  );

async function errorOf(response: Response): Promise<ErrorResponse["error"]> {
  return ((await response.json()) as ErrorResponse).error;
}

const clearCounters = () => getDatabase().sql`delete from rate_counters where day = ${DAY}`;

beforeAll(async () => {
  await migrate(url);
  await clearCounters();
});

beforeEach(() => {
  clock = NOW;
  enqueued.length = 0;
  configure();
});

afterEach(() => configureServer(undefined));

afterAll(async () => {
  const { db } = getDatabase();
  for (const id of created) await deleteReading(db, id);
  await clearCounters();
  await stopServerQueue();
  await getDatabase().close();
});

describe("POST /api/readings", () => {
  it("validates, stores and returns id/token/expiry with no-store", async () => {
    const response = await post(body);
    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const result = (await response.json()) as CreateReadingResponse;
    created.push(result.id);
    expect(result.id).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(result.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(result.expiresAt).toBe(new Date(NOW.getTime() + 24 * 3600_000).toISOString());
    const row = await getReading(getDatabase().db, result.id, NOW);
    expect(row?.name).toBe("하루");
    expect(row?.referenceDate).toBe(DAY);
    expect(row?.concern).toEqual({ kind: "work", text: "이직을 할지 말지 고민이 많아요" });
    expect(row?.tokenHash).not.toBe(result.token);
  });

  it("requires consent and reports the first error in Korean (422)", async () => {
    const response = await post({ ...body, consent: false });
    expect(response.status).toBe(422);
    expect(await errorOf(response)).toEqual({
      code: "invalid",
      message: "풀이를 만들려면 계산 결과를 AI에 보내는 데 동의해주세요.",
    });
    const unknown = await post({ ...body, partnerName: "누군가" });
    expect((await errorOf(unknown)).message).toBe("입력을 확인해주세요.");
  });

  it("rejects non-JSON bodies and oversized bodies (including streaming without Content-Length)", async () => {
    expect((await post("not json")).status).toBe(400);
    expect((await post(body, { "content-type": "text/plain" })).status).toBe(400);
    expect((await post({ ...body, concernText: "가".repeat(20_000) })).status).toBe(400);
    // 스트리밍 요청이 16KB를 넘기면 끝까지 읽지 않고 즉시 취소한다
    let pulls = 0;
    let cancelled = false;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulls += 1;
        controller.enqueue(new Uint8Array(4096).fill(0x61));
        if (pulls >= 100) controller.close();
      },
      cancel() {
        cancelled = true;
      },
    });
    const streamingRequest = new Request("http://localhost/api/readings", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.7" },
      body: stream,
      duplex: "half",
    } as RequestInit);
    expect((await readingsRoute.POST(streamingRequest)).status).toBe(400);
    expect(cancelled).toBe(true);
    expect(pulls).toBeLessThan(10);
  });

  it("limits new readings per address and in total, with Retry-After until Korean midnight", async () => {
    await clearCounters();
    configure({ dailyLimitPerIp: 2 });
    await create();
    await create();
    const third = await post(body);
    expect(third.status).toBe(429);
    expect(third.headers.get("retry-after")).toBe(String(12 * 3600)); // 12:00 KST → 자정까지 12시간
    expect(await errorOf(third)).toEqual({
      code: "rate_limited",
      message: "지금은 요청이 많아요. 잠시 뒤에 다시 시도해주세요.",
    });
    // 다른 주소는 따로 센다(믿는 프록시 뒤: X-Forwarded-For의 마지막 IP)
    const other = await post(body, { "x-forwarded-for": "198.51.100.1, 203.0.113.99" });
    expect(other.status).toBe(201);
    created.push(((await other.json()) as CreateReadingResponse).id);

    await clearCounters();
    configure({ dailyLimitPerIp: 10, dailyLimitGlobal: 1 });
    await create();
    const global = await post(body, { "x-forwarded-for": "192.0.2.55" });
    expect(global.status).toBe(429);
    // 검사를 통과하지 못한 요청은 세지 않는다
    expect((await post({ ...body, name: "" })).status).toBe(422);
    await clearCounters();
  });
});

describe("GET /api/readings/:id", () => {
  it("returns the idle state and the owner's own input (for revisiting on this device) to the token holder", async () => {
    const { id, token, expiresAt } = await create();
    const response = await getState(id, token);
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const state = (await response.json()) as ReadingStateResponse;
    const { consent: _consent, adult: _adult, ...input } = body;
    expect(state).toEqual({
      id,
      expiresAt,
      referenceDate: DAY,
      input,
      video: { status: "idle", stage: null, props: null, fileReady: false, error: null },
      story: {
        status: "idle",
        stage: null,
        props: null,
        fileReady: false,
        error: null,
        sourceParts: [],
        updating: false,
      },
      book: {
        basic: { status: "idle", chapters: [], error: null },
        deep: { status: "idle", chapters: [], error: null },
      },
      budget: { spent: 0, limit: READING_BUDGET_LIMIT },
    });
    // 토큰·동의 기록·작업 원본은 응답에 없다
    const text = JSON.stringify(state);
    for (const secret of [token, "consent", "adult", "tokenHash", "result", "script"]) {
      expect(text).not.toContain(secret);
    }
  });

  it("answers 404 for a wrong token, a missing token, an unknown id and an expired reading", async () => {
    const { id, token } = await create();
    const other = await create();
    expect((await getState(id, other.token)).status).toBe(404);
    expect((await readingRoute.GET(new Request(at(id)), params(id))).status).toBe(404);
    expect((await getState("AAAAAAAAAAAAAAAAAAAAAA", token)).status).toBe(404);
    const missing = await getState(id, `${token.slice(0, 42)}x`);
    expect(await errorOf(missing)).toEqual({
      code: "not_found",
      message: "풀이를 찾을 수 없어요. 24시간이 지나 지워졌거나 이미 지운 풀이예요.",
    });
    clock = new Date(NOW.getTime() + 24 * 3600_000 + 1000);
    configure();
    expect((await getState(id, token)).status).toBe(404);
  });
});

describe("POST /api/readings/:id/video", () => {
  it("queues one job however many times it is asked", async () => {
    const { id, token } = await create();
    const responses = await Promise.all([
      startVideo(id, token),
      startVideo(id, token),
      startVideo(id, token),
    ]);
    expect(responses.map((r) => r.status)).toEqual([202, 202, 202]);
    expect(enqueued).toEqual([`video:${id}`]);
    const state = (await (await startVideo(id, token)).json()) as ReadingStateResponse;
    expect(state.video.status).toBe("queued");
    expect(enqueued).toHaveLength(1);
  });

  it("can retry after a failure, refuses without budget, and 503s without a writer", async () => {
    const { id, token } = await create();
    const { db } = getDatabase();
    await patchReading(db, id, {
      video: { status: "failed", stage: null, props: null, script: null, error: "x" },
    });
    expect((await startVideo(id, token)).status).toBe(202);
    expect(enqueued).toEqual([`video:${id}`]);

    await patchReading(db, id, {
      video: { status: "failed", stage: null, props: null, script: null, error: "x" },
    });
    await getDatabase().sql`update readings set budget_spent = ${READING_BUDGET_LIMIT} where id = ${id}`;
    const refused = await startVideo(id, token);
    expect(refused.status).toBe(409);
    expect((await errorOf(refused)).code).toBe("budget");

    configure({ writerAvailable: false });
    await getDatabase().sql`update readings set budget_spent = 0 where id = ${id}`;
    const unavailable = await startVideo(id, token);
    expect(unavailable.status).toBe(503);
    expect(await errorOf(unavailable)).toEqual({
      code: "unavailable",
      message: "풀이를 쓸 준비가 아직 안 됐어요. 운영자에게 알려주세요.",
    });
  });

  it("keeps the book's share when the video has used its own (video 2 · book 8)", async () => {
    const { id, token } = await create();
    const { db } = getDatabase();
    await patchReading(db, id, {
      video: { status: "failed", stage: null, props: null, script: null, error: "x" },
    });
    await getDatabase()
      .sql`update readings set budget_spent = ${VIDEO_BUDGET_LIMIT}, video_budget_spent = ${VIDEO_BUDGET_LIMIT} where id = ${id}`;
    const refused = await startVideo(id, token);
    expect(refused.status).toBe(409);
    expect((await errorOf(refused)).code).toBe("budget");
    expect((await startBook(id, token, { part: "basic" })).status).toBe(202);
    expect(enqueued).toEqual([`book:basic:${id}`]);
  });

  it("puts the state back to failed when the queue is down", async () => {
    const { id, token } = await create();
    configure(
      {},
      {
        startVideo: async () => Promise.reject(new Error("down")),
        startBook: async () => null,
        startStory: async () => null,
        purge: async () => null,
      },
    );
    const response = await startVideo(id, token);
    expect(response.status).toBe(503);
    const row = await getReading(getDatabase().db, id, NOW);
    expect(row?.video.status).toBe("failed");
  });

  it("enqueues into the real pg-boss queue", async () => {
    configureServer({ config: baseConfig, now: () => clock });
    const { id, token } = await create();
    expect((await startVideo(id, token)).status).toBe(202);
    const { createProducerBoss, READING_VIDEO_QUEUE } = await import("@paseo/db/queue");
    const boss = createProducerBoss(url);
    await boss.start();
    try {
      const jobs = await boss.findJobs<{ readingId: string }>(READING_VIDEO_QUEUE, { key: id });
      expect(jobs.map((j) => j.data)).toEqual([{ readingId: id }]);
      await boss.deleteJob(
        READING_VIDEO_QUEUE,
        jobs.map((j) => j.id),
      );
    } finally {
      await boss.stop({ graceful: false });
    }
  });
});

describe("POST /api/readings/:id/book", () => {
  it("starts the basic part once and the deep part only after basic is done", async () => {
    const { id, token } = await create();
    const deepFirst = await startBook(id, token, { part: "deep" });
    expect(deepFirst.status).toBe(409);
    expect((await errorOf(deepFirst)).message).toBe("기본편을 끝까지 쓴 뒤에 심화편을 쓸 수 있어요.");

    expect((await startBook(id, token, { part: "basic" })).status).toBe(202);
    expect((await startBook(id, token, { part: "basic" })).status).toBe(202);
    expect(enqueued).toEqual([`book:basic:${id}`]);

    await patchReading(getDatabase().db, id, { bookBasic: { ...IDLE_BOOK_PART, status: "done" } });
    const deep = await startBook(id, token, { part: "deep" });
    expect(deep.status).toBe(202);
    const state = (await deep.json()) as ReadingStateResponse;
    expect(state.book.deep.status).toBe("queued");
    expect(enqueued).toEqual([`book:basic:${id}`, `book:deep:${id}`]);
  });

  it("rejects a bad body (422) but still hides other readings (404)", async () => {
    const { id, token } = await create();
    expect((await startBook(id, token, { part: "all" })).status).toBe(422);
    expect((await startBook(id, token, { part: "basic", extra: 1 })).status).toBe(422);
    expect((await startBook(id, "x".repeat(43), { part: "nope" })).status).toBe(404);
  });
});

describe("POST /api/readings/:id/story (영상 B)", () => {
  it("waits for the basic book, then queues one job however many times it is asked", async () => {
    const { id, token } = await create();
    const early = await startStory(id, token);
    expect(early.status).toBe(409);
    expect((await errorOf(early)).message).toBe(
      "책 기본편이 완성된 뒤에 '내 인생 이야기' 영상을 만들 수 있어요.",
    );
    await patchReading(getDatabase().db, id, { bookBasic: { ...IDLE_BOOK_PART, status: "done" } });
    const first = await startStory(id, token);
    expect(first.status).toBe(202);
    expect(((await first.json()) as ReadingStateResponse).story.status).toBe("queued");
    expect((await startStory(id, token)).status).toBe(202);
    expect(enqueued).toEqual([`story:${id}`]);
  });

  it("retries a failure, refuses without its own budget, and 503s without a writer", async () => {
    const { id, token } = await create();
    const { db } = getDatabase();
    await patchReading(db, id, {
      bookBasic: { ...IDLE_BOOK_PART, status: "done" },
      story: { ...IDLE_STORY, status: "failed", error: "x" },
    });
    configure({ writerAvailable: false });
    expect((await startStory(id, token)).status).toBe(503);
    configure();
    await getDatabase()
      .sql`update readings set budget_spent = ${STORY_BUDGET_LIMIT}, story_budget_spent = ${STORY_BUDGET_LIMIT} where id = ${id}`;
    const refused = await startStory(id, token);
    expect(refused.status).toBe(409);
    expect((await errorOf(refused)).code).toBe("budget");
    // 책 몫은 그대로 남아 있다(영상 B가 자기 몫을 다 써도 책은 쓸 수 있다)
    expect((await startBook(id, token, { part: "deep" })).status).toBe(202);
    await getDatabase().sql`update readings set budget_spent = 0, story_budget_spent = 0 where id = ${id}`;
    expect((await startStory(id, token)).status).toBe(202);
    expect(enqueued).toEqual([`book:deep:${id}`, `story:${id}`]);
  });

  it("allows upgrading a done basic-only story when deep book is also done", async () => {
    const { id, token } = await create();
    const { db } = getDatabase();
    const { storySampleProps } = await import("@paseo/video");
    await patchReading(db, id, {
      bookBasic: { ...IDLE_BOOK_PART, status: "done" },
      bookDeep: { ...IDLE_BOOK_PART, status: "done" },
      storyRenderPath: `/renders/${id}/fedcba9876543210.mp4`,
      story: {
        ...IDLE_STORY,
        status: "done",
        current: {
          props: storySampleProps,
          plan: {},
          source: { parts: ["basic"], bookHash: "a".repeat(32) },
        },
      },
    });
    const upgrade = await startStory(id, token);
    expect(upgrade.status).toBe(202);
    expect(((await upgrade.json()) as ReadingStateResponse).story.status).toBe("queued");
    expect(enqueued).toEqual([`story:${id}`]);

    // 이미 심화편까지 반영된 완료 판이면 다시 넣지 않는다
    await patchReading(db, id, {
      story: {
        ...IDLE_STORY,
        status: "done",
        current: {
          props: storySampleProps,
          plan: {},
          source: { parts: ["basic", "deep"], bookHash: "b".repeat(32) },
        },
      },
    });
    expect((await startStory(id, token)).status).toBe(202);
    expect(enqueued).toEqual([`story:${id}`]);
  });
});

describe("video download and delete", () => {
  let renderDir = "";
  beforeAll(async () => {
    renderDir = await mkdtemp(join(tmpdir(), "paseo-web-render-"));
  });
  afterAll(async () => {
    await rm(renderDir, { recursive: true, force: true });
  });

  it("streams the finished MP4 as saju-video.mp4 and deletes it with the reading", async () => {
    const { id, token } = await create();
    const folder = join(renderDir, id);
    await mkdir(folder, { recursive: true });
    const path = join(folder, "0123456789abcdef.mp4");
    await writeFile(path, Buffer.from("fake-mp4-bytes"));

    const notReady = await videoRoute.GET(new Request(at(id, "/video"), authed(token)), params(id));
    expect(notReady.status).toBe(404);

    await patchReading(getDatabase().db, id, {
      renderPath: path,
      video: { status: "done", stage: null, props: null, script: null, error: null },
    });
    const state = (await (await getState(id, token)).json()) as ReadingStateResponse;
    expect(state.video.fileReady).toBe(true);

    const download = await videoRoute.GET(new Request(at(id, "/video"), authed(token)), params(id));
    expect(download.status).toBe(200);
    expect(download.headers.get("accept-ranges")).toBe("bytes");
    expect(download.headers.get("content-type")).toBe("video/mp4");
    expect(download.headers.get("content-disposition")).toBe('attachment; filename="saju-video.mp4"');
    expect(download.headers.get("cache-control")).toBe("no-store");
    expect(Buffer.from(await download.arrayBuffer()).toString()).toBe("fake-mp4-bytes");

    // Range 요청(206 Partial Content)과 범위 초과(416)
    const partial = await videoRoute.GET(
      new Request(at(id, "/video"), authed(token, { headers: { range: "bytes=0-3" } })),
      params(id),
    );
    expect(partial.status).toBe(206);
    expect(partial.headers.get("content-range")).toBe("bytes 0-3/14");
    expect(partial.headers.get("content-length")).toBe("4");
    expect(Buffer.from(await partial.arrayBuffer()).toString()).toBe("fake");

    const suffix = await videoRoute.GET(
      new Request(at(id, "/video"), authed(token, { headers: { range: "bytes=-5" } })),
      params(id),
    );
    expect(suffix.status).toBe(206);
    expect(suffix.headers.get("content-range")).toBe("bytes 9-13/14");
    expect(Buffer.from(await suffix.arrayBuffer()).toString()).toBe("bytes");

    const outOfRange = await videoRoute.GET(
      new Request(at(id, "/video"), authed(token, { headers: { range: "bytes=100-200" } })),
      params(id),
    );
    expect(outOfRange.status).toBe(416);
    expect(outOfRange.headers.get("content-range")).toBe("bytes */14");

    const wrong = await readingRoute.DELETE(
      new Request(at(id), authed("y".repeat(43), { method: "DELETE" })),
      params(id),
    );
    expect(wrong.status).toBe(404);
    const removed = await readingRoute.DELETE(
      new Request(at(id), authed(token, { method: "DELETE" })),
      params(id),
    );
    expect(removed.status).toBe(204);
    expect(await getReading(getDatabase().db, id, NOW)).toBeNull();
    await expect(import("node:fs/promises").then((fs) => fs.stat(folder))).rejects.toThrow();
    expect((await getState(id, token)).status).toBe(404);
  });

  it("removes every queue record of the reading, finished ones included, so no pg-boss row holds its data", async () => {
    // 실제 pg-boss(테스트 DB의 기본 스키마 pgboss)로: 시작 요청 두 개 + 렌더 작업 하나, 그 가운데 하나는 끝난 기록으로
    configureServer({ config: baseConfig, now: () => clock });
    const { id, token } = await create();
    expect((await startVideo(id, token)).status).toBe(202);
    expect((await startBook(id, token, { part: "basic" })).status).toBe(202);
    const queue = await import("@paseo/db/queue");
    const boss = queue.createProducerBoss(url);
    await boss.start();
    const rows = (sqlText: string) =>
      getDatabase().sql.unsafe<{ name: string; data: unknown; state: string }[]>(sqlText, [`%${id}%`]);
    const mentions = `select name, data, state from pgboss.job where data::text like $1 or coalesce(output::text, '') like $1`;
    try {
      await queue.ensureReadingQueues(boss);
      await queue.enqueueVideoRender(boss, id);
      const [renderJob] = await boss.findJobs(queue.VIDEO_RENDER_QUEUE, { data: { readingId: id } });
      if (!renderJob) throw new Error("render job missing");
      await boss.complete(
        queue.VIDEO_RENDER_QUEUE,
        renderJob.id,
        { path: `/renders/${id}/0123456789abcdef.mp4` },
        { includeQueued: true },
      );

      // 작업 입력에는 풀이 id만 있다(영상 입력·이름·생년월일·고민 없음)
      const before = await rows(mentions);
      expect(before.map((r) => r.name).sort()).toEqual([
        queue.READING_BOOK_QUEUE,
        queue.READING_VIDEO_QUEUE,
        queue.VIDEO_RENDER_QUEUE,
      ]);
      for (const row of before) {
        expect(Object.keys(row.data as object).sort()).toEqual(
          row.name === queue.READING_BOOK_QUEUE
            ? ["part", "readingId"]
            : row.name === queue.VIDEO_RENDER_QUEUE
              ? ["kind", "readingId"]
              : ["readingId"],
        );
      }
      expect(before.some((r) => r.state === "completed")).toBe(true);

      const removed = await readingRoute.DELETE(
        new Request(at(id), authed(token, { method: "DELETE" })),
        params(id),
      );
      expect(removed.status).toBe(204);
      expect(await rows(mentions)).toEqual([]);
    } finally {
      await boss.stop({ graceful: false });
    }
  });

  it("streams video B as story-video.mp4, keeps it during an update, and deletes it with the reading", async () => {
    const { id, token } = await create();
    const folder = join(renderDir, id);
    await mkdir(folder, { recursive: true });
    const path = join(folder, "fedcba9876543210.mp4");
    await writeFile(path, Buffer.from("story-bytes"));
    const notReady = await storyRoute.GET(new Request(at(id, "/story"), authed(token)), params(id));
    expect(notReady.status).toBe(404);

    const { storySampleProps } = await import("@paseo/video");
    const version = {
      props: storySampleProps,
      plan: { secret: "plan-only" },
      source: { parts: ["basic" as const], bookHash: "a".repeat(32) },
    };
    // 심화편으로 새 판을 만드는 중: 지금 판(기본편)을 보여 주고 받을 수 있다
    await patchReading(getDatabase().db, id, {
      storyRenderPath: path,
      story: { ...IDLE_STORY, status: "running", stage: "planning", current: version },
    });
    const state = (await (await getState(id, token)).json()) as ReadingStateResponse;
    expect(state.story).toMatchObject({ fileReady: true, updating: true, sourceParts: ["basic"] });
    expect(state.story.props?.kind).toBe("book_story");
    expect(JSON.stringify(state)).not.toContain("plan-only");

    const download = await storyRoute.GET(new Request(at(id, "/story"), authed(token)), params(id));
    expect(download.status).toBe(200);
    expect(download.headers.get("content-disposition")).toBe('attachment; filename="story-video.mp4"');
    expect(Buffer.from(await download.arrayBuffer()).toString()).toBe("story-bytes");

    const removed = await readingRoute.DELETE(
      new Request(at(id), authed(token, { method: "DELETE" })),
      params(id),
    );
    expect(removed.status).toBe(204);
    await expect(import("node:fs/promises").then((fs) => fs.stat(folder))).rejects.toThrow();
  });

  it("refuses a stored path outside the reading's own folder", async () => {
    const { id, token } = await create();
    const stray = join(renderDir, "0123456789abcdef.mp4");
    await writeFile(stray, "x");
    await patchReading(getDatabase().db, id, {
      renderPath: stray,
      video: { status: "done", stage: null, props: null, script: null, error: null },
    });
    const response = await videoRoute.GET(new Request(at(id, "/video"), authed(token)), params(id));
    expect(response.status).toBe(404);
    await readingRoute.DELETE(new Request(at(id), authed(token, { method: "DELETE" })), params(id));
    await expect(import("node:fs/promises").then((fs) => fs.stat(stray))).resolves.toBeTruthy();
  });
});
