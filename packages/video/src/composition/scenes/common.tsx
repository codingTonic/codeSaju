// 장면 공통 형식과 틀. 장면 컴포넌트는 프레임을 props로 받는 순수 컴포넌트라 Remotion 문맥 없이도 그려진다(테스트).
import type { ReactNode } from "react";
import { AbsoluteFill } from "remotion";
import type { VideoProps, VideoScene } from "../../props.ts";
import { Stage } from "../stage.tsx";
import { COLORS } from "../theme.ts";

export interface SceneProps {
  video: VideoProps;
  scene: VideoScene;
  /** 장면 본편 시작 기준 프레임(앞 전환 중에는 음수) */
  frame: number;
  /** 장면 본편 길이(프레임) */
  sceneFrames: number;
  /** 앞 장면 위로 나타나는 전환 길이(프레임). frame + intro = 화면에 보인 지 몇 프레임 */
  intro: number;
  fps: number;
}

export function SceneLayout({ art, children }: { art: ReactNode; children?: ReactNode }) {
  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg, overflow: "hidden" }}>
      <Stage>{art}</Stage>
      {children}
    </AbsoluteFill>
  );
}
