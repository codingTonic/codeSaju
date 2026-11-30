"use client";

import { koreanToday } from "@paseo/content";
import type { ReadingRequestBody, ReadingStateResponse } from "@paseo/contract";
import Link from "next/link";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ApiError, createApiClient, errorMessage } from "@/lib/client/api";
import { readerChapters } from "@/lib/client/book";
import { downloadBlob } from "@/lib/client/card-image";
import { type ConsentChoice, concernShape, consentedBody, needsConsent } from "@/lib/client/consent";
import { buildBrowserReading, formatExpiry } from "@/lib/client/reading-model";
import {
  clearAll,
  forgetReading,
  loadInput,
  loadRevisit,
  loadSession,
  type ReadingSession,
  rememberReading,
  saveInput,
} from "@/lib/client/storage";
import { useReadingState } from "@/lib/client/use-reading-state";
import { BookPanel } from "./book-panel";
import { CardList } from "./card-list";
import { type ConsentIntent, ConsentSheet } from "./consent-sheet";
import { DeletePanel } from "./delete-panel";
import { NoticeList } from "./notice-list";
import { StoryPanel } from "./story-panel";
import { VideoPanel } from "./video-panel";

const EXPIRED_MESSAGE = "보관 시간이 지나 서버의 풀이가 지워졌어요. 다시 만들려면 버튼을 눌러 주세요.";
const REVISIT_GONE_MESSAGE = "지난 풀이는 24시간이 지났거나 이미 지워져서 다시 볼 수 없어요.";

function startJob(
  client: ReturnType<typeof createApiClient>,
  session: ReadingSession,
  intent: ConsentIntent,
): Promise<ReadingStateResponse> {
  return intent === "video"
    ? client.startVideo(session.id, session.token)
    : client.startBook(session.id, session.token, intent);
}

function Centered({ children }: { children: ReactNode }) {
  return <div className="py-16 text-center">{children}</div>;
}

export function ResultView() {
  const client = useMemo(() => createApiClient(), []);
  const [today] = useState(() => koreanToday());
  const [input, setInput] = useState<ReadingRequestBody | null | undefined>(undefined);
  const [session, setSession] = useState<ReadingSession | null>(null);
  const [consentFor, setConsentFor] = useState<ConsentIntent | null>(null);
  const [starting, setStarting] = useState<ConsentIntent | null>(null);
  const [errors, setErrors] = useState<{ video: string | null; book: string | null }>({
    video: null,
    book: null,
  });
  const [storyStarting, setStoryStarting] = useState(false);
  const [storyError, setStoryError] = useState<string | null>(null);
  /** 영상 B 자동 시작을 이 풀이에 한 번만 보냈는지(worker도 책이 끝나면 스스로 시작한다 — 이것은 빠졌을 때의 보충) */
  const storyKicked = useRef<string | null>(null);
  const [deleted, setDeleted] = useState(false);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const { state, setState, pollError, retry } = useReadingState(client, session);
  const sessionRef = useRef(session);
  sessionRef.current = session;
  const setStateRef = useRef(setState);
  setStateRef.current = setState;

  // 이 탭의 입력이 있으면 그대로 쓴다. 없으면(탭을 닫았다 다시 연 경우) 이 탭 또는 이 기기의 다시 보기 정보(P18)로
  // 서버에서 입력과 진행 상태를 받아 카드를 다시 계산한다. 생년월일은 기기에 두지 않고 이 탭에만 다시 담는다.
  useEffect(() => {
    const tabInput = loadInput();
    const tabSession = loadSession();
    if (tabInput) {
      setInput(tabInput);
      setSession(tabSession);
      return;
    }
    const candidate = tabSession ?? loadRevisit();
    if (!candidate) {
      setInput(null);
      return;
    }
    const controller = new AbortController();
    client
      .getState(candidate.id, candidate.token, controller.signal)
      .then((restored) => {
        const body: ReadingRequestBody = { ...restored.input, consent: false, adult: false };
        saveInput(body);
        rememberReading(candidate);
        setStateRef.current(restored);
        setSession(candidate);
        setInput(body);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (error instanceof ApiError && error.code === "not_found") {
          forgetReading(candidate.id);
          setRestoreError(REVISIT_GONE_MESSAGE);
        } else setRestoreError(errorMessage(error));
        setInput(null);
      });
    return () => controller.abort();
  }, [client]);

  // 카드는 풀이의 계산 기준일로(영상·책과 같은 날). 서버 풀이가 없으면 오늘.
  const basisDate = state?.referenceDate ?? today;

  const computed = useMemo(() => {
    if (!input) return null;
    try {
      return buildBrowserReading(input, basisDate);
    } catch {
      return { ok: false as const, message: "이 생년월일로는 계산하지 못했어요. 입력을 다시 확인해 주세요." };
    }
  }, [input, basisDate]);

  const forget = useCallback((message: string, intent: ConsentIntent | null) => {
    forgetReading(sessionRef.current?.id ?? null);
    setSession(null);
    if (intent) setErrors((e) => ({ ...e, [intent === "video" ? "video" : "book"]: message }));
  }, []);

  // 지워졌거나 만료된 풀이(404)는 이 탭에서도 잊는다
  useEffect(() => {
    if (pollError instanceof ApiError && pollError.code === "not_found") {
      forget(EXPIRED_MESSAGE, null);
      setErrors({ video: EXPIRED_MESSAGE, book: EXPIRED_MESSAGE });
    }
  }, [pollError, forget]);

  const setError = (intent: ConsentIntent, message: string | null) =>
    setErrors((e) => ({ ...e, [intent === "video" ? "video" : "book"]: message }));

  async function run(intent: ConsentIntent, current: ReadingSession) {
    setStarting(intent);
    setError(intent, null);
    try {
      setState(await startJob(client, current, intent));
    } catch (error) {
      if (error instanceof ApiError && error.code === "not_found") forget(EXPIRED_MESSAGE, intent);
      else setError(intent, errorMessage(error));
    } finally {
      setStarting(null);
    }
  }

  function request(intent: ConsentIntent) {
    if (needsConsent(session)) setConsentFor(intent);
    else if (session) void run(intent, session);
  }

  async function confirmConsent(choice: ConsentChoice): Promise<string | null> {
    if (!input || !consentFor) return null;
    const intent = consentFor;
    const checked = consentedBody(input, choice, today);
    if (!checked.ok) return checked.message;
    try {
      const created = await client.createReading(checked.body);
      rememberReading(created);
      setSession(created);
      setConsentFor(null);
      void run(intent, created);
      return null;
    } catch (error) {
      return errorMessage(error);
    }
  }

  const startStory = useCallback(
    async (current: ReadingSession) => {
      setStoryStarting(true);
      setStoryError(null);
      try {
        setStateRef.current(await client.startStory(current.id, current.token));
      } catch (error) {
        if (error instanceof ApiError && error.code === "not_found") forget(EXPIRED_MESSAGE, null);
        else setStoryError(errorMessage(error));
      } finally {
        setStoryStarting(false);
      }
    },
    [client, forget],
  );

  // 책 기본편이 끝났는데 영상 B가 아직 시작 전이면 한 번 시작을 부탁한다(이미 시작했으면 서버가 그대로 둔다).
  const basicDone = state?.book.basic.status === "done";
  const storyIdle = state?.story.status === "idle";
  useEffect(() => {
    if (!session || !basicDone || !storyIdle || storyKicked.current === session.id) return;
    storyKicked.current = session.id;
    void startStory(session);
  }, [session, basicDone, storyIdle, startStory]);

  async function downloadStory(): Promise<string | null> {
    if (!session) return EXPIRED_MESSAGE;
    try {
      downloadBlob(await client.downloadStory(session.id, session.token), "story-video.mp4");
      return null;
    } catch (error) {
      if (error instanceof ApiError && error.code === "not_found") forget(EXPIRED_MESSAGE, null);
      return errorMessage(error);
    }
  }

  async function downloadVideo(): Promise<string | null> {
    if (!session) return EXPIRED_MESSAGE;
    try {
      downloadBlob(await client.downloadVideo(session.id, session.token), "saju-video.mp4");
      return null;
    } catch (error) {
      if (error instanceof ApiError && error.code === "not_found") forget(EXPIRED_MESSAGE, "video");
      return errorMessage(error);
    }
  }

  async function deleteAll(): Promise<string | null> {
    if (session) {
      try {
        await client.deleteReading(session.id, session.token);
      } catch (error) {
        // 이미 없으면(404) 지운 것과 같다. 그 밖의 실패는 토큰을 남겨 다시 지울 수 있게 한다.
        if (!(error instanceof ApiError && error.code === "not_found")) return errorMessage(error);
      }
    }
    clearAll();
    setSession(null);
    setInput(null);
    setDeleted(true);
    return null;
  }

  if (deleted) {
    return (
      <Centered>
        <h1 className="text-2xl font-bold">모두 지웠어요</h1>
        <p className="mt-3 text-muted">서버에 보낸 정보와 이 탭에 담아 둔 입력을 지웠어요.</p>
        <Link href="/" className="mt-6 inline-block underline underline-offset-4">
          처음으로
        </Link>
      </Centered>
    );
  }

  if (input === undefined) {
    return (
      <Centered>
        <p className="text-muted" role="status">
          카드를 계산하고 있어요…
        </p>
      </Centered>
    );
  }

  if (input === null || !computed) {
    return (
      <Centered>
        <h1 className="text-2xl font-bold">입력한 내용이 없어요</h1>
        {restoreError && (
          <p className="mt-3 font-semibold" role="alert">
            {restoreError}
          </p>
        )}
        <p className="mt-3 leading-relaxed text-muted">
          입력은 이 탭에만 잠시 담아 두기 때문에, 탭을 닫았거나 새 탭에서 열면 다시 입력해야 해요. 영상이나
          책을 만들었다면 24시간 안에는 이 기기에서 다시 볼 수 있어요.
        </p>
        <Link
          href="/start"
          className="mt-6 inline-flex min-h-12 items-center rounded-full bg-accent px-7 font-semibold text-on-accent"
        >
          입력하러 가기
        </Link>
      </Centered>
    );
  }

  if (!computed.ok) {
    return (
      <Centered>
        <h1 className="text-2xl font-bold">계산하지 못했어요</h1>
        <p className="mt-3 text-muted" role="alert">
          {computed.message}
        </p>
        <Link href="/start" className="mt-6 inline-block underline underline-offset-4">
          입력 고치기
        </Link>
      </Centered>
    );
  }

  const view = computed.value;
  const chapters = state ? readerChapters(state.book, view.concern) : [];
  const pollStopped =
    pollError !== null && !(pollError instanceof ApiError && pollError.code === "not_found");

  return (
    <div className="space-y-10">
      <div className="print:hidden">
        <h1 className="text-2xl font-bold tracking-tight">{view.name} 님의 사주</h1>
        <p className="mt-1 text-sm text-muted">
          {basisDate.replaceAll("-", ".")} 기준으로 이 기기에서 계산했어요.{" "}
          <Link href="/start" className="underline underline-offset-4">
            입력 고치기
          </Link>
        </p>
      </div>

      <div className="print:hidden">
        <NoticeList notices={view.notices} />
      </div>

      {/* 휴대폰에서는 영상·책이 카드 5장 아래라 찾기 어렵다(리뷰 Grok) → 위에 바로 가기. 동의는 그대로 각 패널 버튼에서 받는다 */}
      <nav aria-label="이어서 보기" className="-mt-4 sm:hidden print:hidden">
        <p className="text-sm text-muted">카드 아래에서 영상과 긴 글도 만들 수 있어요.</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {view.reading.cast !== null && (
            <a
              href="#video"
              className="flex min-h-12 items-center justify-center rounded-full border border-line bg-surface px-4 font-semibold"
            >
              나의 사주 여행
            </a>
          )}
          <a
            href="#book"
            className="flex min-h-12 items-center justify-center rounded-full border border-line bg-surface px-4 font-semibold"
          >
            책으로 읽기
          </a>
        </div>
      </nav>

      <div className="print:hidden">
        <CardList cards={view.cards} name={view.name} elementCounts={view.elementCounts} />
      </div>

      {pollStopped && (
        <div role="alert" className="rounded-2xl border border-line px-4 py-3 print:hidden">
          <p className="font-semibold">{errorMessage(pollError)}</p>
          <button
            type="button"
            onClick={retry}
            className="mt-2 min-h-11 rounded-full border border-line px-4 text-sm font-semibold"
          >
            진행 상황 다시 확인
          </button>
        </div>
      )}

      <div className="print:hidden">
        <VideoPanel
          video={state?.video ?? null}
          starting={starting === "video"}
          error={errors.video}
          onStart={() => request("video")}
          onDownload={downloadVideo}
          available={view.reading.cast !== null}
        />
      </div>

      <BookPanel
        name={view.name}
        book={state?.book ?? null}
        chapters={chapters}
        evidence={view.evidence}
        deepTeaser={view.deepTeaser}
        starting={starting === "basic" || starting === "deep" ? starting : null}
        error={errors.book}
        onStart={request}
      />

      <StoryPanel
        story={state?.story ?? null}
        basic={state?.book.basic.status ?? null}
        starting={storyStarting}
        error={storyError}
        onRetry={() => session && void startStory(session)}
        onDownload={downloadStory}
        available={view.reading.cast !== null}
      />

      <DeletePanel expiryText={session ? formatExpiry(session.expiresAt) : null} onDelete={deleteAll} />

      <ConsentSheet
        intent={consentFor}
        concern={concernShape(input)}
        onCancel={() => setConsentFor(null)}
        onConfirm={confirmConsent}
      />
    </div>
  );
}
