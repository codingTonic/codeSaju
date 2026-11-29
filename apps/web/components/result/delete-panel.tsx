"use client";

import { useState } from "react";

/** '내 정보 지우기': 서버 풀이(있으면)를 지우고 이 탭의 입력·권한 값과 이 기기의 다시 보기 정보도 지운다(04 문서 2.3, P18). */
export function DeletePanel({
  expiryText,
  onDelete,
}: {
  /** 서버 풀이가 있을 때 보관 끝 시각, 없으면 null */
  expiryText: string | null;
  onDelete: () => Promise<string | null>;
}) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    setBusy(true);
    setError(null);
    const message = await onDelete();
    setBusy(false);
    if (message) setError(message);
  }

  return (
    <section aria-labelledby="delete-title" className="rounded-3xl border border-line px-5 py-5 print:hidden">
      <h2 id="delete-title" className="text-lg font-semibold">
        내 정보
      </h2>
      <p className="mt-1 text-[15px] leading-relaxed text-muted">
        {expiryText
          ? `영상·책을 만들려고 보낸 정보는 ${expiryText}에 서버에서 저절로 지워져요. 그때까지 이 기기에는 다시 보기 정보(생년월일 아님)만 남아요.`
          : "아직 서버로 보낸 정보는 없어요. 입력한 내용은 이 탭에만 있고, 탭을 닫으면 사라져요."}
      </p>
      {!confirming ? (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="mt-4 min-h-11 rounded-full border border-line px-4 text-sm font-semibold"
        >
          내 정보 지우기
        </button>
      ) : (
        <div className="mt-4 rounded-2xl border border-line px-4 py-3">
          <p className="text-[15px]">
            {expiryText
              ? "서버에 있는 풀이·영상·책과 이 탭의 입력, 이 기기의 다시 보기 정보를 지금 모두 지워요. 지우면 되돌릴 수 없어요."
              : "이 탭에 담아 둔 입력과 카드를 지워요."}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={remove}
              disabled={busy}
              className="min-h-11 rounded-full bg-fg px-4 text-sm font-semibold text-bg disabled:opacity-60"
            >
              {busy ? "지우는 중…" : "네, 지울게요"}
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              disabled={busy}
              className="min-h-11 rounded-full border border-line px-4 text-sm font-semibold"
            >
              그만두기
            </button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm font-semibold">
          {error}
        </p>
      )}
    </section>
  );
}
