// 화면 글: 자막판 · 장면 머리글 · 첫 장면 제목. 모두 안전 영역 안의 글자 띠(TEXT_COLUMN)에 놓인다.
import type { Element } from "@paseo/saju-core";
import type { CSSProperties } from "react";
import { VIDEO_FPS } from "../props.ts";
import {
  CAPTION_BOX,
  captionBoxHeight,
  clampCenterX,
  fitFontSize,
  HEADER_TOP,
  SAFE_AREA,
  splitTitle,
  TEXT_COLUMN,
} from "./layout.ts";
import { ease } from "./motion.ts";
import { CAPTION_EMPHASIS_COLORS, COLORS, FONT_FAMILY } from "./theme.ts";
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
  /** 강조 낱말과 상단 띠에 쓸 오행(없으면 기본 흰 자막) */
  element?: Element;
  /** 자막 안에서 색으로 짚을 후보 낱말(우선순위 순서대로, 실제 들어 있는 첫 낱말 하나만 강조) */
  keywords?: readonly string[];
}

const DEFAULT_CAPTION_KEYWORDS = [
  "대운",
  "이번 달",
  "다음 달",
  "새해 첫 달",
  "나무",
  "불",
  "흙",
  "쇠",
  "물",
  "책임",
  "배움",
  "재능",
  "사람",
  "여유",
  "균형",
  "중심",
  "흐름",
] as const;

/** 자막 줄들 가운데 가장 의미 있는 핵심어 하나를 결정론적으로 고른다(없으면 null). */
export function pickCaptionEmphasis(
  lines: readonly string[],
  keywords: readonly string[] = [],
): string | null {
  const joined = lines.join(" ");
  for (const raw of [...keywords, ...DEFAULT_CAPTION_KEYWORDS]) {
    const word = raw.trim();
    if (word.length > 0 && joined.includes(word)) return word;
  }
  return null;
}

function renderEmphasizedLine(line: string, emphasis: string | null, accent: string, glow: number) {
  if (!emphasis) return line;
  const at = line.indexOf(emphasis);
  if (at < 0) return line;
  return (
    <>
      {line.slice(0, at)}
      <span style={{ color: accent, textShadow: `0 0 ${(16 * glow).toFixed(1)}px ${accent}` }}>
        {emphasis}
      </span>
      {line.slice(at + emphasis.length)}
    </>
  );
}

export function Caption({
  lines,
  frame,
  sceneFrames,
  fps = VIDEO_FPS,
  bottom = CAPTION_BOX.bottom,
  element,
  keywords,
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
  const accent = element ? CAPTION_EMPHASIS_COLORS[element] : null;
  const emphasis = accent ? pickCaptionEmphasis(lines, keywords) : null;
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
        backgroundColor: "rgba(15, 17, 18, 0.91)",
        border: `1.5px solid ${COLORS.line}`,
        borderTop: accent ? `3px solid ${accent}` : `1.5px solid ${COLORS.line}`,
        boxShadow: "0 18px 42px rgba(0, 0, 0, 0.42)",
        opacity,
        transform: `translateY(${(1 - plateIn) * 18}px)`,
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
      }}
    >
      {cues.map((cue) => {
        const shown = ease(frame, cue.enter, fade);
        const glow = ease(frame, cue.enter + fade, fade * 2);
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
            {accent ? renderEmphasizedLine(cue.line, emphasis, accent, glow) : cue.line}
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

/** 첫 장면 제목(훅 자막). 강조색(라임)은 여기와 맺음 카드의 서비스 이름에만. */
export function HookTitle({ text, frame, top }: { text: string; frame: number; top: number }) {
  const rows = splitTitle(text, TITLE_COLUMN.width, TITLE_SIZE);
  const fontSize = Math.min(...rows.map((row) => fitFontSize(row, TITLE_COLUMN.width, TITLE_SIZE)));
  // 0프레임부터 다 보인다(썸네일). 자리 잡는 움직임만 약 0.3초.
  const bar = 0.5 + 0.5 * ease(frame, 0, 9);
  return (
    <div style={{ ...base, top, left: TITLE_COLUMN.left, width: TITLE_COLUMN.width, textAlign: "center" }}>
      {rows.map((row, index) => {
        const shown = ease(frame, index * 2, 9);
        return (
          <div
            key={row}
            style={{
              fontSize,
              fontWeight: 900,
              lineHeight: 1.18,
              letterSpacing: "-0.02em",
              color: COLORS.accent,
              transform: `translateY(${(1 - shown) * 10}px)`,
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
        textShadow: "0 2px 8px rgba(5, 6, 6, 0.85)",
      }}
    >
      {text}
    </div>
  );
}

/** 지금의 대운 장면 풀이 글판이 놓이는 높이(장면 머리글 아래). */
export const DECADE_PANEL_TOP = HEADER_TOP + 84;

/**
 * 지금의 대운 장면 풀이 글판: "10년마다 바뀌는 큰 운의 흐름"(카드 4 용어 칸과 같은 뜻). 연도는 그 아래 칸마다 그린다(P20).
 * 머리글 아래 가운데에 두어 칸·자막판과 겹치지 않는다. frame = 장면이 보인 지 몇 프레임.
 */
export function DecadePanel({ gloss, frame }: { gloss: string; frame: number }) {
  const shown = ease(frame, 8, 14);
  if (shown <= 0) return null;
  return (
    <div
      style={{
        ...base,
        top: DECADE_PANEL_TOP,
        left: TEXT_COLUMN.left,
        width: TEXT_COLUMN.width,
        boxSizing: "border-box",
        padding: "22px 40px 24px",
        borderRadius: 30,
        backgroundColor: "rgba(20, 22, 22, 0.84)",
        border: `2px solid ${COLORS.line}`,
        textAlign: "center",
        fontSize: fitFontSize(gloss, TEXT_COLUMN.width - 96, 36, 28),
        fontWeight: 500,
        color: COLORS.text,
        opacity: shown,
        transform: `translateY(${(1 - shown) * -10}px)`,
      }}
    >
      {gloss}
    </div>
  );
}

/**
 * 기운 이름표 + 그 아래 생활의 뜻(작은 글): "물" / "책임·남의 기대". 기운 장면(타고난 모습·무거운 짐·나를 돕는 기운)이 쓴다.
 * 둘 다 글자 띠 안으로 당겨 오른쪽 버튼 자리와 겹치지 않게 한다. y = 이름표 가운데.
 */
export function ElementLabel({
  name,
  meaning,
  note,
  x,
  y,
  color,
  opacity = 1,
}: {
  name: string;
  meaning: string;
  /** 생활의 뜻 아래 작은 셋째 줄(무거운 짐 장면: 힘의 균형으로 본 그 기운) */
  note?: string;
  x: number;
  y: number;
  color: string;
  opacity?: number;
}) {
  const nameSize = 36;
  const meaningSize = 30;
  const noteSize = 26;
  return (
    <>
      <Tag
        text={name}
        x={clampCenterX(x, name, nameSize, 22)}
        y={y}
        color={color}
        size={nameSize}
        weight={700}
        opacity={opacity}
      />
      <SmallLabel
        text={meaning}
        x={clampCenterX(x, meaning, meaningSize, 4)}
        y={y + 56}
        color={COLORS.text}
        size={meaningSize}
        opacity={opacity}
      />
      {note ? (
        <SmallLabel
          text={note}
          x={clampCenterX(x, note, noteSize, 4)}
          y={y + 100}
          color={COLORS.muted}
          size={noteSize}
          opacity={opacity}
        />
      ) : null}
    </>
  );
}
