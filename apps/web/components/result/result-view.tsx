"use client";

import { koreanToday } from "@paseo/content";
import type { ReadingRequestBody, ReadingStateResponse } from "@paseo/contract";
import Link from "next/link";
import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { ApiError, createApiClient, errorMessage } from "@/lib/client/api";
import { readerChapters } from "@/lib/client/book";
import { downloadBlob } from "@/lib/client/card-image";
import { type ConsentChoice, consentedBody, needsConsent } from "@/lib/client/consent";
import { buildBrowserReading, formatExpiry } from "@/lib/client/reading-model";
import {
  clearAll,
  clearSession,
  loadInput,
  loadSession,
  type ReadingSession,
  saveSession,
} from "@/lib/client/storage";
import { useReadingState } from "@/lib/client/use-reading-state";
import { BookPanel } from "./book-panel";
import { CardList } from "./card-list";
import { type ConsentIntent, ConsentSheet } from "./consent-sheet";
import { DeletePanel } from "./delete-panel";
import { NoticeList } from "./notice-list";
import { VideoPanel } from "./video-panel";

const EXPIRED_MESSAGE = "보관 시간이 지나 서버의 풀이가 지워졌어요. 다시 만들려면 버튼을 눌러 주세요.";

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
  const [deleted, setDeleted] = useState(false);
  const { state, setState, pollError, retry } = useReadingState(client, session);

  useEffect(() => {
    setInput(loadInput());
    setSession(loadSession());
  }, []);

  const computed = useMemo(() => {
    if (!input) return null;
    try {
      return buildBrowserReading(input, today);
    } catch {
      return { ok: false as const, message: "이 생년월일로는 계산하지 못했어요. 입력을 다시 확인해 주세요." };
    }
  }, [input, today]);

  const forget = useCallback((message: string, intent: ConsentIntent | null) => {
    clearSession();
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
      saveSession(created);
      setSession(created);
      setConsentFor(null);
      void run(intent, created);
      return null;
    } catch (error) {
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
        <p className="mt-3 leading-relaxed text-muted">
          입력은 이 탭에만 잠시 담아 두기 때문에, 탭을 닫았거나 새 탭에서 열면 다시 입력해야 해요.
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
          {today.replaceAll("-", ".")} 기준으로 이 기기에서 계산했어요.{" "}
          <Link href="/start" className="underline underline-offset-4">
            입력 고치기
          </Link>
        </p>
      </div>

      <div className="print:hidden">
        <NoticeList notices={view.notices} />
      </div>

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

      <DeletePanel expiryText={session ? formatExpiry(session.expiresAt) : null} onDelete={deleteAll} />

      <ConsentSheet intent={consentFor} onCancel={() => setConsentFor(null)} onConfirm={confirmConsent} />
    </div>
  );
}
