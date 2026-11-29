import { startBook } from "@/lib/server/readings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/** 책 기본편·심화편 쓰기 시작 { part: "basic" | "deep" }(이미 시작했으면 그대로, 실패했으면 이어서 쓰기) → 202 상태 */
export async function POST(request: Request, context: Context): Promise<Response> {
  return startBook(request, (await context.params).id);
}
