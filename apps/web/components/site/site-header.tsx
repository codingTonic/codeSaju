import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";

/** 서비스 화면 공통 머리: 처음으로 가는 이름과 테마 전환. 인쇄할 때는 숨긴다. */
export function SiteHeader() {
  return (
    <header className="border-b border-line print:hidden">
      <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-5 py-3">
        <Link href="/" className="text-lg font-bold tracking-tight">
          codeSaju
        </Link>
        <ThemeToggle />
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-line print:hidden">
      <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-sm text-muted">
        <p>카드는 내 기기에서 계산해요.</p>
        <Link href="/privacy" className="underline underline-offset-4">
          개인정보 처리방침
        </Link>
      </div>
    </footer>
  );
}
