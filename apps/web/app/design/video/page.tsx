import { allSampleProps } from "@paseo/video/samples";
import type { Metadata } from "next";
import { ThemeToggle } from "@/components/theme-toggle";
import { VideoPreview } from "./video-preview";

export const metadata: Metadata = {
  title: "숏폼 영상 시안",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default function VideoDesignPage() {
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-10 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-3">
          <div>
            <p className="text-sm font-semibold">숏폼 영상 시안 (5단계)</p>
            <p className="text-xs text-muted">브라우저에서 바로 재생 · 다크 한 벌(P9) · 배경음악 P13</p>
          </div>
          <ThemeToggle />
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-5 py-8">
        <VideoPreview samples={allSampleProps()} />
      </main>
    </div>
  );
}
