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
import { StoryProgressBar } from "../progress.tsx";
import { Stage, WatercolorBackdrop } from "../stage.tsx";
import { CAPTION_EMPHASIS_COLORS, COLORS, tones } from "../theme.ts";
import { StoryArt } from "./art.tsx";
import {
  loadStoryFonts,
  STORY_SUBTITLE,
  StoryCaption,
  StoryClosingCard,
  StoryPlate,
  StoryTitle,
  storyClosingSummary,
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

/** 영상 B 맺음 장면 끝 정지 길이(초) — 캡처용 정지 화면 */
export const STORY_CLOSING_FREEZE_SECONDS = 2.5;

export function storyClosingFreezeFrame(sceneFrames: number, fps: number): number {
  return Math.max(0, sceneFrames - Math.round(STORY_CLOSING_FREEZE_SECONDS * fps));
}

/** 한 프레임(순수 컴포넌트 — 테스트·정지 화면용). 전환 중에는 두 장면을 겹친다. */
export function StoryFrame({ video, frame, fps = VIDEO_FPS, windows }: StoryFrameProps) {
  const timeline = windows ?? storyTimeline(video, fps);
  const accent = tones(video.character.element).light;
  const captionAccent = CAPTION_EMPHASIS_COLORS[video.character.element];
  const closingSummary = storyClosingSummary(video);
  const last = timeline.at(-1);
  const freezeAt =
    last?.scene.role === "closing"
      ? last.from + storyClosingFreezeFrame(last.to - last.from, fps)
      : undefined;
  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg }}>
      {activeStoryWindows(timeline, frame).map((w) => {
        const rawLocal = frame - w.from;
        const sceneFrames = w.to - w.from;
        const { scene } = w;
        // 맺음 장면 마지막 2.5초는 정지해 캡처·여운을 남긴다
        const local =
          scene.role === "closing" ? Math.min(rawLocal, storyClosingFreezeFrame(sceneFrames, fps)) : rawLocal;
        const t = local + w.intro;
        const total = sceneFrames + w.intro + w.outro;
        const shown = w.intro > 0 ? ease(rawLocal, -w.intro, w.intro) : 1;
        const rest = 1 - shown;
        const transform =
          scene.mood === "고비"
            ? `scale(${(1 + 0.04 * rest).toFixed(4)})`
            : `translateY(${(rest * 34).toFixed(2)}px)`;
        return (
          <AbsoluteFill
            key={`${w.index}-${scene.id}`}
            style={{ opacity: shown, transform, overflow: "hidden" }}
          >
            <WatercolorBackdrop season={video.season} frame={t} mood={scene.mood} />
            <Stage>
              <StoryArt video={video} scene={scene} t={t} total={total} />
            </Stage>
            {scene.role === "hook" ? (
              <StoryTitle title={video.title} subtitle={STORY_SUBTITLE} frame={t} accent={accent} />
            ) : null}
            {scene.role === "closing" ? (
              <StoryClosingCard
                title={video.title}
                frame={local}
                accent={captionAccent}
                summary={closingSummary}
              />
            ) : null}
            {scene.plate ? <StoryPlate text={scene.plate} frame={local} color={captionAccent} /> : null}
            <StoryCaption
              lines={scene.lines}
              emphasis={scene.emphasis}
              accent={captionAccent}
              frame={local}
              sceneFrames={sceneFrames + w.outro}
              fps={fps}
            />
          </AbsoluteFill>
        );
      })}
      <StoryProgressBar
        windows={timeline}
        frame={frame}
        element={video.character.element}
        {...(freezeAt !== undefined ? { freezeAt } : {})}
      />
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
