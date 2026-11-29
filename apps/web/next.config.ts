import { existsSync } from "node:fs";
import { resolve } from "node:path";
import type { NextConfig } from "next";
import { API_CSP, STATIC_SECURITY_HEADERS } from "./lib/server/security-headers";

// 환경변수는 저장소 루트의 .env 한 곳에서 관리한다.
const rootEnv = resolve(import.meta.dirname, "../../.env");
if (existsSync(rootEnv)) {
  process.loadEnvFile(rootEnv);
}

const nextConfig: NextConfig = {
  transpilePackages: ["@paseo/db", "@paseo/saju-core", "@paseo/content", "@paseo/contract", "@paseo/video"],
  serverExternalPackages: ["postgres", "pg-boss"],
  poweredByHeader: false,
  // 보안 헤더(04 2.5). 페이지 CSP는 요청마다 nonce가 필요해 proxy.ts에서 붙인다.
  async headers() {
    return [
      { source: "/:path*", headers: STATIC_SECURITY_HEADERS },
      {
        source: "/api/:path*",
        headers: [
          { key: "Cache-Control", value: "no-store" },
          { key: "Content-Security-Policy", value: API_CSP },
        ],
      },
    ];
  },
};

export default nextConfig;
