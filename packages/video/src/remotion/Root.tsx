// Remotion 루트: 숏폼 컴포지션 하나. 길이는 입력 props로 정한다(calculateMetadata).
import { Composition } from "remotion";
import { calculateShortVideoMetadata, ShortVideo, type ShortVideoProps } from "../composition/ShortVideo.tsx";
import { sampleProps } from "../composition/sample-props.ts";
import {
  BookStory,
  type BookStoryProps,
  calculateBookStoryMetadata,
} from "../composition/story/BookStory.tsx";
import { storySampleProps } from "../composition/story/sample.ts";
import { COMPOSITION_ID, totalFrames, VIDEO_FPS, VIDEO_HEIGHT, VIDEO_WIDTH } from "../props.ts";
import { STORY_COMPOSITION_ID, storyTotalFrames } from "../story-props.ts";

const defaultProps: ShortVideoProps = sampleProps;

const storyDefaults: BookStoryProps = storySampleProps;

export function RemotionRoot() {
  return (
    <>
      <Composition
        id={COMPOSITION_ID}
        component={ShortVideo}
        defaultProps={defaultProps}
        calculateMetadata={calculateShortVideoMetadata}
        durationInFrames={totalFrames(defaultProps)}
        fps={VIDEO_FPS}
        width={VIDEO_WIDTH}
        height={VIDEO_HEIGHT}
      />
      <Composition
        id={STORY_COMPOSITION_ID}
        component={BookStory}
        defaultProps={storyDefaults}
        calculateMetadata={calculateBookStoryMetadata}
        durationInFrames={storyTotalFrames(storyDefaults)}
        fps={VIDEO_FPS}
        width={VIDEO_WIDTH}
        height={VIDEO_HEIGHT}
      />
    </>
  );
}
