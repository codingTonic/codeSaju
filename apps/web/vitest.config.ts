import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": resolve(import.meta.dirname) },
  },
  test: {
    setupFiles: ["../../vitest.setup.ts"],
    // 정답 입력 전체를 계산하는 테스트가 있어 기본 5초보다 길게 둔다.
    testTimeout: 60_000,
  },
});
