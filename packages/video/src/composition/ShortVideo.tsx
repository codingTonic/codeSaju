// 숏폼 컴포지션(COMPOSITION_ID). 길이는 props에서 계산하고(calculateMetadata), 분위기별 배경음악을 깐다.
import { useMemo } from "react";
import {
  AbsoluteFill,
  Audio,
  type CalculateMetadataFunction,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { VIDEO_FPS, VIDEO_HEIGHT, VIDEO_WIDTH, type VideoProps } from "../props.ts";
import { loadVideoFonts } from "./fonts.ts";
import { musicSegments, segmentVolume } from "./music.ts";
import { sceneTimeline, videoDuration } from "./timeline.ts";
import { VideoFrame } from "./VideoFrame.tsx";

/** Remotion은 props가 Record<string, unknown>이길 요구한다(인터페이스엔 색인 서명이 없어 같은 모양의 타입으로 바꿈). */
export type ShortVideoProps = { [K in keyof VideoProps]: VideoProps[K] };

export const calculateShortVideoMetadata: CalculateMetadataFunction<ShortVideoProps> = ({ props }) => ({
  durationInFrames: videoDuration(props),
  fps: VIDEO_FPS,
  width: VIDEO_WIDTH,
  height: VIDEO_HEIGHT,
});

export function BackgroundMusic({ video }: { video: VideoProps }) {
  const { fps, durationInFrames } = useVideoConfig();
  const segments = useMemo(
    () => musicSegments(sceneTimeline(video, fps), durationInFrames, fps),
    [video, fps, durationInFrames],
  );
  return (
    <>
      {segments.map((segment) => (
        <Sequence
          key={`${segment.mood}-${segment.from}`}
          from={segment.from}
          durationInFrames={segment.to - segment.from}
          name={`음악 ${segment.mood}`}
          layout="none"
        >
          <Audio src={staticFile(segment.track)} volume={(f) => segmentVolume(segment, f)} />
        </Sequence>
      ))}
    </>
  );
}

export function ShortVideo(props: ShortVideoProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  useMemo(() => loadVideoFonts(props), [props]);
  const windows = useMemo(() => sceneTimeline(props, fps), [props, fps]);
  return (
    <AbsoluteFill>
      <VideoFrame video={props} frame={frame} fps={fps} windows={windows} />
      <BackgroundMusic video={props} />
    </AbsoluteFill>
  );
}
