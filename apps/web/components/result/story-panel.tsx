"use client";

import type { BookPartState, StoryState } from "@paseo/contract";
import dynamic from "next/dynamic";
import { useState } from "react";

const StoryPlayer = dynamic(() => import("./story-player"), {
  ssr: false,
  loading: () => <div className="aspect-[9/16] w-full animate-pulse rounded-3xl bg-line/40" />,
});

const STEPS = [
  { key: "book", label: "책 기다리는 중" },
  { key: "planning", label: "장면 고르는 중" },
  { key: "rendering", label: "영상 그리는 중" },
  { key: "done", label: "완성" },
] as const;

/** 지금 단계(0~3). 책 기본편이 끝나기 전에는 0. */
export function storyStep(story: StoryState | null, basic: BookPartState["status"] | null): number {
  if (basic !== "done") return 0;
  if (!story || story.status === "idle") return 1;
  if (story.status === "done") return story.fileReady ? 3 : 2;
  if (story.stage === "rendering") return 2;
  return 1;
}

function Steps({ step }: { step: number }) {
  return (
    <ol className="mt-4 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4" aria-label="영상 만드는 단계">
      {STEPS.map((s, index) => {
        const state = index < step || (index === 3 && step === 3) ? "done" : index === step ? "now" : "next";
        return (
          <li
            key={s.key}
            aria-current={state === "now" ? "step" : undefined}
            className={`rounded-2xl border px-3 py-2 text-center ${
              state === "now"
                ? "border-fg font-semibold"
                : state === "done"
                  ? "border-line text-fg"
                  : "border-line text-muted"
            }`}
          >
            {state === "done" ? "✓ " : ""}
            {s.label}
          </li>
        );
      })}
    </ol>
  );
}

const PART_WORDS = { basic: "기본편", deep: "심화편" } as const;

export interface StoryPanelProps {
  story: StoryState | null;
  /** 책 기본편 상태(영상 B는 완성된 책으로만 만든다) */
  basic: BookPartState["status"] | null;
  starting: boolean;
  error: string | null;
  onRetry: () => void;
  onDownload: () => Promise<string | null>;
  /** 배역 계산이 안 되면 영상을 만들 수 없다 */
  available: boolean;
}

/**
 * ④ 내 인생 이야기(영상 B, P23): 책이 완성되면 저절로 만들어진다. 단계 표시 → 미리보기(전체 화면) → MP4 저장.
 * 심화편이 끝나 새 판을 만드는 동안에도 지금 판은 그대로 보고 받을 수 있다. 실패해도 책·다른 영상은 그대로다.
 */
export function StoryPanel({
  story,
  basic,
  starting,
  error,
  onRetry,
  onDownload,
  available,
}: StoryPanelProps) {
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const status = story?.status ?? "idle";
  const active = status === "queued" || status === "running";
  const step = storyStep(story, basic);

  async function download() {
    setDownloading(true);
    setDownloadError(null);
    setDownloadError(await onDownload());
    setDownloading(false);
  }

  return (
    <section
      id="story"
      aria-labelledby="story-title"
      className="scroll-mt-4 rounded-3xl border border-line bg-surface p-5 print:hidden"
    >
      <h2 id="story-title" className="text-xl font-semibold">
        내 인생 이야기
      </h2>
      <p className="mt-1 leading-relaxed text-muted">
        완성된 책의 내용만으로 장면을 골라 자막과 그림으로 엮은 1분 세로 영상이에요. 소리 없이도 자막으로
        따라갈 수 있어요. 책이 완성되면 저절로 만들어져요.
      </p>

      {!available && (
        <p className="mt-4 text-sm text-muted">
          이 생년월일로는 영상을 만들 수 없어요. 책은 그대로 볼 수 있어요.
        </p>
      )}

      {available && status !== "failed" && !(status === "done" && story?.fileReady) && (
        <div role="status" aria-live="polite">
          <Steps step={step} />
          {basic !== "done" && (
            <p className="mt-3 text-sm text-muted">
              아래 &lsquo;책으로 읽기&rsquo;에서 책 기본편을 만들면 이어서 시작해요.
            </p>
          )}
          {active && (
            <p className="mt-3 text-sm text-muted">몇 분 걸릴 수 있어요. 기다리는 동안 책을 읽으셔도 돼요.</p>
          )}
        </div>
      )}

      {story?.updating && (
        <p className="mt-3 text-sm text-muted" role="status">
          심화편까지 담은 새 판을 만들고 있어요. 그동안은{" "}
          {story.sourceParts.map((p) => PART_WORDS[p]).join("·")}으로 만든 지금 판을 보여 드려요.
        </p>
      )}

      {story?.props && (
        <div className="mx-auto mt-5 w-full max-w-[360px]">
          <StoryPlayer props={story.props} />
          <p className="mt-2 text-center text-xs text-muted">
            {story.sourceParts.map((p) => PART_WORDS[p]).join("·")} 내용으로 만들었어요
          </p>
        </div>
      )}

      {story?.fileReady && (
        <div className="mt-4">
          <button
            type="button"
            onClick={download}
            disabled={downloading}
            className="min-h-12 w-full rounded-full border border-fg px-6 font-semibold disabled:opacity-60 sm:w-auto"
          >
            {downloading ? "받는 중…" : "MP4 저장"}
          </button>
          {downloadError && (
            <p role="alert" className="mt-2 text-sm font-semibold">
              {downloadError}
            </p>
          )}
        </div>
      )}

      {available && status === "failed" && (
        <div className="mt-4" role="alert">
          <p className="font-semibold">{story?.error ?? "영상을 끝까지 만들지 못했어요."}</p>
          <p className="mt-1 text-sm text-muted">책과 다른 영상은 그대로 볼 수 있어요.</p>
          <button
            type="button"
            onClick={onRetry}
            disabled={starting}
            className="mt-3 min-h-12 rounded-full border border-fg px-6 font-semibold disabled:opacity-60"
          >
            {starting ? "요청하는 중…" : "다시 만들기"}
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-3 flex items-start gap-2 text-sm font-semibold">
          <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full bg-el-fire" />
          {error}
        </p>
      )}
    </section>
  );
}
