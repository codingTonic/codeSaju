import { createReading } from "@/lib/server/readings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** 새 풀이(영상·책을 만들 때만 생년월일을 서버로 보낸다, 결정 P8) → 201 { id, token, expiresAt } */
export function POST(request: Request): Promise<Response> {
  return createReading(request);
}
