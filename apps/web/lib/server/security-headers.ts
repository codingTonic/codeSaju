// 보안 헤더(04 2.5). next.config.ts(모든 응답의 고정 헤더)와 proxy.ts(페이지마다 새 nonce를 넣은 CSP)가 함께 쓴다.
// CSP 원칙: script-src에 'unsafe-inline' 없음(nonce + 'strict-dynamic' + 고정 인라인 스크립트의 해시),
// frame-ancestors 'none', base-uri 'none'. 출처 목록은 Next.js + Remotion Player(@remotion/google-fonts가 브라우저에서
// Google Fonts를 불러옴, 배경음악은 같은 출처 /music) 기준.
import { createHash } from "node:crypto";

/** 모든 응답에 붙는 고정 헤더 */
export const STATIC_SECURITY_HEADERS: { key: string; value: string }[] = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  {
    key: "Permissions-Policy",
    value:
      "camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), browsing-topics=()",
  },
];

/** 운영 HTTPS 전용 HSTS 헤더(브라우저는 평문 http://localhost 등에서는 규격상 무시한다) */
export const HSTS_HEADER = {
  key: "Strict-Transport-Security",
  value: "max-age=31536000; includeSubDomains",
} as const;

/** 환경에 맞는 고정 보안 헤더 목록 */
export function securityHeaders(production: boolean): { key: string; value: string }[] {
  return production ? [...STATIC_SECURITY_HEADERS, HSTS_HEADER] : [...STATIC_SECURITY_HEADERS];
}

/** API 응답용 CSP(문서를 그리지 않는 응답) */
export const API_CSP = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'";

/** 인라인 스크립트 본문의 CSP 해시 'sha256-…' */
export function scriptHash(source: string): string {
  return `'sha256-${createHash("sha256").update(source, "utf8").digest("base64")}'`;
}

export interface PageCspOptions {
  nonce: string;
  /** 고정 인라인 스크립트(테마 깜빡임 방지 등)의 해시 */
  inlineScriptHashes: readonly string[];
  /** 개발 서버: React 디버깅용 eval과 HMR 웹소켓 허용 */
  development: boolean;
}

export function pageCsp(options: PageCspOptions): string {
  const { nonce, development } = options;
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": [
      "'self'",
      `'nonce-${nonce}'`,
      "'strict-dynamic'",
      ...options.inlineScriptHashes,
      ...(development ? ["'unsafe-eval'"] : []),
    ],
    // 스타일 속성(React style, Remotion Player)은 막을 수 없어 인라인 허용 — nonce를 넣으면 'unsafe-inline'이 무시되므로 넣지 않는다.
    "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
    "font-src": ["'self'", "https://fonts.gstatic.com", "data:"],
    "img-src": ["'self'", "data:", "blob:"],
    "media-src": ["'self'", "blob:", "data:"],
    "connect-src": [
      "'self'",
      "https://fonts.googleapis.com",
      "https://fonts.gstatic.com",
      ...(development ? ["ws:"] : []),
    ],
    "worker-src": ["'self'", "blob:"],
    "object-src": ["'none'"],
    "frame-src": ["'none'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
    "base-uri": ["'none'"],
  };
  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(" ")}`)
    .join("; ");
}
