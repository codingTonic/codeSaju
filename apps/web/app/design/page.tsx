import type { Metadata } from "next";
import { BookExcerpt } from "@/components/reading/book-excerpt";
import { ReadingCard } from "@/components/reading/reading-card";
import { ShortFrame } from "@/components/reading/short-frame";
import { ThemeToggle } from "@/components/theme-toggle";
import { contrast, contrastGrade } from "@/lib/contrast";
import { sampleReading } from "@/lib/sample-reading";
import { THEME_TOKENS, type ThemeMode } from "@/lib/theme-tokens";

export const metadata: Metadata = {
  title: "디자인 시안",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const MODES: ThemeMode[] = ["light", "dark"];

function Ratio({ a, b }: { a: string; b: string }) {
  const value = contrast(a, b);
  return (
    <span>
      {value.toFixed(1)}:1 <span className="text-muted">· {contrastGrade(value)}</span>
    </span>
  );
}

export default function DesignPage() {
  const reading = sampleReading();
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-10 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3">
          <div>
            <p className="text-sm font-semibold">디자인 시안</p>
            <p className="text-xs text-muted">라이트 = 따뜻한 에디토리얼 · 다크 = 크리에이티브 엣지</p>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-8">
        <h1 className="text-2xl font-semibold tracking-tight">나란히 보기</h1>
        <p className="mt-1 text-sm text-muted">
          모바일 폭(390px)으로 같은 화면을 두 테마로 그렸어요. 카드의 값은 예시 인물 "하루"의 실제 계산
          결과예요.
        </p>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          {MODES.map((mode) => (
            <section
              key={mode}
              data-theme={mode}
              className="rounded-[36px] border border-line bg-bg p-4 text-fg sm:p-6"
            >
              <div className="mb-4 flex items-baseline justify-between">
                <h2 className="text-lg font-semibold">
                  {mode === "light" ? "라이트" : "다크"} · {THEME_TOKENS[mode].name}
                </h2>
                <span className="text-xs text-muted">{THEME_TOKENS[mode].source}</span>
              </div>
              <div className="mx-auto max-w-[390px] space-y-5">
                <ReadingCard reading={reading} />
                <ShortFrame badge="타고난 모습" caption="봄볕 아래 작은 풀꽃 하나가 조용히 고개를 들었어요" />
                <BookExcerpt />
              </div>
            </section>
          ))}
        </div>

        <h2 className="mt-12 text-xl font-semibold">대비 점검 (WCAG)</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead className="text-muted">
              <tr>
                <th className="py-2 font-normal">조합</th>
                <th className="py-2 font-normal">라이트</th>
                <th className="py-2 font-normal">다크</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {(
                [
                  ["본문 글자 / 바탕", "text", "bg"],
                  ["본문 글자 / 카드 면", "text", "surface"],
                  ["보조 글자 / 카드 면", "textMuted", "surface"],
                  ["버튼 글자 / 강조색", "onAccent", "accent"],
                  ["강조색 / 바탕", "accent", "bg"],
                ] as const
              ).map(([label, fg, bg]) => (
                <tr key={label}>
                  <td className="py-2">{label}</td>
                  {MODES.map((mode) => (
                    <td key={mode} className="py-2">
                      <Ratio a={THEME_TOKENS[mode][fg]} b={THEME_TOKENS[mode][bg]} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
