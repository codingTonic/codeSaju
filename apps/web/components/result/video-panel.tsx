"use client";

import type { VideoState } from "@paseo/contract";
import dynamic from "next/dynamic";
import { useState } from "react";

const VideoPlayer = dynamic(() => import("./video-player"), {
  ssr: false,
  loading: () => <div className="aspect-[9/16] w-full animate-pulse rounded-3xl bg-line/40" />,
});

const STEPS = [
  { key: "writing", label: "자막 쓰는 중" },
  { key: "rendering", label: "영상 그리는 중" },
  { key: "done", label: "완성" },
] as const;

function currentStep(video: VideoState): number {
  if (video.status === "done") return video.fileReady ? 2 : 1;
  if (video.stage === "rendering") return 1;
  return 0;
}

function Steps({ video }: { video: VideoState }) {
  const step = currentStep(video);
  return (
    <ol className="mt-4 grid grid-cols-3 gap-2 text-sm" aria-label="영상 만드는 단계">
      {STEPS.map((s, index) => {
        const state = index < step || (index === 2 && step === 2) ? "done" : index === step ? "now" : "next";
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

export interface VideoPanelProps {
  video: VideoState | null;
  /** 시작·이어서 쓰기 요청 중 */
  starting: boolean;
  error: string | null;
  onStart: () => void;
  onDownload: () => Promise<string | null>;
  /** 배역 계산이 안 되면 영상 버튼을 숨긴다(T15) */
  available: boolean;
}

/** ② 숏폼: 만들기 → 단계 표시 → 미리보기(자막이 끝나면) → MP4 저장(파일이 준비되면). */
export function VideoPanel({ video, starting, error, onStart, onDownload, available }: VideoPanelProps) {
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const status = video?.status ?? "idle";
  const active = status === "queued" || status === "running";

  async function download() {
    setDownloading(true);
    setDownloadError(null);
    setDownloadError(await onDownload());
    setDownloading(false);
  }

  return (
    <section
      id="video"
      aria-labelledby="video-title"
      className="scroll-mt-4 rounded-3xl border border-line bg-surface p-5"
    >
      <h2 id="video-title" className="text-xl font-semibold">
        나의 사주 여행
      </h2>
      <p className="mt-1 leading-relaxed text-muted">
        카드 내용을 캐릭터와 그림, 자막으로 엮은 1분 안쪽의 세로 영상이에요. 고민 글은 이 영상에 넣지 않아요.
      </p>

      {!available && (
        <p className="mt-4 text-sm text-muted">
          이 생년월일로는 영상을 만들 수 없어요. 카드와 책은 볼 수 있어요.
        </p>
      )}

      {available && status === "idle" && (
        <button
          type="button"
          onClick={onStart}
          disabled={starting}
          className="mt-5 min-h-12 w-full rounded-full bg-accent px-6 font-semibold text-on-accent disabled:opacity-60 sm:w-auto"
        >
          {starting ? "요청하는 중…" : "영상 만들기"}
        </button>
      )}

      {video && status !== "idle" && status !== "failed" && (
        <div role="status" aria-live="polite">
          <Steps video={video} />
          {status === "queued" && (
            <p className="mt-3 text-sm text-muted">차례를 기다리고 있어요. 곧 시작해요.</p>
          )}
          {active && (
            <p className="mt-3 text-sm text-muted">
              몇 분 걸릴 수 있어요. 기다리는 동안 카드를 보셔도 돼요. 탭을 닫아도 24시간 안에는 이 기기에서
              다시 볼 수 있어요.
            </p>
          )}
        </div>
      )}

      {video?.props && (
        <div className="mx-auto mt-5 w-full max-w-[360px]">
          <VideoPlayer props={video.props} />
        </div>
      )}

      {video?.fileReady && (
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

      {status === "failed" && (
        <div className="mt-4" role="alert">
          <p className="font-semibold">{video?.error ?? "영상을 끝까지 만들지 못했어요."}</p>
          <p className="mt-1 text-sm text-muted">카드와 책은 그대로 볼 수 있어요.</p>
          <button
            type="button"
            onClick={onStart}
            disabled={starting}
            className="mt-3 min-h-12 rounded-full border border-fg px-6 font-semibold disabled:opacity-60"
          >
            {starting ? "요청하는 중…" : "이어서 쓰기"}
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
