// 서버 설정(환경변수). 값의 뜻은 저장소 루트 .env.example에 적어 둔다.
import { randomBytes } from "node:crypto";

export interface ServerConfig {
  /** 주소 하나의 하루 새 풀이 상한 */
  dailyLimitPerIp: number;
  /** 서비스 전체 하루 새 풀이 상한 */
  dailyLimitGlobal: number;
  /** 앞단 프록시가 한 겹 있을 때만 true: X-Forwarded-For의 마지막 IP를 접속 주소로 본다(04 3장) */
  trustProxy: boolean;
  /** 주소를 카운터 키로 바꾸는 HMAC 비밀값(원문 주소는 저장하지 않는다) */
  ipHashSecret: string;
  /** 글을 쓸 수 있는가(WRITER_PROVIDER=fake 또는 GEMINI_API_KEY) — 아니면 영상·책 시작이 503 */
  writerAvailable: boolean;
}

function positiveInt(value: string | undefined, fallback: number): number {
  if (value === undefined || value.trim() === "") return fallback;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 ? n : fallback;
}

// 비밀값이 없으면 프로세스마다 새로 만든다(개발용 — 여러 대를 띄우면 같은 값을 줘야 주소별 상한이 맞는다).
let generatedSecret: string | null = null;

export function configFromEnv(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const secret = env.IP_HASH_SECRET?.trim();
  if (!secret) generatedSecret ??= randomBytes(32).toString("hex");
  return {
    dailyLimitPerIp: positiveInt(env.READING_DAILY_LIMIT_PER_IP, 5),
    dailyLimitGlobal: positiveInt(env.READING_DAILY_LIMIT_GLOBAL, 200),
    trustProxy: ["1", "true", "yes"].includes((env.TRUST_PROXY ?? "").trim().toLowerCase()),
    ipHashSecret: secret || (generatedSecret as string),
    writerAvailable: env.WRITER_PROVIDER?.trim() === "fake" || Boolean(env.GEMINI_API_KEY?.trim()),
  };
}
