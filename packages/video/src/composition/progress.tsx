// 상단 스토리형 장면 진행 바(영상 A·B 공통). 텍스트·숫자 없이 얇은 세그먼트 막대만으로 현재 위치를 보여 준다.
// 마지막 맺음 장면의 정지 구간(freeze)에서는 100%로 고정해 캡처용 정지 프레임이 완전히 같게 유지한다.
import type { Element } from "@paseo/saju-core";
import { SAFE_AREA, TEXT_COLUMN } from "./layout.ts";
import { CAPTION_EMPHASIS_COLORS, COLORS } from "./theme.ts";

export interface ProgressWindow {
  from: number;
  to: number;
  intro: number;
}

export interface StoryProgressBarProps {
  windows: readonly ProgressWindow[];
  frame: number;
  element: Element;
  /** 마지막 장면이 정지 화면으로 진입하는 전체 프레임(이 뒤로는 100% 고정) */
  freezeAt?: number;
}

export function StoryProgressBar({ windows, frame, element, freezeAt }: StoryProgressBarProps) {
  if (windows.length <= 1) return null;
  const effective = freezeAt !== undefined && frame >= freezeAt ? Number.POSITIVE_INFINITY : frame;
  const accent = CAPTION_EMPHASIS_COLORS[element];
  return (
    <div
      aria-hidden="true"
      style={{
        position: "absolute",
        top: SAFE_AREA.top - 30,
        left: TEXT_COLUMN.left,
        width: TEXT_COLUMN.width,
        display: "flex",
        gap: 8,
        pointerEvents: "none",
      }}
    >
      {windows.map((w) => {
        const start = w.from - w.intro;
        const span = Math.max(1, w.to - start);
        const ratio =
          effective >= w.to
            ? 1
            : effective <= start
              ? 0
              : Math.min(1, Math.max(0, (effective - start) / span));
        const active = effective >= start && effective < w.to;
        return (
          <div
            key={`${w.from}-${w.to}`}
            style={{
              flex: 1,
              height: 6,
              borderRadius: 999,
              backgroundColor: "rgba(245, 243, 239, 0.2)",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: `${(ratio * 100).toFixed(2)}%`,
                height: "100%",
                borderRadius: 999,
                backgroundColor: active ? accent : ratio >= 1 ? "rgba(245, 243, 239, 0.72)" : COLORS.line,
              }}
            />
          </div>
        );
      })}
    </div>
  );
}
