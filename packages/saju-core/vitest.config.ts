import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    setupFiles: ["../../vitest.setup.ts"],
    // 정답 대조 테스트는 2,350건을 한 번에 돌려 병렬 실행 중에는 5초를 넘길 수 있다.
    testTimeout: 60_000,
  },
});
