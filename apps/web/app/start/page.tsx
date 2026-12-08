import type { Metadata } from "next";
import { RevisitLink } from "@/components/site/revisit-link";
import { SiteFooter, SiteHeader } from "@/components/site/site-header";
import { ReadingForm } from "@/components/start/reading-form";

export const metadata: Metadata = {
  title: "입력하기 · codeSaju",
  robots: { index: false, follow: false },
};

export default function StartPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-5 pt-10">
        <h1 className="text-2xl font-bold tracking-tight">내 사주 보기</h1>
        <p className="mt-2 leading-relaxed text-muted">
          태어난 날과 시각으로 여덟 글자를 계산해요. 입력한 내용은 주소창에 남지 않고, 이 탭을 닫으면
          사라져요.
        </p>
        <RevisitLink className="mt-6" />
        <div className="mt-8">
          <ReadingForm />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
