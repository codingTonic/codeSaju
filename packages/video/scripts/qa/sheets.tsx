// 시각 확인용 정지 화면: 장면별 가운데 프레임을 한 장에 모은 밀착 인화(contact sheet)와 캐릭터 10종 모음.
// 영상 컴포넌트(VideoFrame)를 그대로 줄여 그리므로 실제 렌더와 같은 그림이다.
import { useState } from "react";
import { AbsoluteFill, type CalculateMetadataFunction } from "remotion";
import { CHARACTERS, Character, type Expression } from "../../src/composition/characters/index.tsx";
import { loadVideoFonts } from "../../src/composition/fonts.ts";
import { ElementSprite } from "../../src/composition/sprites.tsx";
import { StoryFrame } from "../../src/composition/story/BookStory.tsx";
import { loadStoryFonts } from "../../src/composition/story/text.tsx";
import { storyTimeline } from "../../src/composition/story/timeline.ts";
import { COLORS, ELEMENT_WORDS, FONT_FAMILY } from "../../src/composition/theme.ts";
import { middleFrame, sceneTimeline } from "../../src/composition/timeline.ts";
import { VideoFrame } from "../../src/composition/VideoFrame.tsx";
import { VIDEO_HEIGHT, VIDEO_WIDTH, type VideoProps } from "../../src/props.ts";
import type { StoryVideoProps } from "../../src/story-props.ts";

export const SHEET = { columns: 5, scale: 0.3, gap: 24, label: 56 } as const;
const CELL_W = VIDEO_WIDTH * SHEET.scale;
const CELL_H = VIDEO_HEIGHT * SHEET.scale;

export type ContactSheetProps = { video: VideoProps };

export function contactSheetSize(sceneCount: number) {
  const rows = Math.ceil(sceneCount / SHEET.columns);
  return {
    width: Math.round(SHEET.columns * CELL_W + (SHEET.columns + 1) * SHEET.gap),
    height: Math.round(rows * (CELL_H + SHEET.label) + (rows + 1) * SHEET.gap),
  };
}

export const calculateContactSheet: CalculateMetadataFunction<ContactSheetProps> = ({ props }) => ({
  ...contactSheetSize(props.video.scenes.length),
  durationInFrames: 1,
});

export function ContactSheet({ video }: ContactSheetProps) {
  useState(() => loadVideoFonts(video));
  const windows = sceneTimeline(video);
  return (
    <AbsoluteFill style={{ backgroundColor: "#202323", fontFamily: FONT_FAMILY }}>
      {windows.map((window, index) => {
        const col = index % SHEET.columns;
        const row = Math.floor(index / SHEET.columns);
        const left = SHEET.gap + col * (CELL_W + SHEET.gap);
        const top = SHEET.gap + row * (CELL_H + SHEET.label + SHEET.gap);
        return (
          <div key={window.scene.id} style={{ position: "absolute", left, top, width: CELL_W }}>
            <div style={{ height: SHEET.label, color: COLORS.text, fontSize: 26, fontWeight: 700 }}>
              {`${index + 1}. ${window.scene.name}`}
            </div>
            <div style={{ position: "relative", width: CELL_W, height: CELL_H, overflow: "hidden" }}>
              <div
                style={{
                  position: "absolute",
                  width: VIDEO_WIDTH,
                  height: VIDEO_HEIGHT,
                  transform: `scale(${SHEET.scale})`,
                  transformOrigin: "top left",
                }}
              >
                <VideoFrame video={video} frame={middleFrame(window)} windows={windows} />
              </div>
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
}

/** 캐릭터 모음: 위 두 줄은 기본 표정, 아래 두 줄은 무거운 짐 장면의 힘들어하는 표정(strained), 맨 아래는 오행 그림. */
export const CHARACTER_SHEET = { width: 1700, height: 2180 } as const;

const SHEET_ROWS: { expression: Expression; top: number; suffix: string }[] = [
  { expression: "smile", top: 0, suffix: "" },
  { expression: "strained", top: 940, suffix: " · 힘듦" },
];

export function CharacterSheet() {
  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg, fontFamily: FONT_FAMILY }}>
      <svg width={CHARACTER_SHEET.width} height={CHARACTER_SHEET.height} aria-hidden="true">
        {SHEET_ROWS.flatMap(({ expression, top, suffix }) =>
          CHARACTERS.map((c, i) => {
            const x = 170 + (i % 5) * 340;
            const y = top + 430 + Math.floor(i / 5) * 470;
            return (
              <g key={`${expression}${c.stemKo}`}>
                <rect x={x - 150} y={y - 360} width={300} height={430} rx={28} fill={COLORS.surface} />
                <Character
                  stemKo={c.stemKo}
                  element={c.element}
                  frame={20 + i * 7}
                  x={x}
                  y={y - 20}
                  scale={1.25}
                  expression={expression}
                />
                <text x={x} y={y + 40} fill={COLORS.text} fontSize={34} fontWeight={700} textAnchor="middle">
                  {`${c.stemKo} · ${c.name}${suffix}`}
                </text>
              </g>
            );
          }),
        )}
        {(["목", "화", "토", "금", "수"] as const).map((element, i) => (
          <g key={element}>
            <ElementSprite element={element} frame={10 + i * 9} x={300 + i * 280} y={2050} scale={1.1} />
            <text x={380 + i * 280} y={2064} fill={COLORS.muted} fontSize={30} fontWeight={500}>
              {ELEMENT_WORDS[element]}
            </text>
          </g>
        ))}
      </svg>
    </AbsoluteFill>
  );
}

// ── 영상 B(P23) 밀착 인화 ──────────────────────────────────────

export type StoryContactSheetProps = { video: StoryVideoProps };

export const calculateStoryContactSheet: CalculateMetadataFunction<StoryContactSheetProps> = ({ props }) => ({
  ...contactSheetSize(props.video.scenes.length),
  durationInFrames: 1,
});

/** 장면마다 자막이 다 나온 뒤(본편의 70%) 프레임을 모은다. */
export function StoryContactSheet({ video }: StoryContactSheetProps) {
  useState(() => loadStoryFonts(video));
  const windows = storyTimeline(video);
  return (
    <AbsoluteFill style={{ backgroundColor: "#202323", fontFamily: FONT_FAMILY }}>
      {windows.map((window, index) => {
        const col = index % SHEET.columns;
        const row = Math.floor(index / SHEET.columns);
        const left = SHEET.gap + col * (CELL_W + SHEET.gap);
        const top = SHEET.gap + row * (CELL_H + SHEET.label + SHEET.gap);
        const frame = window.from + Math.floor((window.to - window.from) * 0.7);
        return (
          <div key={window.scene.id} style={{ position: "absolute", left, top, width: CELL_W }}>
            <div style={{ height: SHEET.label, color: COLORS.text, fontSize: 24, fontWeight: 700 }}>
              {`${index + 1}. ${window.scene.id} · ${window.scene.visual}/${window.scene.action} · ${window.scene.seconds}s`}
            </div>
            <div style={{ position: "relative", width: CELL_W, height: CELL_H, overflow: "hidden" }}>
              <div
                style={{
                  position: "absolute",
                  width: VIDEO_WIDTH,
                  height: VIDEO_HEIGHT,
                  transform: `scale(${SHEET.scale})`,
                  transformOrigin: "top left",
                }}
              >
                <StoryFrame video={video} frame={frame} windows={windows} />
              </div>
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
}
