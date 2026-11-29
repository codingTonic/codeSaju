import { PgBoss } from "pg-boss";

/** 작업 대기열. Postgres 하나로 동작하며 서버를 다시 켜도 작업이 남는다. schema는 테스트가 서로 섞이지 않게 바꿀 때만. */
export function createBoss(connectionString: string, options: { schema?: string } = {}): PgBoss {
  const boss = new PgBoss({ connectionString, ...(options.schema ? { schema: options.schema } : {}) });
  boss.on("error", (error) => {
    console.error("[worker] pg-boss error:", error.message);
  });
  return boss;
}
