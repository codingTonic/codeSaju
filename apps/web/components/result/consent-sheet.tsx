"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import {
  type ConcernShape,
  type ConsentChoice,
  type ConsentIntent,
  canConfirm,
  consentCopy,
  NO_CONSENT,
} from "@/lib/client/consent";

export type { ConsentIntent };

/**
 * AI 전송 동의 + 만 18세 이상 확인(영상·책을 처음 요청할 때 한 번, 결정 M1). 문구는 연 버튼(영상·책)과 적은 고민에 따라
 * 실제로 보내는 것만 적는다(consentCopy). 법률 문구(AI 생성물 고지·국외 이전)는 공개 전 전문가 확인 대상이다(결정 P6).
 */
export function ConsentSheet({
  intent,
  concern,
  onCancel,
  onConfirm,
}: {
  intent: ConsentIntent | null;
  /** 입력한 고민의 모양(없음·종류만·글까지) */
  concern: ConcernShape;
  onCancel: () => void;
  /** 실패하면 보여 줄 문구, 성공하면 null */
  onConfirm: (choice: ConsentChoice) => Promise<string | null>;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [choice, setChoice] = useState<ConsentChoice>(NO_CONSENT);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const titleId = useId();
  const aiId = useId();
  const adultId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (intent && !dialog.open) {
      setChoice(NO_CONSENT);
      setError(null);
      setBusy(false);
      dialog.showModal();
    } else if (!intent && dialog.open) {
      dialog.close();
    }
  }, [intent]);

  async function confirm() {
    if (!canConfirm(choice) || busy) return;
    setBusy(true);
    setError(null);
    const message = await onConfirm(choice);
    setBusy(false);
    if (message) setError(message);
  }

  const copy = consentCopy(intent ?? "video", concern);
  const word = copy.word;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
      className="m-auto mb-0 w-full max-w-xl rounded-t-[28px] border border-line bg-surface p-0 text-fg backdrop:bg-black/60 sm:mb-auto sm:rounded-[28px]"
    >
      <div className="max-h-[85dvh] overflow-y-auto px-5 pt-6 pb-5">
        <h2 id={titleId} className="text-xl font-semibold">
          {word}을 만들기 전에 확인해 주세요
        </h2>
        <p className="mt-2 leading-relaxed text-muted">
          카드는 이 기기에서 계산했지만, {word}은 서버와 AI가 함께 만들어요. 그래서 이때 처음으로 정보가 이
          기기 밖으로 나가요.
        </p>

        <dl className="mt-5 space-y-4 text-[15px] leading-relaxed">
          <div>
            <dt className="font-semibold">서버로 보내는 것</dt>
            <dd className="mt-1 text-muted">{copy.server}</dd>
          </div>
          <div>
            <dt className="font-semibold">AI에 보내는 것</dt>
            <dd className="mt-1 text-muted">{copy.ai}</dd>
            <dd className="mt-1 text-muted">{copy.other}</dd>
          </div>
          <div>
            <dt className="font-semibold">얼마나 두나요</dt>
            <dd className="mt-1 text-muted">
              서버에 보낸 정보는 24시간 뒤 저절로 지워져요. 그 전에도 결과 화면 아래 &lsquo;내 정보
              지우기&rsquo;로 바로 지울 수 있어요.
            </dd>
          </div>
          <div>
            <dt className="font-semibold">이 기기에 남는 것</dt>
            <dd className="mt-1 text-muted">
              이 기기에 24시간 동안 다시 보기 정보(생년월일 아님)를 저장해요. 탭을 닫아도 이 기기에서 만든
              영상·책을 다시 볼 수 있고, &lsquo;내 정보 지우기&rsquo;를 누르면 바로 지워져요.
            </dd>
          </div>
          <div>
            <dt className="font-semibold">영상 미리보기의 글꼴</dt>
            <dd className="mt-1 text-muted">
              영상 미리보기를 띄우면 글꼴 파일을 Google Fonts에서 받아 와요. 이때 접속 주소(IP)가 Google에
              전해지지만, 입력한 정보는 가지 않아요.
            </dd>
          </div>
        </dl>

        <div className="mt-6 space-y-3">
          <label htmlFor={aiId} className="flex min-h-11 cursor-pointer items-start gap-3">
            <input
              id={aiId}
              type="checkbox"
              className="mt-0.5 size-5 shrink-0 accent-current"
              checked={choice.aiConsent}
              onChange={(e) => setChoice((c) => ({ ...c, aiConsent: e.target.checked }))}
            />
            <span>
              {copy.checkbox} <span className="text-muted">(필수)</span>
            </span>
          </label>
          <label htmlFor={adultId} className="flex min-h-11 cursor-pointer items-start gap-3">
            <input
              id={adultId}
              type="checkbox"
              className="mt-0.5 size-5 shrink-0 accent-current"
              checked={choice.adult}
              onChange={(e) => setChoice((c) => ({ ...c, adult: e.target.checked }))}
            />
            <span>
              만 18세 이상이에요. <span className="text-muted">(필수 · 생년월일로 한 번 더 확인해요)</span>
            </span>
          </label>
        </div>

        <p className="mt-5 rounded-2xl border border-dashed border-line px-4 py-3 text-sm text-muted">
          <span className="font-semibold text-fg">공개 전 전문가 확인 필요</span> · 이 동의 안내와 AI 생성물
          표시 문구는 서비스를 공개하기 전에 법률 전문가의 확인을 받아 고칠 수 있어요.{" "}
          <Link href="/privacy" target="_blank" rel="noopener" className="underline underline-offset-4">
            개인정보 처리방침
          </Link>
        </p>

        {error && (
          <p role="alert" className="mt-4 flex items-start gap-2 text-sm font-semibold">
            <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full bg-el-fire" />
            {error}
          </p>
        )}

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="min-h-12 rounded-full border border-line px-6 font-semibold disabled:opacity-60"
          >
            취소
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={!canConfirm(choice) || busy}
            aria-disabled={!canConfirm(choice) || busy}
            className="min-h-12 rounded-full bg-accent px-6 font-semibold text-on-accent disabled:opacity-50"
          >
            {busy ? "보내는 중…" : "동의하고 만들기"}
          </button>
        </div>
      </div>
    </dialog>
  );
}
