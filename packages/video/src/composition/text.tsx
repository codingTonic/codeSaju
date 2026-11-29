// 화면 글: 자막판 · 장면 머리글 · 첫 장면 제목. 모두 안전 영역 안의 글자 띠(TEXT_COLUMN)에 놓인다.
import type { CSSProperties } from "react";
import { VIDEO_FPS } from "../props.ts";
import {
  CAPTION_BOX,
  captionBoxHeight,
  fitFontSize,
  HEADER_TOP,
  SAFE_AREA,
  splitTitle,
  TEXT_COLUMN,
} from "./layout.ts";
import { ease } from "./motion.ts";
import { COLORS, FONT_FAMILY } from "./theme.ts";
import { CAPTION_FADE_SECONDS, captionCues } from "./timeline.ts";

const base: CSSProperties = {
  position: "absolute",
  fontFamily: FONT_FAMILY,
  color: COLORS.text,
  whiteSpace: "nowrap",
  wordBreak: "keep-all",
};

/** 자막 줄들이 한 판 안에서 같은 크기로 보이도록 가장 긴 줄에 맞춘 글자 크기 */
export function captionFontSize(lines: readonly string[], maxWidth: number = CAPTION_BOX.innerWidth): number {
  return Math.min(
    ...lines.map((line) => fitFontSize(line, maxWidth, CAPTION_BOX.fontSize, CAPTION_BOX.minFontSize)),
    CAPTION_BOX.fontSize,
  );
}

export interface CaptionProps {
  lines: readonly string[];
  /** 장면 본편 시작 기준 프레임(전환 중에는 음수) */
  frame: number;
  sceneFrames: number;
  fps?: number;
  /** 판 아래 끝 y(기본: 안전 영역 아래) */
  bottom?: number;
}

export function Caption({
  lines,
  frame,
  sceneFrames,
  fps = VIDEO_FPS,
  bottom = CAPTION_BOX.bottom,
}: CaptionProps) {
  if (lines.length === 0) return null;
  const cues = captionCues(lines, sceneFrames, fps);
  const fade = Math.round(CAPTION_FADE_SECONDS * fps);
  const first = cues[0];
  if (!first) return null;
  const fontSize = captionFontSize(lines);
  const height = captionBoxHeight(lines.length, fontSize);
  const plateIn = ease(frame, first.enter - 2, fade);
  const out = 1 - ease(frame, first.exit, fade);
  const opacity = Math.min(plateIn, out);
  if (opacity <= 0) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: TEXT_COLUMN.left,
        width: TEXT_COLUMN.width,
        top: bottom - height,
        height,
        boxSizing: "border-box",
        padding: `${CAPTION_BOX.paddingY}px ${CAPTION_BOX.paddingX}px`,
        borderRadius: 30,
        backgroundColor: "rgba(20, 22, 22, 0.88)",
        border: `2px solid ${COLORS.line}`,
        opacity,
        transform: `translateY(${(1 - plateIn) * 18}px)`,
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
      }}
    >
      {cues.map((cue) => {
        const shown = ease(frame, cue.enter, fade);
        return (
          <div
            key={cue.line}
            style={{
              ...base,
              position: "relative",
              textAlign: "center",
              fontSize,
              fontWeight: 700,
              lineHeight: CAPTION_BOX.lineHeight,
              letterSpacing: "-0.01em",
              opacity: shown,
              transform: `translateY(${(1 - shown) * 12}px)`,
            }}
          >
            {cue.line}
          </div>
        );
      })}
    </div>
  );
}

/** 장면 이름을 위 안전 경계 바로 아래 작게 보인다. */
export function SceneHeader({ title, detail, frame }: { title: string; detail?: string; frame: number }) {
  const shown = ease(frame, 4, 14);
  return (
    <div
      style={{
        ...base,
        top: HEADER_TOP,
        left: TEXT_COLUMN.left,
        width: TEXT_COLUMN.width,
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        gap: 18,
        opacity: shown * 0.95,
        transform: `translateY(${(1 - shown) * -10}px)`,
      }}
    >
      <span style={{ width: 44, height: 2, backgroundColor: COLORS.line }} />
      <span style={{ fontSize: 34, fontWeight: 500, color: COLORS.muted, letterSpacing: "0.04em" }}>
        {title}
      </span>
      {detail ? (
        <span style={{ fontSize: 34, fontWeight: 500, color: COLORS.muted, opacity: 0.7 }}>· {detail}</span>
      ) : null}
      <span style={{ width: 44, height: 2, backgroundColor: COLORS.line }} />
    </div>
  );
}

export const TITLE_SIZE = 92;
/** 제목은 그림과 같은 가운데(540)에 맞추되 오른쪽 안전 경계를 넘지 않는 폭 */
export const TITLE_COLUMN = { left: 1080 - SAFE_AREA.right, width: 2 * SAFE_AREA.right - 1080 } as const;

/** 첫 장면 제목(훅 자막). 강조색(라임)은 여기와 맺음 카드에만. */
export function HookTitle({ text, frame, top }: { text: string; frame: number; top: number }) {
  const rows = splitTitle(text, TITLE_COLUMN.width, TITLE_SIZE);
  const fontSize = Math.min(...rows.map((row) => fitFontSize(row, TITLE_COLUMN.width, TITLE_SIZE)));
  const bar = ease(frame, 22, 16);
  return (
    <div style={{ ...base, top, left: TITLE_COLUMN.left, width: TITLE_COLUMN.width, textAlign: "center" }}>
      {rows.map((row, index) => {
        const shown = ease(frame, 6 + index * 6, 14);
        return (
          <div
            key={row}
            style={{
              fontSize,
              fontWeight: 900,
              lineHeight: 1.18,
              letterSpacing: "-0.02em",
              color: COLORS.accent,
              opacity: shown,
              transform: `translateY(${(1 - shown) * 24}px)`,
            }}
          >
            {row}
          </div>
        );
      })}
      <div
        style={{
          margin: "26px auto 0",
          width: 150 * bar,
          height: 8,
          borderRadius: 4,
          backgroundColor: COLORS.accent,
        }}
      />
    </div>
  );
}

/** 작은 이름표(캐릭터 이름·기운 이름 등) */
export function Tag({
  text,
  x,
  y,
  color = COLORS.text,
  size = 32,
  opacity = 1,
  weight = 500,
}: {
  text: string;
  x: number;
  y: number;
  color?: string;
  size?: number;
  opacity?: number;
  weight?: 500 | 700;
}) {
  return (
    <div
      style={{
        ...base,
        left: x,
        top: y,
        transform: "translate(-50%, -50%)",
        fontSize: size,
        fontWeight: weight,
        color,
        opacity,
        padding: "6px 20px",
        borderRadius: 999,
        backgroundColor: "rgba(20, 22, 22, 0.78)",
        border: `2px solid ${COLORS.line}`,
      }}
    >
      {text}
    </div>
  );
}

/** 띠 없는 작은 글(문 날짜 아래의 절기 이름 같은 보조 정보). 가운데 기준. */
export function SmallLabel({
  text,
  x,
  y,
  color = COLORS.muted,
  size = 26,
  opacity = 1,
}: {
  text: string;
  x: number;
  y: number;
  color?: string;
  size?: number;
  opacity?: number;
}) {
  return (
    <div
      style={{
        ...base,
        left: x,
        top: y,
        transform: "translate(-50%, -50%)",
        fontSize: size,
        fontWeight: 500,
        color,
        opacity,
        textShadow: "0 2px 8px rgba(5, 6, 6, 0.85)",
      }}
    >
      {text}
    </div>
  );
}

/** 대운 풀이 칩이 놓이는 높이(장면 머리글 아래). 십 년이 처음 나오는 장면에만 그린다(VideoProps.decadeScene). */
export const DECADE_CHIP_TOP = HEADER_TOP + 84;

/**
 * 대운 풀이 칩: "대운 · 10년마다 바뀌는 큰 운의 흐름". 화면 고정 글(AI 자막이 아님)이라 숫자를 쓴다.
 * 머리글 아래 가운데에 두어 자막판·캐릭터와 겹치지 않는다. frame = 장면이 보인 지 몇 프레임.
 */
export function DecadeChip({ term, gloss, frame }: { term: string; gloss: string; frame: number }) {
  const shown = ease(frame, 14, 14);
  if (shown <= 0) return null;
  return (
    <div
      style={{
        ...base,
        top: DECADE_CHIP_TOP,
        left: TEXT_COLUMN.left,
        width: TEXT_COLUMN.width,
        display: "flex",
        justifyContent: "center",
        opacity: shown,
        transform: `translateY(${(1 - shown) * -10}px)`,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 16,
          padding: "10px 28px",
          borderRadius: 999,
          backgroundColor: "rgba(20, 22, 22, 0.82)",
          border: `2px solid ${COLORS.line}`,
          fontSize: 34,
        }}
      >
        <span style={{ fontWeight: 700, color: COLORS.text }}>{term}</span>
        <span style={{ width: 2, height: 28, backgroundColor: COLORS.line }} />
        <span style={{ fontWeight: 500, color: COLORS.muted }}>{gloss}</span>
      </div>
    </div>
  );
}
