import type { Metadata, Viewport } from "next";
import { Noto_Sans_KR, Noto_Serif_KR } from "next/font/google";
import type { ReactNode } from "react";
import { THEME_INIT_SCRIPT } from "@/components/theme";
import "./globals.css";

const sans = Noto_Sans_KR({ subsets: ["latin"], weight: ["400", "600", "700"], variable: "--font-sans-kr" });
const serif = Noto_Serif_KR({ subsets: ["latin"], weight: ["400", "600"], variable: "--font-serif-kr" });

// 보안 헤더(CSP)가 요청마다 nonce를 넣으므로(proxy.ts) 모든 화면을 요청 때 그린다.
// 미리 그린(정적) 화면에는 nonce가 없어 스크립트가 막힌다.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "codeSaju",
  description: "생년월일로 계산한 사주를 카드, 짧은 영상, 긴 리포트로 보여 드려요.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e8dcc6" },
    { media: "(prefers-color-scheme: dark)", color: "#050606" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko" className={`${sans.variable} ${serif.variable}`} suppressHydrationWarning>
      <head>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: 고정 문자열, 테마 깜빡임 방지 */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-dvh bg-bg text-fg antialiased">{children}</body>
    </html>
  );
}
