// AI 글 생성: 공급자 추상화 · 호출별 JSON 계약 · 재료 · 프롬프트 · 숏폼/책 생성 순서.
export { type BookOptions, type DeepOptions, writeBookBasic, writeBookDeep } from "./book.ts";
export { CallBudget, MAX_ATTEMPTS } from "./budget.ts";
export { FakeProvider, type FakeReply } from "./fake-provider.ts";
export {
  GEMINI_DEFAULTS,
  type GeminiClient,
  type GeminiEnv,
  GeminiProvider,
  type GeminiProviderOptions,
  geminiProviderFromEnv,
} from "./gemini.ts";
export { toProviderSchema } from "./json-schema.ts";
export {
  bookCheckContext,
  bookMaterial,
  cardLines,
  computedValues,
  videoCheckContext,
  videoMaterial,
} from "./material.ts";
export {
  BODY_SYSTEM,
  bookPrompt,
  CAPTION_SYSTEM,
  feedbackBlock,
  requestedLength,
  videoPrompt,
} from "./prompts.ts";
export {
  type GenerateJsonRequest,
  type GenerateJsonResult,
  type JsonSchema,
  type Provider,
  ProviderError,
  type ProviderErrorKind,
  parseJsonText,
  type Usage,
} from "./provider.ts";
export { bookCallSchema, chapterSchema, videoResponseSchema } from "./schemas.ts";
export * from "./types.ts";
export { writeVideoScript } from "./video.ts";
