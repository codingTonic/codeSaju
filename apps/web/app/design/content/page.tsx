import type { Metadata } from "next";
import Link from "next/link";
import { BookPlanView } from "@/components/reading/book-plan-view";
import { CardView } from "@/components/reading/card-view";
import { StoryboardView } from "@/components/reading/storyboard-view";
import { ThemeToggle } from "@/components/theme-toggle";
import { buildBookPlan } from "@/lib/book-plan";
import { buildCards } from "@/lib/cards";
import { CONCERN_KINDS, CONCERN_LABELS, type Concern, type ConcernKind } from "@/lib/concern";
import { buildNotices } from "@/lib/notices";
import { sampleFullReading } from "@/lib/sample-reading";
import { buildStoryboard } from "@/lib/storyboard";

export const metadata: Metadata = {
  title: "콘텐츠 설계 시안",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

function parseConcern(kind: string | undefined, text: string | undefined): Concern {
  if (!CONCERN_KINDS.includes(kind as ConcernKind)) return null;
  return { kind: kind as ConcernKind, hasText: text !== "0" };
}

function href(kind: ConcernKind | null, hasText: boolean): string {
  if (!kind) return "?";
  return hasText ? `?concern=${kind}` : `?concern=${kind}&text=0`;
}

export default async function ContentDesignPage({
  searchParams,
}: {
  searchParams: Promise<{ concern?: string; text?: string }>;
}) {
  const params = await searchParams;
  const concern = parseConcern(params.concern, params.text);
  const reading = sampleFullReading();
  const notices = buildNotices(reading);
  const cards = buildCards(reading, concern);
  const board = buildStoryboard(reading, concern);
  const book = buildBookPlan(reading, concern);
  const hasText = concern?.hasText ?? true;

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-10 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-3">
          <div>
            <p className="text-sm font-semibold">콘텐츠 설계 시안 (3단계 · 리뷰 반영판)</p>
            <p className="text-xs text-muted">
              예시 인물 {reading.name} · 실제 계산 결과 · 설계 문서 docs/content/design.md
            </p>
          </div>
          <ThemeToggle />
        </div>
        <nav className="mx-auto flex max-w-6xl flex-wrap gap-2 px-5 pb-3 text-sm" aria-label="고민 종류">
          <span className="py-1 text-muted">고민:</span>
          {[null, ...CONCERN_KINDS].map((kind) => (
            <Link
              key={kind ?? "none"}
              href={href(kind, hasText)}
              className={`rounded-full border px-3 py-1 ${
                kind === (concern?.kind ?? null) ? "border-fg font-semibold" : "border-line text-muted"
              }`}
            >
              {kind ? CONCERN_LABELS[kind] : "없음"}
            </Link>
          ))}
          {concern && (
            <Link
              href={href(concern.kind, !concern.hasText)}
              className="rounded-full border border-dashed border-line px-3 py-1 text-muted"
            >
              {concern.hasText ? "글 있음 → 종류만" : "종류만 → 글 있음"}
            </Link>
          )}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl space-y-14 px-5 py-8">
        {notices.length > 0 && (
          <section
            aria-label="계산 안내"
            className="rounded-2xl border border-line bg-surface px-4 py-3 text-sm"
          >
            {notices.map((notice) => (
              <p key={notice.id}>
                {notice.text}
                {notice.toggle && <span className="ml-2 text-xs text-muted underline">{notice.toggle}</span>}
              </p>
            ))}
          </section>
        )}

        <section>
          <h2 className="text-xl font-semibold">① 카드 {cards.length}장 · AI 없이 즉시 · 동의 없이</h2>
          <p className="mt-1 text-sm text-muted">
            공유 이미지 비율 4:5. 강조색 버튼은 첫 카드에만. 카드 3은 고민 종류가 있으면 '고민의 방향', 없으면
            '힘의 균형'.
          </p>
          <div className="mt-5 flex snap-x gap-4 overflow-x-auto pb-4">
            {cards.map((card, index) => (
              <div key={card.key} className="w-[300px] shrink-0 snap-start">
                <CardView
                  card={card}
                  index={index}
                  elementCounts={reading.chart.elementCounts}
                  primary={index === 0}
                />
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-xl font-semibold">
            ② 숏폼{" "}
            {board ? `${board.scenes.length}장면 · ${board.totalSeconds}초` : "· 만들 수 없음(카드는 그대로)"}
          </h2>
          <p className="mt-1 text-sm text-muted">
            장면과 배역은 계산이 정하고, AI는 장면마다 자막 한두 줄만 써요. "영상 만들기"를 누를 때 AI 전송
            동의를 받아요. 그림은 5단계에서 새로 그려요.
          </p>
          {board && (
            <div className="mt-5">
              <StoryboardView board={board} />
            </div>
          )}
        </section>

        <section>
          <h2 className="text-xl font-semibold">③ 책형 리포트</h2>
          <p className="mt-1 text-sm text-muted">
            근거 칸(원국표·오행·렌즈별 용신·대운·세운·월운·합충)은 서버가 계산값으로 그리고 AI가 쓰지 않아요.
          </p>
          <div className="mt-5">
            <BookPlanView plan={book} />
          </div>
        </section>
      </main>
    </div>
  );
}
