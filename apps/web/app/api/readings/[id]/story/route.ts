import { downloadStory, startStory } from "@/lib/server/readings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/** 영상 B(내 인생 이야기) 시작·다시 시도(이미 시작했으면 그대로) → 202 상태 */
export async function POST(request: Request, context: Context): Promise<Response> {
  return startStory(request, (await context.params).id);
}

/** 완성 MP4 내려받기(story-video.mp4) */
export async function GET(request: Request, context: Context): Promise<Response> {
  return downloadStory(request, (await context.params).id);
}
