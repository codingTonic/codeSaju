import { PgBoss } from "pg-boss";

/** 작업 대기열. Postgres 하나로 동작하며 서버를 다시 켜도 작업이 남는다. */
export function createBoss(connectionString: string): PgBoss {
  const boss = new PgBoss(connectionString);
  boss.on("error", (error) => {
    console.error("[worker] pg-boss error:", error);
  });
  return boss;
}
