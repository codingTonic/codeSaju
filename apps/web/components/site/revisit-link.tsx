"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { formatRevisitUntil } from "@/lib/client/reading-model";
import { loadRevisit, openRevisit, type ReadingSession } from "@/lib/client/storage";

/** 24시간 안에 이 기기에서 만든 풀이가 있으면 다시 보기 버튼을 보여 준다(P18). 기기에는 id·토큰·만료 시각만 있다. */
export function RevisitLink({ className = "" }: { className?: string }) {
  const router = useRouter();
  const [entry, setEntry] = useState<ReadingSession | null>(null);

  useEffect(() => {
    setEntry(loadRevisit());
  }, []);

  if (!entry) return null;
  const until = formatRevisitUntil(entry.expiresAt);

  return (
    <div className={className}>
      <button
        type="button"
        onClick={() => {
          openRevisit(entry);
          router.push("/result");
        }}
        className="inline-flex min-h-12 items-center rounded-full border border-fg px-6 font-semibold"
      >
        최근 풀이 다시 보기{until ? ` (${until}까지)` : ""}
      </button>
      <p className="mt-2 text-sm text-muted">
        이 기기에서 만든 영상·책을 24시간 동안 다시 볼 수 있어요. 생년월일은 이 기기에 저장하지 않아요.
      </p>
    </div>
  );
}
