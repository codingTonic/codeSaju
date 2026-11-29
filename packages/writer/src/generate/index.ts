// AI 글 생성: 공급자 추상화 · 호출별 JSON 계약 · 재료 · 프롬프트 · 숏폼/책 생성 순서.
export {
  ACTION_KINDS,
  type ActionGroup,
  type ActionKindId,
  type ActionTag,
  actionGroup,
  actionKind,
  classifyAction,
  type GroundToken,
  isGrounded,
  kindSummary,
} from "./action-kinds.ts";
export {
  type BookOptions,
  chapterTags,
  coveredLines,
  type DeepOptions,
  writeBookBasic,
  writeBookDeep,
} from "./book.ts";
export { CallBudget, MAX_ATTEMPTS, READING_BUDGET } from "./budget.ts";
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
  type ChapterGrounds,
  cardLines,
  chapterGrounds,
  computedValues,
  videoCheckContext,
  videoMaterial,
} from "./material.ts";
export {
  BODY_SYSTEM,
  bookPrompt,
  CAPTION_SYSTEM,
  feedbackBlock,
  LENGTH_HARD_RATIO,
  LENGTH_SOFT_RATIO,
  lengthCeiling,
  requestedLength,
  videoPrompt,
  videoRepairPrompt,
} from "./prompts.ts";
export {
  type GenerateJsonRequest,
  type GenerateJsonResult,
  type JsonSchema,
  type Provider,
  ProviderError,
  type ProviderErrorKind,
  parseJsonText,
  type ThinkingLevel,
  type Usage,
} from "./provider.ts";
export { bookCallSchema, chapterSchema, videoRepairSchema, videoResponseSchema } from "./schemas.ts";
export * from "./types.ts";
export { CAPTION_THINKING, writeVideoScript } from "./video.ts";
