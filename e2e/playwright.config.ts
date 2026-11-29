// 브라우저 끝까지 검사(E2E). 빌드한 web(3100번 포트)과 worker를 TEST_DATABASE_URL의 DB로 띄우고,
// 글은 연습용 대본(WRITER_PROVIDER=fake, AI 호출 없음)으로 쓰고, 영상은 실제로 렌더한다.
// 개발 서버(3000번)·개발 DB·저장소의 renders/는 건드리지 않는다.
import { existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { defineConfig, devices } from "@playwright/test";

const root = resolve(import.meta.dirname, "..");
const rootEnv = join(root, ".env");
// 이미 있는 환경변수가 우선한다(CI는 .env 없이 환경변수로 준다). 값은 출력하지 않는다.
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const testDatabaseUrl = process.env.TEST_DATABASE_URL?.trim();
if (!testDatabaseUrl) {
  throw new Error("E2E에는 TEST_DATABASE_URL이 필요합니다(저장소 루트 .env 또는 환경변수).");
}

// 렌더 결과는 임시 폴더에 둔다(global-teardown이 지운다). 테스트 작업 프로세스는 이 설정을 다시 읽으므로
// 처음 만든 경로를 환경변수로 물려준다.
process.env.E2E_RENDER_DIR ??= mkdtempSync(join(tmpdir(), "paseo-e2e-renders-"));
const renderDir = process.env.E2E_RENDER_DIR;

const PORT = 3100;
const baseURL = `http://127.0.0.1:${PORT}`;

const serverEnv: Record<string, string> = {
  ...(process.env as Record<string, string>),
  DATABASE_URL: testDatabaseUrl,
  WRITER_PROVIDER: "fake",
  GEMINI_API_KEY: "",
  RENDER_DIR: renderDir,
  // 검사는 한 주소에서 풀이를 여러 번 만든다. 하루 상한(기본 5)에 걸리지 않게 넉넉히.
  READING_DAILY_LIMIT_PER_IP: "1000",
  READING_DAILY_LIMIT_GLOBAL: "10000",
  TRUST_PROXY: "false",
  NEXT_TELEMETRY_DISABLED: "1",
  // 개발 중 띄워 둔 `next start`(.next)를 덮지 않게 따로 빌드·실행한다(.next 안이라 git·tsc·biome 제외 그대로).
  NEXT_DIST_DIR: ".next/e2e",
};

export default defineConfig({
  testDir: "./tests",
  outputDir: "./test-results",
  globalTeardown: "./global-teardown.ts",
  // 렌더는 worker가 한 번에 한 편씩 하므로 테스트를 많이 겹쳐도 빨라지지 않는다.
  workers: 2,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: {
    baseURL,
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    acceptDownloads: true,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "mobile",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 3,
        isMobile: true,
        hasTouch: true,
      },
    },
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: [
    {
      name: "worker",
      // worker가 TEST DB에 마이그레이션을 적용한 뒤 대기열을 띄우면 "[worker] ready"를 찍는다.
      command: "pnpm --filter @paseo/worker start",
      cwd: root,
      env: serverEnv,
      wait: { stdout: /\[worker\] ready/ },
      stdout: "pipe",
      timeout: 120_000,
      gracefulShutdown: { signal: "SIGTERM", timeout: 10_000 },
    },
    {
      name: "web",
      // 매번 지금 소스로 빌드한 뒤 next를 직접 띄운다(pnpm으로 감싸면 끝낼 때 신호로 멈춘 것을 실패로 찍는다).
      command: `node ../../e2e/build-web.mjs && node_modules/.bin/next start --port ${PORT} --hostname 127.0.0.1`,
      cwd: join(root, "apps/web"),
      env: serverEnv,
      url: `${baseURL}/api/health`,
      reuseExistingServer: false,
      timeout: 600_000,
      gracefulShutdown: { signal: "SIGTERM", timeout: 10_000 },
    },
  ],
});
