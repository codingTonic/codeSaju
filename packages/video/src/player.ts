// 웹 미리보기(@remotion/player <Player>)에 넘길 값. 렌더(worker)와 같은 길이·크기를 쓰도록 한곳에서 만든다.
import {
  COMPOSITION_ID,
  totalFrames,
  VIDEO_FPS,
  VIDEO_HEIGHT,
  VIDEO_WIDTH,
  type VideoProps,
} from "./props.ts";

export interface VideoPlayerProps {
  /** 렌더 때 고르는 컴포지션 id(<Player>에는 넘기지 않는다) */
  compositionId: string;
  durationInFrames: number;
  fps: number;
  compositionWidth: number;
  compositionHeight: number;
  inputProps: VideoProps;
}

/** 사용: `const { compositionId, ...player } = videoPlayerProps(props); <Player component={ShortVideo} {...player} />` */
export function videoPlayerProps(props: VideoProps): VideoPlayerProps {
  return {
    compositionId: COMPOSITION_ID,
    durationInFrames: totalFrames(props),
    fps: VIDEO_FPS,
    compositionWidth: VIDEO_WIDTH,
    compositionHeight: VIDEO_HEIGHT,
    inputProps: props,
  };
}
