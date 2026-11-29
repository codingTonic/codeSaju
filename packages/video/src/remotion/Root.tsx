// Remotion 루트: 숏폼 컴포지션 하나. 길이는 입력 props로 정한다(calculateMetadata).
import { Composition } from "remotion";
import { calculateShortVideoMetadata, ShortVideo, type ShortVideoProps } from "../composition/ShortVideo.tsx";
import { sampleProps } from "../composition/sample-props.ts";
import { COMPOSITION_ID, totalFrames, VIDEO_FPS, VIDEO_HEIGHT, VIDEO_WIDTH } from "../props.ts";

const defaultProps: ShortVideoProps = sampleProps;

export function RemotionRoot() {
  return (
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
  );
}
