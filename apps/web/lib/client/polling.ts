// 영상·책 작업 상태 확인(폴링). 진행이 없으면 간격을 늘리고(백오프), 무언가 바뀌면 다시 짧게 묻는다.
import type { ReadingStateResponse } from "@paseo/contract";
import { ApiError } from "./api";

export const POLL_BASE_MS = 1500;
export const POLL_MAX_MS = 15_000;
export const POLL_FACTOR = 1.6;
/** 연속 실패가 이만큼이면 멈추고 화면에 알린다 */
export const POLL_MAX_ERRORS = 4;

/** attempt번째(0부터) 기다림. 1.5초에서 시작해 1.6배씩, 최대 15초. */
export function nextDelay(attempt: number): number {
  return Math.min(POLL_MAX_MS, Math.round(POLL_BASE_MS * POLL_FACTOR ** Math.max(0, attempt)));
}

const ACTIVE = new Set(["queued", "running"]);

/** 아직 끝나지 않은 작업이 있는지(영상 A·영상 B·기본편·심화편 중 하나라도). */
export function hasActiveJob(state: ReadingStateResponse | null): boolean {
  if (!state) return false;
  return (
    ACTIVE.has(state.video.status) ||
    ACTIVE.has(state.story.status) ||
    ACTIVE.has(state.book.basic.status) ||
    ACTIVE.has(state.book.deep.status)
  );
}

/** 진행 지문: 단계·장 상태·파일 준비가 바뀌면 달라진다(같으면 간격을 늘린다). */
export function progressKey(state: ReadingStateResponse): string {
  const { video, story, book } = state;
  const part = (p: ReadingStateResponse["book"]["basic"]) =>
    `${p.status}:${p.chapters.map((c) => `${c.id}=${c.status}`).join(",")}`;
  return [
    video.status,
    video.stage ?? "-",
    video.props ? "p" : "-",
    video.fileReady ? "f" : "-",
    story.status,
    story.stage ?? "-",
    story.props ? story.sourceParts.join("+") : "-",
    story.fileReady ? "f" : "-",
    part(book.basic),
    part(book.deep),
  ].join("|");
}

export type PollOutcome = { kind: "settled" } | { kind: "aborted" } | { kind: "error"; error: unknown };

export interface VisibilitySource {
  isHidden: () => boolean;
  /** 탭이 다시 보이게 될 때 한 번 이상 호출될 리스너를 붙이고, 해제 함수를 돌려준다. */
  onVisible: (callback: () => void) => () => void;
}

export function browserVisibility(): VisibilitySource | null {
  if (typeof document === "undefined") return null;
  return {
    isHidden: () => document.hidden,
    onVisible: (callback) => {
      const listener = () => {
        if (!document.hidden) callback();
      };
      document.addEventListener("visibilitychange", listener);
      return () => document.removeEventListener("visibilitychange", listener);
    },
  };
}

export interface PollOptions {
  load: (signal: AbortSignal) => Promise<ReadingStateResponse>;
  onState: (state: ReadingStateResponse) => void;
  signal: AbortSignal;
  /** 마지막으로 받은 상태(없으면 바로 한 번 묻는다) */
  initial?: ReadingStateResponse | null;
  sleep?: (ms: number, signal: AbortSignal) => Promise<void>;
  /** 백그라운드 탭에서는 쉬고 돌아오면 즉시 다시 묻는다. null을 주면 끈다(기본: 브라우저 document). */
  visibility?: VisibilitySource | null;
  maxErrors?: number;
}

export function abortableSleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve();
    const timer = setTimeout(done, ms);
    function done() {
      clearTimeout(timer);
      signal.removeEventListener("abort", done);
      resolve();
    }
    signal.addEventListener("abort", done, { once: true });
  });
}

function waitUntilVisible(visibility: VisibilitySource, signal: AbortSignal): Promise<void> {
  if (!visibility.isHidden() || signal.aborted) return Promise.resolve();
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      unsubscribe();
      signal.removeEventListener("abort", finish);
      resolve();
    };
    const unsubscribe = visibility.onVisible(finish);
    signal.addEventListener("abort", finish, { once: true });
    if (!visibility.isHidden()) finish();
  });
}

/**
 * 작업이 모두 끝날 때까지 상태를 묻는다. 404(지워짐·만료)는 바로 멈춘다.
 * 그 밖의 실패는 백오프로 다시 묻고, maxErrors번 잇달아 실패하면 멈춘다.
 * 백그라운드 탭에서는 폴링을 잠시 멈추고 탭으로 돌아오면 백오프를 초기화해 즉시 다시 묻는다.
 */
export async function pollReading({
  load,
  onState,
  signal,
  initial = null,
  sleep = abortableSleep,
  visibility = browserVisibility(),
  maxErrors = POLL_MAX_ERRORS,
}: PollOptions): Promise<PollOutcome> {
  let attempt = 0;
  let errors = 0;
  let lastKey = initial ? progressKey(initial) : null;
  let first = initial === null;

  while (true) {
    if (!first) {
      if (visibility?.isHidden()) {
        await waitUntilVisible(visibility, signal);
        if (signal.aborted) return { kind: "aborted" };
        attempt = 0;
      } else {
        const wake = new AbortController();
        let wokeEarly = false;
        const unsubscribe = visibility?.onVisible(() => {
          wokeEarly = true;
          wake.abort();
        });
        try {
          await sleep(nextDelay(attempt), AbortSignal.any([signal, wake.signal]));
        } finally {
          unsubscribe?.();
        }
        if (signal.aborted) return { kind: "aborted" };
        if (wokeEarly) attempt = 0;
        if (visibility?.isHidden()) {
          await waitUntilVisible(visibility, signal);
          if (signal.aborted) return { kind: "aborted" };
          attempt = 0;
        }
      }
    }
    first = false;
    if (signal.aborted) return { kind: "aborted" };
    try {
      const state = await load(signal);
      if (signal.aborted) return { kind: "aborted" };
      errors = 0;
      const key = progressKey(state);
      attempt = key === lastKey ? attempt + 1 : 0;
      lastKey = key;
      onState(state);
      if (!hasActiveJob(state)) return { kind: "settled" };
    } catch (error) {
      if (signal.aborted) return { kind: "aborted" };
      if (error instanceof ApiError && error.code === "not_found") return { kind: "error", error };
      errors += 1;
      attempt += 1;
      if (errors >= maxErrors) return { kind: "error", error };
    }
  }
}
