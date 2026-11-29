// 같은 풀이의 글쓰기 작업(영상 자막·책)을 한 번에 하나만 돌린다(Postgres 세션 advisory lock).
// 예산(10)을 함께 쓰므로 둘이 겹치면 상한을 넘길 수 있다. 프로세스가 죽으면 세션이 끊겨 잠금도 풀린다.
import type { Database } from "@paseo/db";

export async function withReadingLock<T>(
  database: Database,
  readingId: string,
  run: () => Promise<T>,
): Promise<T> {
  const key = `paseo.reading.${readingId}`;
  const connection = await database.sql.reserve();
  try {
    await connection`select pg_advisory_lock(hashtext(${key}))`;
    try {
      return await run();
    } finally {
      await connection`select pg_advisory_unlock(hashtext(${key}))`;
    }
  } finally {
    connection.release();
  }
}
