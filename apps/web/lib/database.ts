import { createDatabase, type Database, requireEnv } from "@paseo/db";

// 개발 서버의 핫 리로드에서도 연결을 하나만 쓰도록 전역에 둔다.
const globalForDb = globalThis as unknown as { paseoDatabase?: Database };

export function getDatabase(): Database {
  globalForDb.paseoDatabase ??= createDatabase(requireEnv("DATABASE_URL"));
  return globalForDb.paseoDatabase;
}
