// 숏폼 컴포지션의 JSX 없는 도우미(시간표·음악 계획·안전 영역·견본). 컴포넌트는 "@paseo/video/composition".
export { CHARACTERS } from "./composition/characters/roster.ts";
export { CAPTION_BOX, SAFE_AREA } from "./composition/layout.ts";
export { MUSIC_TRACKS, type MusicSegment, musicSegments, segmentVolume } from "./composition/music.ts";
export { allSampleProps, sampleProps } from "./composition/sample-props.ts";
export { storySampleProps } from "./composition/story/sample.ts";
export {
  activeWindows,
  captionCues,
  middleFrame,
  type SceneWindow,
  sceneTimeline,
} from "./composition/timeline.ts";
export * from "./player.ts";
export * from "./props.ts";
export { buildStoryProps, type StoryPlanInput, storyPlayerProps } from "./story-build.ts";
export * from "./story-props.ts";
