import { constants } from "node:fs";
import { access } from "node:fs/promises";
import { resolve } from "node:path";
import { READING_QUEUES } from "@paseo/db/queue";
import { getDatabase } from "@/lib/database";

export const dynamic = "force-dynamic";

const DEFAULT_RENDER_DIR = resolve(process.cwd(), "../../renders");

async function checkRenderDir(dir: string): Promise<"ok" | "missing" | "unaccessible"> {
  try {
    await access(dir, constants.R_OK | constants.W_OK);
    return "ok";
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "ENOENT" ? "missing" : "unaccessible";
  }
}

async function checkQueue() {
  try {
    const rows = await getDatabase().sql<{ state: string; n: number }[]>`
      select state, count(*)::int as n
      from pgboss.job
      where name in ${getDatabase().sql([...READING_QUEUES])}
        and state in ('created', 'retry', 'active')
      group by state
    `;
    let queued = 0;
    let active = 0;
    for (const row of rows) {
      if (row.state === "active") active += row.n;
      else queued += row.n;
    }
    return { status: "ok" as const, queued, active };
  } catch (error) {
    // worker가 아직 pg-boss 스키마를 만들기 전(42P01: undefined_table)은 오류로 보지 않는다
    const code = (error as { code?: string }).code;
    if (code === "42P01") return { status: "uninitialized" as const };
    return { status: "error" as const };
  }
}

export async function GET(request?: Request): Promise<Response> {
  try {
    await getDatabase().ping();
  } catch (error) {
    console.error("[health] database check failed:", error);
    return Response.json({ status: "degraded", database: "unreachable" }, { status: 503 });
  }
  const detail = request ? new URL(request.url).searchParams.get("detail") === "1" : false;
  if (!detail) return Response.json({ status: "ok", database: "ok" });

  const renderDir = await checkRenderDir(process.env.RENDER_DIR?.trim() || DEFAULT_RENDER_DIR);
  const queue = await checkQueue();
  const degraded = renderDir === "unaccessible" || queue.status === "error";
  return Response.json(
    { status: degraded ? "degraded" : "ok", database: "ok", renderDir, queue },
    { status: degraded ? 503 : 200 },
  );
}
