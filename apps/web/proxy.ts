// 페이지 요청마다 새 nonce를 만들어 CSP에 넣는다(04 2.5). Next.js가 요청 헤더의 CSP에서 nonce를 읽어
// 자기 스크립트에 붙인다. 고정 인라인 스크립트(테마 깜빡임 방지)는 해시로 허용한다.
// 주의: nonce는 요청마다 그리는(dynamic) 페이지에만 붙는다 — 빌드 때 미리 그린(static) 페이지의 인라인 스크립트는 막힌다.
import { type NextRequest, NextResponse } from "next/server";
import { THEME_INIT_SCRIPT } from "@/components/theme";
import { pageCsp, scriptHash } from "@/lib/server/security-headers";

const INLINE_SCRIPT_HASHES = [scriptHash(THEME_INIT_SCRIPT)];

export function proxy(request: NextRequest): NextResponse {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = pageCsp({
    nonce,
    inlineScriptHashes: INLINE_SCRIPT_HASHES,
    development: process.env.NODE_ENV === "development",
  });
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    {
      // API(따로 엄격한 CSP)·정적 파일은 빼고 문서 요청에만
      source: "/((?!api|_next/static|_next/image|favicon.ico|music/|bg/).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
