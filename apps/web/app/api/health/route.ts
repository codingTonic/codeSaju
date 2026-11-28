import { getDatabase } from "@/lib/database";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  try {
    await getDatabase().ping();
    return Response.json({ status: "ok", database: "ok" });
  } catch (error) {
    console.error("[health] database check failed:", error);
    return Response.json({ status: "degraded", database: "unreachable" }, { status: 503 });
  }
}
