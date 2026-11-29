"use client";

import type { BookPartState } from "@paseo/contract";
import { useState } from "react";
import { AI_NOTICE, bookLayout, buildBookHtml, type ReaderChapter } from "@/lib/client/book";
import { downloadBlob } from "@/lib/client/card-image";

function ChapterView({ chapter }: { chapter: ReaderChapter }) {
  const headingId = `chapter-${chapter.part}-${chapter.id}`;
  return (
    <article aria-labelledby={headingId} className="break-inside-auto py-8 first:pt-2">
      <p className="text-sm text-muted">{chapter.label}</p>
      <h3 id={headingId} className="mt-1 font-serif text-[22px] leading-snug font-semibold">
        {chapter.title}
      </h3>
      {chapter.status === "pending" && (
        <p className="mt-4 animate-pulse text-muted print:hidden">이 장을 쓰고 있어요…</p>
      )}
      {chapter.status === "failed" && (
        <p className="mt-4 text-muted print:hidden">
          이 장은 아직 쓰지 못했어요. 아래 &lsquo;이어서 쓰기&rsquo;로 다시 써요.
        </p>
      )}
      {chapter.status === "done" && (
        <>
          <div className="mt-4 space-y-4 font-serif text-[17px] leading-[1.9]">
            {chapter.paragraphs.map((paragraph, index) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: 문단은 순서가 곧 정체성이고 바뀌지 않는다
              <p key={index}>{paragraph}</p>
            ))}
          </div>
          {chapter.actions.length > 0 && (
            <aside className="mt-6 rounded-2xl border border-line px-4 py-3" aria-label="해 볼 일">
              <ul className="space-y-2 text-[15px] leading-relaxed">
                {chapter.actions.map((action) => (
                  <li key={action.label}>
                    <span className="font-semibold">{action.label}</span> <span>{action.text}</span>
                  </li>
                ))}
              </ul>
            </aside>
          )}
          {chapter.safety.map((note) => (
            <p key={note} className="mt-4 text-sm leading-relaxed text-muted">
              {note}
            </p>
          ))}
        </>
      )}
    </article>
  );
}

function PartStatus({
  part,
  state,
  starting,
  onRetry,
}: {
  part: "basic" | "deep";
  state: BookPartState;
  starting: boolean;
  onRetry: () => void;
}) {
  const name = part === "basic" ? "기본편" : "심화편";
  if (state.status === "queued" || state.status === "running") {
    const done = state.chapters.filter((c) => c.status === "done").length;
    return (
      <div role="status" aria-live="polite" className="mt-4 text-sm text-muted print:hidden">
        <p>
          {state.status === "queued"
            ? `${name}을 쓸 차례를 기다리고 있어요.`
            : `${name}을 쓰는 중이에요${state.chapters.length > 0 ? ` (${done}/${state.chapters.length}장)` : ""}. 다 쓴 장부터 바로 보여 드려요.`}
        </p>
        <p className="mt-1">
          한 편을 쓰는 데 1분쯤 걸려요. 기다리는 동안 카드나 영상을 보셔도 되고, 탭을 닫아도 24시간 안에는 이
          기기에서 이어서 볼 수 있어요.
        </p>
      </div>
    );
  }
  if (state.status === "failed") {
    return (
      <div role="alert" className="mt-4 rounded-2xl border border-line px-4 py-3 print:hidden">
        <p className="font-semibold">{state.error ?? `${name}을 끝까지 쓰지 못했어요.`}</p>
        <p className="mt-1 text-sm text-muted">다 쓴 장은 그대로 두고, 남은 장만 이어서 써요.</p>
        <button
          type="button"
          onClick={onRetry}
          disabled={starting}
          className="mt-3 min-h-12 rounded-full border border-fg px-6 font-semibold disabled:opacity-60"
        >
          {starting ? "요청하는 중…" : "이어서 쓰기"}
        </button>
      </div>
    );
  }
  return null;
}

export interface BookPanelProps {
  name: string;
  book: { basic: BookPartState; deep: BookPartState } | null;
  chapters: ReaderChapter[];
  evidence: string[];
  deepTeaser: string;
  starting: "basic" | "deep" | null;
  error: string | null;
  onStart: (part: "basic" | "deep") => void;
}

/** ③ 책: 기본편 → '더 깊이 읽기' 심화편(P10). 장은 다 쓰는 대로 나온다. PDF(인쇄)와 HTML로 저장. */
export function BookPanel({
  name,
  book,
  chapters,
  evidence,
  deepTeaser,
  starting,
  error,
  onStart,
}: BookPanelProps) {
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const [introOpen, setIntroOpen] = useState(false);
  const layout = bookLayout(chapters);
  const basic = book?.basic.status ?? "idle";
  const deep = book?.deep.status ?? "idle";
  const hasDone = chapters.some((c) => c.status === "done");

  function print() {
    setEvidenceOpen(true);
    setIntroOpen(true);
    // 근거 칸·접어 둔 서두를 펼친 뒤 인쇄 창을 연다(다음 그림 뒤)
    requestAnimationFrame(() => window.print());
  }

  function saveHtml() {
    const html = buildBookHtml({ nickname: name, chapters, evidence });
    downloadBlob(new Blob([html], { type: "text/html;charset=utf-8" }), "saju-book.html");
  }

  return (
    <section
      id="book"
      aria-labelledby="book-title"
      className="-mx-2 scroll-mt-4 rounded-3xl border border-line bg-surface px-4 py-5 sm:mx-0 sm:p-6 print:border-0 print:bg-transparent print:p-0"
    >
      <h2 id="book-title" className="text-xl font-semibold print:text-2xl">
        <span className="print:hidden">책으로 읽기</span>
        <span className="hidden print:inline">{name} 님의 사주 책</span>
      </h2>
      <p className="mt-1 leading-relaxed text-muted print:hidden">
        카드에서 짧게 말한 내용을 이유와 할 일까지 풀어 쓴 긴 글이에요. 고민을 적었다면 그 고민부터 답해요.
      </p>

      {basic === "idle" && (
        <button
          type="button"
          onClick={() => onStart("basic")}
          disabled={starting !== null}
          className="mt-5 min-h-12 w-full rounded-full border border-fg px-6 font-semibold disabled:opacity-60 sm:w-auto"
        >
          {starting === "basic" ? "요청하는 중…" : "책으로 읽기"}
        </button>
      )}

      {book && (
        <PartStatus
          part="basic"
          state={book.basic}
          starting={starting === "basic"}
          onRetry={() => onStart("basic")}
        />
      )}

      {chapters.length > 0 && (
        <>
          <p className="mt-5 text-sm text-muted">{AI_NOTICE}</p>
          <div className="mt-2 divide-y divide-line">
            {layout.lead.map((chapter) => (
              <ChapterView key={`${chapter.part}-${chapter.id}`} chapter={chapter} />
            ))}
            {layout.folded && (
              <details open={introOpen} onToggle={(e) => setIntroOpen(e.currentTarget.open)} className="py-4">
                <summary className="flex min-h-11 cursor-pointer items-center font-semibold print:hidden">
                  바탕 먼저 읽기 <span className="ml-2 text-sm font-normal text-muted">들어가며</span>
                </summary>
                <ChapterView chapter={layout.folded} />
              </details>
            )}
            {layout.rest.map((chapter) => (
              <ChapterView key={`${chapter.part}-${chapter.id}`} chapter={chapter} />
            ))}
          </div>
        </>
      )}

      {basic === "done" && deep === "idle" && (
        <div className="mt-4 rounded-2xl border border-line px-4 py-4 print:hidden">
          <p className="leading-relaxed">{deepTeaser}</p>
          <button
            type="button"
            onClick={() => onStart("deep")}
            disabled={starting !== null}
            className="mt-3 min-h-12 rounded-full border border-fg px-6 font-semibold disabled:opacity-60"
          >
            {starting === "deep" ? "요청하는 중…" : "더 깊이 읽기"}
          </button>
        </div>
      )}

      {book && (
        <PartStatus
          part="deep"
          state={book.deep}
          starting={starting === "deep"}
          onRetry={() => onStart("deep")}
        />
      )}

      {error && (
        <p role="alert" className="mt-3 flex items-start gap-2 text-sm font-semibold print:hidden">
          <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full bg-el-fire" />
          {error}
        </p>
      )}

      {hasDone && (
        <>
          <details
            open={evidenceOpen}
            onToggle={(e) => setEvidenceOpen(e.currentTarget.open)}
            className="mt-6 rounded-2xl border border-line px-4 py-3"
          >
            <summary className="cursor-pointer font-semibold">해석 근거 자세히 보기</summary>
            <p className="mt-2 text-sm text-muted">
              이 기기에서 계산한 값이에요. 책의 글은 이 값을 바탕으로 썼어요.
            </p>
            <ul className="mt-2 space-y-1 text-sm leading-relaxed">
              {evidence.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </details>
          <div className="mt-5 flex flex-wrap gap-2 print:hidden">
            <button
              type="button"
              onClick={print}
              className="min-h-11 rounded-full border border-line px-4 text-sm font-semibold"
            >
              PDF로 저장
            </button>
            <button
              type="button"
              onClick={saveHtml}
              className="min-h-11 rounded-full border border-line px-4 text-sm font-semibold"
            >
              HTML 파일로 내려받기
            </button>
          </div>
          <p className="mt-2 text-sm text-muted print:hidden">
            &lsquo;PDF로 저장&rsquo;을 누르면 인쇄 창이 열려요. 프린터 대신 &lsquo;PDF로 저장&rsquo;을
            고르세요.
          </p>
        </>
      )}
    </section>
  );
}
