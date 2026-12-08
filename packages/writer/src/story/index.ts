// 영상 B "내 인생 이야기"(P23): 완성된 책 → 장면 계획(원문 위치·검증 기록 포함).
export { conflictsOf, sentenceClaims } from "./facts.ts";
export {
  MIN_STORY_SCENES,
  STORY_ATTEMPTS,
  STORY_THINKING,
  type StoryInput,
  writeBookStory,
} from "./generate.ts";
export { bookFocus, planScenes, TOPIC_PATTERNS } from "./plan.ts";
export { STORY_SYSTEM, storyPrompt, storyResponseSchema } from "./prompt.ts";
export { bookSource, refLabel } from "./source.ts";
export { fitTiming, readingSeconds, sceneSeconds, TARGET_SECONDS, totalSeconds } from "./timing.ts";
export type * from "./types.ts";
export { checkScene, contentStems, duplicateOf, stem } from "./validate.ts";
