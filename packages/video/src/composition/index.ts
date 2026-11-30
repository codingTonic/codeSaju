// 숏폼 컴포지션(그림·자막·음악) 공개 API. JSX가 들어 있어 "@paseo/video/composition"으로 따로 내보낸다.
// 웹 미리보기: <Player component={ShortVideo} {...videoPlayerProps(props)} />
export { Character, type CharacterProps, Shade } from "./characters/index.tsx";
export { loadVideoFonts } from "./fonts.ts";
export {
  BackgroundMusic,
  calculateShortVideoMetadata,
  ShortVideo,
  type ShortVideoProps,
} from "./ShortVideo.tsx";
export { SCENE_COMPONENTS, type SceneProps } from "./scenes/index.tsx";
export { HelpCard } from "./scenes/meeting.tsx";
export { ElementSprite } from "./sprites.tsx";
export {
  BookStory,
  type BookStoryProps,
  calculateBookStoryMetadata,
  StoryFrame,
} from "./story/BookStory.tsx";
export { VideoFrame, type VideoFrameProps } from "./VideoFrame.tsx";
