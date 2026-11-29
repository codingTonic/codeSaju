import { downloadVideo, startVideo } from "@/lib/server/readings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/** 숏폼 만들기 시작(이미 시작했으면 그대로) → 202 상태 */
export async function POST(request: Request, context: Context): Promise<Response> {
  return startVideo(request, (await context.params).id);
}

/** 완성 MP4 내려받기(saju-video.mp4) */
export async function GET(request: Request, context: Context): Promise<Response> {
  return downloadVideo(request, (await context.params).id);
}
