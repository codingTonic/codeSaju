// 영상 B 컴포지션(STORY_COMPOSITION_ID = "BookStory", P23). 영상 A(ShortVideo)와 같은 Remotion 번들·렌더러에 함께 들어간다.
// 장면 사이: 다음 장면이 아래에서 살짝 떠오르며 겹쳐 나타난다(전환 0.6초). 배경음악은 선택(props.music) — 무음으로도 다 전달된다.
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
import { VIDEO_FPS, VIDEO_HEIGHT, VIDEO_WIDTH } from "../../props.ts";
import type { StoryVideoProps } from "../../story-props.ts";
import { ease } from "../motion.ts";
import { musicSegments, segmentVolume } from "../music.ts";
import { Stage } from "../stage.tsx";
import { COLORS, tones } from "../theme.ts";
import { StoryArt } from "./art.tsx";
import {
  loadStoryFonts,
  STORY_SUBTITLE,
  StoryCaption,
  StoryClosingCard,
  StoryPlate,
  StoryTitle,
} from "./text.tsx";
import { activeStoryWindows, type StoryWindow, storyDuration, storyTimeline } from "./timeline.ts";

/** Remotion은 props가 Record<string, unknown>이길 요구한다 */
export type BookStoryProps = { [K in keyof StoryVideoProps]: StoryVideoProps[K] };

export const calculateBookStoryMetadata: CalculateMetadataFunction<BookStoryProps> = ({ props }) => ({
  durationInFrames: storyDuration(props),
  fps: VIDEO_FPS,
  width: VIDEO_WIDTH,
  height: VIDEO_HEIGHT,
});

export interface StoryFrameProps {
  video: StoryVideoProps;
  frame: number;
  fps?: number;
  windows?: readonly StoryWindow[];
}

/** 한 프레임(순수 컴포넌트 — 테스트·정지 화면용). 전환 중에는 두 장면을 겹친다. */
export function StoryFrame({ video, frame, fps = VIDEO_FPS, windows }: StoryFrameProps) {
  const timeline = windows ?? storyTimeline(video, fps);
  const accent = tones(video.character.element).light;
  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg }}>
      {activeStoryWindows(timeline, frame).map((w) => {
        const local = frame - w.from;
        const t = local + w.intro;
        const total = w.to - w.from + w.intro + w.outro;
        const shown = w.intro > 0 ? ease(local, -w.intro, w.intro) : 1;
        const sceneFrames = w.to - w.from;
        const { scene } = w;
        return (
          <AbsoluteFill
            key={`${w.index}-${scene.id}`}
            style={{ opacity: shown, transform: `translateY(${(1 - shown) * 40}px)`, overflow: "hidden" }}
          >
            <Stage>
              <StoryArt video={video} scene={scene} t={t} total={total} />
            </Stage>
            {scene.role === "hook" ? (
              <StoryTitle title={video.title} subtitle={STORY_SUBTITLE} frame={t} accent={accent} />
            ) : null}
            {scene.role === "closing" ? (
              <StoryClosingCard title={video.title} frame={local} accent={accent} />
            ) : null}
            {scene.plate ? <StoryPlate text={scene.plate} frame={local} color={accent} /> : null}
            <StoryCaption
              lines={scene.lines}
              emphasis={scene.emphasis}
              accent={accent}
              frame={local}
              sceneFrames={sceneFrames + w.outro}
              fps={fps}
            />
          </AbsoluteFill>
        );
      })}
    </AbsoluteFill>
  );
}

function StoryMusic({ video, windows }: { video: StoryVideoProps; windows: readonly StoryWindow[] }) {
  const { fps, durationInFrames } = useVideoConfig();
  const segments = useMemo(
    () => musicSegments(windows, durationInFrames, fps),
    [windows, durationInFrames, fps],
  );
  if (!video.music) return null;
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

export function BookStory(props: BookStoryProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  useMemo(() => loadStoryFonts(props), [props]);
  const windows = useMemo(() => storyTimeline(props, fps), [props, fps]);
  return (
    <AbsoluteFill>
      <StoryFrame video={props} frame={frame} fps={fps} windows={windows} />
      <StoryMusic video={props} windows={windows} />
    </AbsoluteFill>
  );
}
