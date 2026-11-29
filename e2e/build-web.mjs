// E2E용 web 빌드. NEXT_DIST_DIR(.next/e2e)에 따로 빌드해 개발 중 띄워 둔 `next start`의 .next를 덮지 않는다.
// next build는 apps/web/next-env.d.ts를 빌드 폴더 기준으로 다시 쓰므로, 끝나면 원래 내용으로 돌려놓는다.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const webDir = resolve(import.meta.dirname, "../apps/web");
if (!process.env.NEXT_DIST_DIR) throw new Error("NEXT_DIST_DIR가 필요합니다(playwright.config.ts가 넣는다).");

const envFile = join(webDir, "next-env.d.ts");
const original = existsSync(envFile) ? readFileSync(envFile, "utf8") : null;
const result = spawnSync(join(webDir, "node_modules/.bin/next"), ["build"], {
  cwd: webDir,
  stdio: "inherit",
});
if (original !== null) writeFileSync(envFile, original);
process.exit(result.status ?? 1);
