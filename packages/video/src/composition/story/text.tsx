// 영상 B 화면 글(P23): 자막판(강조 낱말 색·줄마다 차례로 등장), 첫 장면 제목, 연도 글판, 맺음 카드 글.
// 영상 A와 같은 안전 영역·글자 폭 어림(layout.ts)을 쓴다 — 자막이 화면 밖으로 넘치거나 캐릭터 얼굴을 덮지 않게.
import { getInfo, loadFont } from "@remotion/google-fonts/NotoSansKR";
import type { CSSProperties } from "react";
import { VIDEO_FPS } from "../../props.ts";
import type { StoryVideoProps } from "../../story-props.ts";
import { subsetsFor } from "../fonts.ts";
import { SERVICE_LABELS } from "../labels.ts";
import { CAPTION_BOX, captionBoxHeight, fitFontSize, SAFE_AREA, splitTitle, TEXT_COLUMN } from "../layout.ts";
import { ease } from "../motion.ts";
import { COLORS, ELEMENT_WORDS, FONT_FAMILY } from "../theme.ts";
import { storyCaptionEnters } from "./timeline.ts";

const FADE = Math.round(0.3 * VIDEO_FPS);

const base: CSSProperties = {
  position: "absolute",
  fontFamily: FONT_FAMILY,
  color: COLORS.text,
  whiteSpace: "nowrap",
  wordBreak: "keep-all",
};

/** 가장 긴 줄에 맞춘 글자 크기(영상 A 자막과 같은 기준, 조금 크게) */
export function storyCaptionSize(lines: readonly string[]): number {
  return Math.min(
    ...lines.map((l) => fitFontSize(l, CAPTION_BOX.innerWidth, 52, CAPTION_BOX.minFontSize)),
    52,
  );
}

function withEmphasis(line: string, emphasis: string | null, color: string, glow: number) {
  if (!emphasis) return line;
  const at = line.indexOf(emphasis);
  if (at < 0) return line;
  return (
    <>
      {line.slice(0, at)}
      <span style={{ color, textShadow: `0 0 ${18 * glow}px ${color}` }}>{emphasis}</span>
      {line.slice(at + emphasis.length)}
    </>
  );
}

export interface StoryCaptionProps {
  lines: readonly string[];
  emphasis: string | null;
  /** 강조 색(캐릭터 오행의 밝은 색) */
  accent: string;
  frame: number;
  sceneFrames: number;
  fps?: number;
  bottom?: number;
}

/** 자막판: 판이 먼저 떠오르고 줄이 차례로 나온다. 강조 낱말은 그 줄이 나온 뒤 색이 서서히 든다. */
export function StoryCaption({
  lines,
  emphasis,
  accent,
  frame,
  sceneFrames,
  fps = VIDEO_FPS,
  bottom = CAPTION_BOX.bottom,
}: StoryCaptionProps) {
  if (lines.length === 0) return null;
  const enters = storyCaptionEnters(lines, sceneFrames, fps);
  const fontSize = storyCaptionSize(lines);
  const height = captionBoxHeight(lines.length, fontSize);
  const first = enters[0] ?? 0;
  const plateIn = ease(frame, first - 4, FADE);
  const out = 1 - ease(frame, sceneFrames - FADE, FADE);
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
        backgroundColor: "rgba(16, 18, 18, 0.9)",
        border: `2px solid ${COLORS.line}`,
        boxShadow: "0 18px 40px rgba(0,0,0,0.35)",
        opacity,
        transform: `translateY(${(1 - plateIn) * 20}px)`,
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
      }}
    >
      {lines.map((line, index) => {
        const enter = enters[index] ?? first;
        const shown = ease(frame, enter, FADE);
        const glow = ease(frame, enter + FADE, FADE * 2);
        const id = `${index}-${line}`;
        return (
          <div
            key={id}
            style={{
              ...base,
              position: "relative",
              textAlign: "center",
              fontSize,
              fontWeight: 700,
              lineHeight: CAPTION_BOX.lineHeight,
              letterSpacing: "-0.01em",
              opacity: shown,
              transform: `translateY(${(1 - shown) * 14}px)`,
            }}
          >
            {withEmphasis(line, emphasis, accent, glow)}
          </div>
        );
      })}
    </div>
  );
}

const TITLE_SIZE = 84;
export const STORY_TITLE_TOP = 250;

/** 첫 장면 큰 제목(두 줄까지) + 그 아래 작은 영상 이름. 0프레임부터 보인다(썸네일). */
export function StoryTitle({
  title,
  subtitle,
  frame,
  accent,
}: {
  title: string;
  subtitle: string;
  frame: number;
  accent: string;
}) {
  const rows = splitTitle(title, TEXT_COLUMN.width, TITLE_SIZE);
  const size = Math.min(...rows.map((r) => fitFontSize(r, TEXT_COLUMN.width, TITLE_SIZE)));
  const settle = ease(frame, 0, 9);
  return (
    <div
      style={{ position: "absolute", left: TEXT_COLUMN.left, width: TEXT_COLUMN.width, top: STORY_TITLE_TOP }}
    >
      <div
        style={{
          ...base,
          position: "relative",
          textAlign: "center",
          fontSize: 34,
          fontWeight: 500,
          color: accent,
          letterSpacing: "0.08em",
          opacity: 0.6 + 0.4 * settle,
        }}
      >
        {subtitle}
      </div>
      {rows.map((row) => (
        <div
          key={row}
          style={{
            ...base,
            position: "relative",
            textAlign: "center",
            fontSize: size,
            fontWeight: 900,
            lineHeight: 1.18,
            transform: `scale(${0.97 + 0.03 * settle})`,
          }}
        >
          {row}
        </div>
      ))}
    </div>
  );
}

/** 그림 위 작은 글판(연도 등). 계산이 준 값만 쓴다. */
export function StoryPlate({ text, frame, color }: { text: string; frame: number; color: string }) {
  const shown = ease(frame, 6, FADE);
  return (
    <div
      style={{
        ...base,
        top: SAFE_AREA.top + 40,
        left: TEXT_COLUMN.left,
        width: TEXT_COLUMN.width,
        textAlign: "center",
        opacity: shown,
        transform: `translateY(${(1 - shown) * -12}px)`,
      }}
    >
      <span
        style={{
          display: "inline-block",
          padding: "10px 30px",
          borderRadius: 999,
          border: `2px solid ${color}`,
          color,
          fontSize: 46,
          fontWeight: 900,
          backgroundColor: "rgba(16,18,18,0.75)",
        }}
      >
        {text}
      </span>
    </div>
  );
}

/** 맺음 카드: 영상 이름·서비스 이름·사주 요약 칩·책 안내·AI 표시(계산·고정 글, AI 글 아님) */
export const STORY_CLOSING = {
  more: "자세한 이야기는 책에서 읽어 보세요",
  aiNote: SERVICE_LABELS.aiNote,
  service: SERVICE_LABELS.name,
} as const;

export function StoryClosingCard({
  title,
  frame,
  accent,
  summary,
}: {
  title: string;
  frame: number;
  accent: string;
  summary?: string;
}) {
  const shown = ease(frame, 8, FADE * 2);
  return (
    <div
      style={{
        position: "absolute",
        left: TEXT_COLUMN.left,
        width: TEXT_COLUMN.width,
        top: STORY_TITLE_TOP - 16,
        boxSizing: "border-box",
        padding: "28px 36px 30px",
        borderRadius: 34,
        backgroundColor: "rgba(16, 18, 19, 0.82)",
        border: `1.5px solid ${COLORS.line}`,
        borderTop: `4px solid ${accent}`,
        boxShadow: "0 20px 50px rgba(0, 0, 0, 0.4)",
        textAlign: "center",
        opacity: shown,
        transform: `translateY(${(1 - shown) * 16}px)`,
      }}
    >
      <div style={{ ...base, position: "relative", fontSize: 38, fontWeight: 900, color: COLORS.accent }}>
        {STORY_CLOSING.service}
      </div>
      <div
        style={{
          ...base,
          position: "relative",
          fontSize: fitFontSize(title, TEXT_COLUMN.width - 80, 58, 36),
          fontWeight: 900,
          marginTop: 8,
        }}
      >
        {title}
      </div>
      {summary ? (
        <div
          style={{
            marginTop: 14,
            display: "inline-block",
            padding: "8px 24px",
            borderRadius: 999,
            backgroundColor: "rgba(5, 6, 6, 0.6)",
            border: `1.5px solid ${COLORS.line}`,
            fontFamily: FONT_FAMILY,
            fontSize: 28,
            fontWeight: 700,
            color: accent,
            whiteSpace: "nowrap",
          }}
        >
          {summary}
        </div>
      ) : null}
      <div
        style={{
          ...base,
          position: "relative",
          fontSize: 30,
          fontWeight: 500,
          color: COLORS.text,
          marginTop: 14,
        }}
      >
        {STORY_CLOSING.more}
      </div>
      <div
        style={{
          ...base,
          position: "relative",
          fontSize: 24,
          fontWeight: 500,
          color: COLORS.muted,
          marginTop: 8,
        }}
      >
        {STORY_CLOSING.aiNote}
      </div>
    </div>
  );
}

/** 영상 B 맺음 카드 요약 칩(고정 계산값 — 폰트 구간 포함) */
export function storyClosingSummary(props: Pick<StoryVideoProps, "character" | "meeting">): string {
  return `${ELEMENT_WORDS[props.character.element]}의 결 · 돕는 기운 ${ELEMENT_WORDS[props.meeting]}`;
}

/** 영상 B 화면 글 전부(굵기별) — 폰트 구간을 고르는 데 쓴다. */
export function storyTextByWeight(props: StoryVideoProps): Record<"500" | "700" | "900", string> {
  const captions = props.scenes.flatMap((s) => s.lines).join("");
  const plates = props.scenes.flatMap((s) => (s.plate ? [s.plate] : [])).join("");
  const summary = storyClosingSummary(props);
  return {
    "500": `${STORY_SUBTITLE}${STORY_CLOSING.more}${STORY_CLOSING.aiNote}`,
    "700": `${captions}${summary}`,
    "900": `${props.title}${plates}${STORY_CLOSING.service}`,
  };
}

export const STORY_SUBTITLE = "내 인생 이야기";

type DeclaredSubset = "korean" | "latin";

/** 렌더 전에 한 번(브라우저에서만). 화면에 나오는 글자의 폰트 구간만 받는다(영상 A fonts.ts와 같은 방식). */
export function loadStoryFonts(props: StoryVideoProps): void {
  if (typeof FontFace === "undefined") return;
  getInfo();
  const texts = storyTextByWeight(props);
  for (const weight of Object.keys(texts) as ("500" | "700" | "900")[]) {
    loadFont("normal", { weights: [weight], subsets: subsetsFor(texts[weight]) as DeclaredSubset[] });
  }
}
