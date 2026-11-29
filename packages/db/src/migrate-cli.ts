// pnpm db:migrate — DATABASE_URL(없으면 오류)에 마이그레이션을 적용한다.
import { requireEnv } from "./index.ts";
import { migrate } from "./migrate.ts";

await migrate(requireEnv("DATABASE_URL"));
console.log("[db] migrations applied");
