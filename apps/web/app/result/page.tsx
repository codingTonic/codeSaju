import type { Metadata } from "next";
import { ResultView } from "@/components/result/result-view";
import { SiteFooter, SiteHeader } from "@/components/site/site-header";

export const metadata: Metadata = {
  title: "내 사주 결과 · codeSaju",
  robots: { index: false, follow: false },
};

/** 입력은 이 탭의 sessionStorage에만 있으므로 결과는 브라우저에서 계산해 그린다(결정 P8). */
export default function ResultPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-5 pt-8 print:max-w-none print:px-0 print:pt-0">
        <ResultView />
      </main>
      <SiteFooter />
    </div>
  );
}
