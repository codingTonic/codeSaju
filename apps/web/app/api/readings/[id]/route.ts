import { getReadingState, removeReading } from "@/lib/server/readings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/** 풀이 상태(영상·책 진행, 예산). Authorization: Bearer <토큰>, 아니면 404 */
export async function GET(request: Request, context: Context): Promise<Response> {
  return getReadingState(request, (await context.params).id);
}

/** 이 풀이 지우기: 풀이와 만든 영상을 바로 지운다 → 204 */
export async function DELETE(request: Request, context: Context): Promise<Response> {
  return removeReading(request, (await context.params).id);
}
