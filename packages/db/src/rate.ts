// 하루 요청 상한(04 3장, T20): 주소별 + 서비스 전체를 따로 센다. web 여러 대가 같은 값을 보도록 Postgres에 센다.
import { lt, sql } from "drizzle-orm";
import type { Db } from "./readings.ts";
import { rateCounters } from "./schema.ts";

export interface DailyQuota {
  /** 한국 날짜 "YYYY-MM-DD" */
  day: string;
  /** 주소의 HMAC(원문 주소가 아님) */
  ipKey: string;
  perIp: number;
  global: number;
}

export type QuotaResult = { ok: true } | { ok: false; scope: "ip" | "global" };

class QuotaExceeded extends Error {
  constructor(readonly scope: "ip" | "global") {
    super(`daily quota exceeded: ${scope}`);
  }
}

/** 상한 안이면 1 올린다(조건부 upsert — 동시에 와도 상한을 넘지 않는다). 하나라도 넘으면 둘 다 올리지 않는다. */
async function bump(tx: Pick<Db, "insert">, scope: "ip" | "global", key: string, day: string, limit: number) {
  if (limit <= 0) throw new QuotaExceeded(scope);
  const rows = await tx
    .insert(rateCounters)
    .values({ scope, key, day, count: 1 })
    .onConflictDoUpdate({
      target: [rateCounters.scope, rateCounters.key, rateCounters.day],
      set: { count: sql`${rateCounters.count} + 1` },
      setWhere: sql`${rateCounters.count} < ${limit}`,
    })
    .returning({ count: rateCounters.count });
  if (rows.length === 0) throw new QuotaExceeded(scope);
}

export async function takeDailyQuota(db: Db, quota: DailyQuota): Promise<QuotaResult> {
  try {
    await db.transaction(async (tx) => {
      await bump(tx, "ip", quota.ipKey, quota.day, quota.perIp);
      await bump(tx, "global", "all", quota.day, quota.global);
    });
    return { ok: true };
  } catch (error) {
    if (error instanceof QuotaExceeded) return { ok: false, scope: error.scope };
    throw error;
  }
}

/** day보다 앞선 날의 카운터를 지운다(주소 해시를 오래 두지 않는다). */
export async function pruneRateCounters(db: Db, beforeDay: string): Promise<number> {
  const rows = await db
    .delete(rateCounters)
    .where(lt(rateCounters.day, beforeDay))
    .returning({ day: rateCounters.day });
  return rows.length;
}
