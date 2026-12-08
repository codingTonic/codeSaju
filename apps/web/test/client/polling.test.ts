import type { ReadingStateResponse } from "@paseo/contract";
import { describe, expect, it } from "vitest";
import { ApiError, FALLBACK_MESSAGES } from "@/lib/client/api";
import { hasActiveJob, nextDelay, POLL_MAX_MS, pollReading, progressKey } from "@/lib/client/polling";
import { readingState } from "./fixtures";

const running = (stage: "writing" | "rendering" = "writing") =>
  readingState({ video: { status: "running", stage, props: null, fileReady: false, error: null } });
const done = readingState({
  video: { status: "done", stage: null, props: null, fileReady: true, error: null },
});

function harness(responses: (ReadingStateResponse | Error)[], initial: ReadingStateResponse | null = null) {
  const delays: number[] = [];
  const seen: ReadingStateResponse[] = [];
  const controller = new AbortController();
  let index = 0;
  const run = pollReading({
    initial,
    signal: controller.signal,
    load: async () => {
      const next = responses[Math.min(index++, responses.length - 1)];
      if (next instanceof Error) throw next;
      if (!next) throw new Error("no response");
      return next;
    },
    onState: (s) => seen.push(s),
    sleep: async (ms) => {
      delays.push(ms);
    },
  });
  return { run, delays, seen, controller, calls: () => index };
}

describe("backoff", () => {
  it("grows from 1.5s by 1.6x up to 15s", () => {
    expect(nextDelay(0)).toBe(1500);
    expect(nextDelay(1)).toBe(2400);
    expect(nextDelay(2)).toBe(3840);
    expect(nextDelay(20)).toBe(POLL_MAX_MS);
  });

  it("knows which jobs are still active", () => {
    expect(hasActiveJob(null)).toBe(false);
    expect(hasActiveJob(readingState())).toBe(false);
    expect(hasActiveJob(running())).toBe(true);
    expect(
      hasActiveJob(
        readingState({
          book: { basic: { status: "queued", chapters: [], error: null }, deep: readingState().book.deep },
        }),
      ),
    ).toBe(true);
    expect(progressKey(running("writing"))).not.toBe(progressKey(running("rendering")));
  });

  it("treats a chapter finished mid-part as progress (book chapters appear as each call completes)", () => {
    const chapter = (id: string, status: "done" | "pending") => ({
      id,
      title: id,
      status,
      paragraphs: status === "done" ? ["문단"] : [],
      actions: [],
    });
    const part = (first: "done" | "pending") =>
      readingState({
        book: {
          basic: {
            status: "running",
            chapters: [chapter("intro", first), chapter("question", "pending")],
            error: null,
          },
          deep: readingState().book.deep,
        },
      });
    expect(progressKey(part("pending"))).not.toBe(progressKey(part("done")));
  });
});

describe("pollReading", () => {
  it("asks once immediately when there is no state yet, then stops when settled", async () => {
    const h = harness([done]);
    await expect(h.run).resolves.toEqual({ kind: "settled" });
    expect(h.delays).toEqual([]);
    expect(h.seen).toEqual([done]);
  });

  it("backs off while nothing changes and resets when progress moves", async () => {
    const h = harness([running(), running(), running("rendering"), running("rendering"), done], running());
    await expect(h.run).resolves.toEqual({ kind: "settled" });
    // 같은 상태 두 번 → 늘어남, 단계가 바뀜 → 처음 간격, 다시 같음 → 늘어남
    expect(h.delays).toEqual([1500, 2400, 3840, 1500, 2400]);
    expect(h.seen.at(-1)).toBe(done);
  });

  it("retries transient errors with backoff and gives up after the limit", async () => {
    const failure = new ApiError(503, "unavailable", FALLBACK_MESSAGES.unavailable);
    const recovered = harness([failure, done], running());
    await expect(recovered.run).resolves.toEqual({ kind: "settled" });
    expect(recovered.delays).toEqual([1500, 2400]);

    const broken = harness([failure], running());
    const outcome = await broken.run;
    expect(outcome).toEqual({ kind: "error", error: failure });
    expect(broken.calls()).toBe(4);
  });

  it("stops at once on 404 (deleted or expired)", async () => {
    const gone = new ApiError(404, "not_found", FALLBACK_MESSAGES.not_found);
    const h = harness([gone], running());
    await expect(h.run).resolves.toEqual({ kind: "error", error: gone });
    expect(h.calls()).toBe(1);
  });

  it("stops quietly when aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    const outcome = await pollReading({
      signal: controller.signal,
      load: async () => running(),
      onState: () => undefined,
      sleep: async () => undefined,
    });
    expect(outcome).toEqual({ kind: "aborted" });
  });

  it("pauses while the tab is hidden and polls immediately with reset backoff on return", async () => {
    let hidden = false;
    const listeners = new Set<() => void>();
    const visibility = {
      isHidden: () => hidden,
      onVisible: (cb: () => void) => {
        listeners.add(cb);
        return () => listeners.delete(cb);
      },
    };
    const delays: number[] = [];
    const seen: ReadingStateResponse[] = [];
    let calls = 0;
    const controller = new AbortController();
    const run = pollReading({
      initial: running(),
      signal: controller.signal,
      visibility,
      sleep: async (ms) => {
        delays.push(ms);
      },
      load: async () => {
        calls += 1;
        // 두 번째 응답 뒤 탭이 숨겨진다(그때까지 백오프는 attempt=2 → 3840ms까지 늘어난 상태)
        if (calls === 2) hidden = true;
        return calls < 4 ? running() : done;
      },
      onState: (s) => seen.push(s),
    });
    // 숨겨진 동안에는 세 번째 호출을 하지 않고 멈춰 있다
    await new Promise((r) => setTimeout(r, 15));
    expect(calls).toBe(2);
    expect(delays).toEqual([1500, 2400]);
    // 탭이 다시 보이면 3840ms를 기다리지 않고 즉시 묻고, 백오프가 초기화된다(다음 대기는 2400ms)
    hidden = false;
    for (const cb of [...listeners]) cb();
    await expect(run).resolves.toEqual({ kind: "settled" });
    expect(calls).toBe(4);
    expect(delays).toEqual([1500, 2400, 2400]);
    expect(seen).toEqual([running(), running(), running(), done]);
    expect(listeners.size).toBe(0);
  });
});
