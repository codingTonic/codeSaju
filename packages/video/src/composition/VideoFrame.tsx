// 영상 한 프레임: 지금 보이는 장면(전환 중이면 둘)을 겹쳐 그린다. 십 년이 처음 나오는 장면 위에는 대운 풀이 칩을 얹는다. 프레임을 props로 받는 순수 컴포넌트(테스트·정지 화면용).
import { AbsoluteFill } from "remotion";
import { VIDEO_FPS, type VideoProps } from "../props.ts";
import { DECADE_CHIP } from "./labels.ts";
import { ease } from "./motion.ts";
import { SCENE_COMPONENTS } from "./scenes/index.tsx";
import { DecadeChip } from "./text.tsx";
import { COLORS } from "./theme.ts";
import { activeWindows, type SceneWindow, sceneTimeline } from "./timeline.ts";

export interface VideoFrameProps {
  video: VideoProps;
  frame: number;
  fps?: number;
  /** 이미 계산한 시간표(없으면 만든다) */
  windows?: readonly SceneWindow[];
}

export function VideoFrame({ video, frame, fps = VIDEO_FPS, windows }: VideoFrameProps) {
  const timeline = windows ?? sceneTimeline(video, fps);
  const active = activeWindows(timeline, frame);
  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg }}>
      {active.map((window) => {
        const Scene = SCENE_COMPONENTS[window.scene.id];
        const local = frame - window.from;
        const shown = window.intro > 0 ? ease(local, -window.intro, window.intro) : 1;
        return (
          <AbsoluteFill
            key={`${window.index}-${window.scene.id}`}
            style={{ opacity: shown, transform: `scale(${1.03 - 0.03 * shown})` }}
          >
            <Scene
              video={video}
              scene={window.scene}
              frame={local}
              sceneFrames={window.to - window.from}
              intro={window.intro}
              fps={fps}
            />
            {window.scene.id === video.decadeScene ? (
              <DecadeChip term={DECADE_CHIP.term} gloss={DECADE_CHIP.gloss} frame={local + window.intro} />
            ) : null}
          </AbsoluteFill>
        );
      })}
    </AbsoluteFill>
  );
}
