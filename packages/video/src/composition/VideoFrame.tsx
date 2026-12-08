// 영상 한 프레임: 지금 보이는 장면(전환 중이면 둘)을 겹쳐 그린다. 프레임을 props로 받는 순수 컴포넌트(테스트·정지 화면용).
import { AbsoluteFill } from "remotion";
import { VIDEO_FPS, type VideoProps, type VideoScene } from "../props.ts";
import { ease } from "./motion.ts";
import { StoryProgressBar } from "./progress.tsx";
import { SCENE_COMPONENTS } from "./scenes/index.tsx";
import { ritualFreezeFrame } from "./scenes/ritual.tsx";
import { COLORS } from "./theme.ts";
import { activeWindows, type SceneWindow, sceneTimeline } from "./timeline.ts";

export interface VideoFrameProps {
  video: VideoProps;
  frame: number;
  fps?: number;
  /** 이미 계산한 시간표(없으면 만든다) */
  windows?: readonly SceneWindow[];
}

/** 장면 성격별 전환 모션: 고비는 묵직한 줌인, 평안은 위로 트이는 상승, 맺음은 차분한 안착, 기본은 부드러운 슬라이드. */
function sceneTransform(scene: VideoScene, shown: number): string {
  if (shown >= 1) return "scale(1)";
  const rest = 1 - shown;
  if (scene.id === "ritual") return `translateY(${(rest * 24).toFixed(2)}px)`;
  if (scene.mood === "고비") return `scale(${(1 + 0.045 * rest).toFixed(4)})`;
  if (scene.mood === "평안")
    return `translateY(${(rest * 28).toFixed(2)}px) scale(${(1 - 0.02 * rest).toFixed(4)})`;
  return `translateX(${(rest * 22).toFixed(2)}px) scale(${(1 + 0.02 * rest).toFixed(4)})`;
}

export function VideoFrame({ video, frame, fps = VIDEO_FPS, windows }: VideoFrameProps) {
  const timeline = windows ?? sceneTimeline(video, fps);
  const active = activeWindows(timeline, frame);
  const last = timeline.at(-1);
  const freezeAt =
    last?.scene.id === "ritual" ? last.from + ritualFreezeFrame(last.to - last.from, fps) : undefined;
  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg }}>
      {active.map((window) => {
        const Scene = SCENE_COMPONENTS[window.scene.id];
        const local = frame - window.from;
        const shown = window.intro > 0 ? ease(local, -window.intro, window.intro) : 1;
        return (
          <AbsoluteFill
            key={`${window.index}-${window.scene.id}`}
            style={{ opacity: shown, transform: sceneTransform(window.scene, shown) }}
          >
            <Scene
              video={video}
              scene={window.scene}
              frame={local}
              sceneFrames={window.to - window.from}
              intro={window.intro}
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
