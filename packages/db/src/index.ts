import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

export * from "./rate.ts";
export * from "./readings.ts";
export * from "./schema.ts";

export interface Database {
  db: ReturnType<typeof drizzle>;
  sql: postgres.Sql;
  /** DB에 닿으면 true. 실패하면 예외를 던진다. */
  ping(): Promise<true>;
  close(): Promise<void>;
}

export function createDatabase(url: string, options: { max?: number } = {}): Database {
  const sql = postgres(url, { max: options.max ?? 10, onnotice: () => {} });
  const db = drizzle(sql);
  return {
    db,
    sql,
    async ping() {
      const rows = await sql<{ ok: number }[]>`select 1 as ok`;
      if (rows[0]?.ok !== 1) throw new Error("unexpected ping result");
      return true;
    },
    close: () => sql.end({ timeout: 5 }),
  };
}

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`환경변수 ${name}가 없습니다 (.env.example 참고)`);
  return value;
}
