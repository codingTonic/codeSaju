// 마이그레이션 SQL 만들기: pnpm db:generate (DB 연결 없이 스키마만 본다). 적용은 src/migrate.ts(worker 시작·테스트·pnpm db:migrate).
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema.ts",
  out: "./drizzle",
  casing: "snake_case",
});
