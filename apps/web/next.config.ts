import { existsSync } from "node:fs";
import { resolve } from "node:path";
import type { NextConfig } from "next";

// 환경변수는 저장소 루트의 .env 한 곳에서 관리한다.
const rootEnv = resolve(import.meta.dirname, "../../.env");
if (existsSync(rootEnv)) {
  process.loadEnvFile(rootEnv);
}

const nextConfig: NextConfig = {
  transpilePackages: ["@paseo/db", "@paseo/saju-core", "@paseo/content", "@paseo/video"],
  serverExternalPackages: ["postgres"],
  poweredByHeader: false,
};

export default nextConfig;
