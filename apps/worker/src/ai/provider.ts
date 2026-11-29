// 글 공급자 고르기: WRITER_PROVIDER=fake면 대본 공급자(네트워크 없음, 개발·E2E), 아니면 Gemini(키가 없으면 null).
import type { FullReading } from "@paseo/content";
import { type ConcernInput, type GeminiEnv, geminiProviderFromEnv, type Provider } from "@paseo/writer";
import { scriptedProvider } from "./scripted.ts";

export interface WriterEnv extends GeminiEnv {
  WRITER_PROVIDER?: string | undefined;
}

export type ProviderFactory = (reading: FullReading, concern: ConcernInput | null) => Provider | null;

/** 환경변수로 공급자 공장을 만든다. Gemini 공급자는 하나를 만들어 함께 쓴다. */
export function providerFactoryFromEnv(env: WriterEnv = process.env): ProviderFactory {
  if (env.WRITER_PROVIDER?.trim() === "fake") return scriptedProvider;
  const gemini = geminiProviderFromEnv(env);
  return () => gemini;
}
