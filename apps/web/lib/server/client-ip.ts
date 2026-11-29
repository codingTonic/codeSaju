// 요청 상한용 접속 주소(04 3장 '주소 판별'). 믿는 프록시 뒤(TRUST_PROXY)에서만 X-Forwarded-For를 본다:
// 여러 줄을 모아 쉼표로 나누고 IP로 읽히는 항목만 남긴 뒤 그 마지막(프록시가 덧붙인 값). 아니면 "unknown"으로 묶는다 —
// Next.js 라우트 처리기에는 소켓 주소가 없고, 믿지 않는 X-Forwarded-For는 누구나 바꿔 보낼 수 있다.
import { createHmac } from "node:crypto";
import { isIP } from "node:net";

export function clientIp(headers: Headers, trustProxy: boolean): string {
  if (!trustProxy) return "unknown";
  const forwarded = headers.get("x-forwarded-for");
  if (!forwarded) return "unknown";
  const candidates = forwarded
    .split(",")
    .map((part) => part.trim())
    .filter((part) => isIP(part) !== 0);
  return candidates.at(-1) ?? "unknown";
}

/** 카운터 키: 주소의 HMAC-SHA256(원문 주소·단순 해시를 남기지 않는다 — IPv4는 단순 해시로 되돌리기 쉽다). */
export function ipKey(ip: string, secret: string): string {
  return createHmac("sha256", secret).update(ip).digest("hex");
}
