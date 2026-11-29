// 마이그레이션 적용(drizzle/ 폴더의 SQL). worker가 시작할 때와 테스트가 부른다. 여러 프로세스가 동시에 불러도
// 세션 advisory lock으로 한 번에 하나만 돈다(테스트가 패키지마다 나란히 돌 때도 안전).
import { resolve } from "node:path";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate as drizzleMigrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

/** pg_advisory_lock 키(임의의 고정 값) */
const MIGRATION_LOCK = 7_204_118_301;

export function migrationsFolder(): string {
  return resolve(import.meta.dirname, "../drizzle");
}

export async function migrate(url: string): Promise<void> {
  // 연결 하나로만 돌려 잠금과 마이그레이션이 같은 세션에서 일어나게 한다.
  const sql = postgres(url, { max: 1, onnotice: () => {} });
  try {
    await sql`select pg_advisory_lock(${MIGRATION_LOCK})`;
    try {
      await drizzleMigrate(drizzle(sql), { migrationsFolder: migrationsFolder() });
    } finally {
      await sql`select pg_advisory_unlock(${MIGRATION_LOCK})`;
    }
  } finally {
    await sql.end({ timeout: 5 });
  }
}
