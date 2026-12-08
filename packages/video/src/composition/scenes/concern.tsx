// 고민 장면 다섯 갈래(고민 종류만 씀, 결정 P11): 마주 보는 두 마음 · 작업대 · 주머니와 저울 · 길동무 · 거울 연못.
// P20: 머리글 아래 배지 한 줄 — '태어난 달의 힘' × 고민 종류의 모양(그 밖 고민은 카드 3 방향). 고민 글은 쓰지 않는다.
import type { ConcernBadge, ConcernKind } from "@paseo/content";
import type { Element } from "@paseo/saju-core";
import type { ReactElement } from "react";
import { Character, Shade } from "../characters/index.tsx";
import { fitFontSize, HEADER_TOP, TEXT_COLUMN } from "../layout.ts";
import { ease, wave } from "../motion.ts";
import { Backdrop, BottomFade, Glow, GROUND_Y } from "../stage.tsx";
import { Caption, SceneHeader } from "../text.tsx";
import { COLORS, ELEMENT_COLORS, FONT_FAMILY, mix, SEASON_PALETTES, type Season, tones } from "../theme.ts";
import { SceneLayout, type SceneProps } from "./common.tsx";

interface ArtProps {
  stemKo: string;
  element: Element;
  season: Season;
  t: number;
}

function Love({ stemKo, element, t }: ArtProps) {
  const lean = ease(t, 20, 120) * 26;
  const heart = 1 + Math.max(0, wave(t, 40)) * 0.12;
  const left = 300 + lean;
  const right = 790 - lean;
  const heartColor = mix(ELEMENT_COLORS.화, COLORS.text, 0.25);
  return (
    <g>
      <Character
        stemKo={stemKo}
        element={element}
        frame={t}
        x={left}
        y={GROUND_Y + 10}
        scale={1.75}
        look={0.8}
      />
      <Shade frame={t} x={right} y={GROUND_Y + 10} scale={1.8} />
      <path
        d={`M ${left + 130} ${GROUND_Y - 240} Q 545 ${GROUND_Y - 400} ${right - 100} ${GROUND_Y - 240}`}
        stroke={mix(COLORS.muted, COLORS.bg, 0.35)}
        strokeWidth={5}
        strokeDasharray="4 18"
        strokeLinecap="round"
        fill="none"
      />
      <g transform={`translate(545 ${GROUND_Y - 362}) scale(${heart * 1.3})`}>
        <Glow cx={0} cy={-8} r={80} color={heartColor} opacity={0.35} />
        <path
          d="M 0 22 C -40 -6 -34 -40 -12 -40 C -2 -40 0 -30 0 -26 C 0 -30 2 -40 12 -40 C 34 -40 40 -6 0 22 Z"
          fill={heartColor}
        />
      </g>
    </g>
  );
}

function Work({ stemKo, element, t }: ArtProps) {
  const wood = mix(ELEMENT_COLORS.토, COLORS.bg, 0.5);
  const top = mix(ELEMENT_COLORS.토, COLORS.bg, 0.3);
  const tap = Math.max(0, wave(t, 30));
  const hit = tap > 0.92;
  return (
    <g>
      <Character
        stemKo={stemKo}
        element={element}
        frame={t}
        x={420}
        y={GROUND_Y - 70}
        scale={1.8}
        look={0.6}
      />
      <rect x={170} y={GROUND_Y - 120} width={740} height={38} rx={14} fill={top} />
      <rect x={200} y={GROUND_Y - 84} width={680} height={20} rx={6} fill={wood} />
      <rect x={220} y={GROUND_Y - 70} width={30} height={170} rx={8} fill={wood} />
      <rect x={830} y={GROUND_Y - 70} width={30} height={170} rx={8} fill={wood} />
      <g transform={`translate(700 ${GROUND_Y - 120})`}>
        <rect x={-70} y={-60} width={140} height={60} rx={10} fill={mix(COLORS.line, COLORS.text, 0.2)} />
        <rect x={-50} y={-90} width={100} height={34} rx={8} fill={mix(COLORS.line, COLORS.text, 0.3)} />
        {hit ? (
          <g fill={ELEMENT_COLORS.토}>
            <circle cx={-60} cy={-110} r={5} />
            <circle cx={0} cy={-128} r={6} />
            <circle cx={58} cy={-112} r={5} />
          </g>
        ) : null}
      </g>
      <g transform={`translate(640 ${GROUND_Y - 260}) rotate(${-30 + tap * 34} 0 80)`}>
        <rect x={-6} y={0} width={12} height={110} rx={6} fill={wood} />
        <rect x={-34} y={-14} width={68} height={32} rx={8} fill={tones("금").base} />
      </g>
    </g>
  );
}

function Money({ stemKo, element, t }: ArtProps) {
  const tilt = wave(t, 90) * 10 * (1 - ease(t, 30, 150) * 0.8);
  const metal = tones("금");
  const pouch = mix(ELEMENT_COLORS.토, COLORS.bg, 0.42);
  const coin = tones("토");
  return (
    <g>
      <Character
        stemKo={stemKo}
        element={element}
        frame={t}
        x={850}
        y={GROUND_Y + 10}
        scale={1.25}
        look={-0.8}
      />
      <g transform={`translate(205 ${GROUND_Y})`}>
        <path
          d="M -100 0 C -126 -80 -90 -160 -40 -176 L -26 -206 Q 0 -218 26 -206 L 40 -176 C 90 -160 126 -80 100 0 Z"
          fill={pouch}
        />
        <path
          d="M -36 -180 Q 0 -166 36 -180"
          stroke={COLORS.muted}
          strokeWidth={8}
          strokeLinecap="round"
          fill="none"
        />
        <rect
          x={10}
          y={-92}
          width={58}
          height={50}
          rx={10}
          fill={mix(pouch, COLORS.text, 0.25)}
          transform="rotate(-8 39 -67)"
        />
        <path
          d="M 18 -86 L 60 -50 M 60 -86 L 18 -50"
          stroke={mix(pouch, COLORS.bg, 0.4)}
          strokeWidth={4}
          strokeDasharray="6 6"
          transform="rotate(-8 39 -67)"
        />
      </g>
      <g transform={`translate(505 ${GROUND_Y})`}>
        <rect x={-50} y={-14} width={100} height={20} rx={8} fill={metal.shade} />
        <rect x={-8} y={-330} width={16} height={320} rx={8} fill={metal.base} />
        <circle cy={-330} r={14} fill={metal.light} />
        <g transform={`translate(0 -320) rotate(${tilt})`}>
          <rect x={-170} y={-7} width={340} height={14} rx={7} fill={metal.light} />
          {[-150, 150].map((x, i) => (
            <g key={x} transform={`translate(${x} 0) rotate(${-tilt})`}>
              <path d="M 0 0 L -50 120 M 0 0 L 50 120" stroke={metal.shade} strokeWidth={4} />
              <path d="M -70 120 Q 0 160 70 120 Z" fill={metal.base} />
              {i === 0 ? (
                <g>
                  <ellipse cx={-18} cy={112} rx={22} ry={8} fill={coin.light} />
                  <ellipse cx={14} cy={106} rx={22} ry={8} fill={coin.base} />
                </g>
              ) : (
                <ellipse cx={0} cy={110} rx={22} ry={8} fill={coin.light} />
              )}
            </g>
          ))}
        </g>
      </g>
    </g>
  );
}

function People({ stemKo, element, season, t }: ArtProps) {
  const palette = SEASON_PALETTES[season];
  const bobA = Math.abs(wave(t, 34)) * 10;
  const bobB = Math.abs(wave(t, 34, 17)) * 10;
  const leftX = 280;
  const rightX = 800;
  const poleY = GROUND_Y - 220;
  const pack = tones("토");
  const dash = (t * 4) % 80;
  return (
    <g>
      <path
        d={`M -20 ${GROUND_Y + 40} L 1100 ${GROUND_Y + 40}`}
        stroke={mix(palette.hills[2], COLORS.text, 0.12)}
        strokeWidth={10}
        strokeDasharray="40 40"
        strokeDashoffset={dash}
        strokeLinecap="round"
      />
      <Character
        stemKo={stemKo}
        element={element}
        frame={t}
        x={leftX}
        y={GROUND_Y + 10 - bobA}
        scale={1.55}
        look={0.8}
      />
      <Shade frame={t} x={rightX} y={GROUND_Y + 10 - bobB} scale={1.55} phase={20} />
      <path
        d={`M ${leftX + 100} ${poleY - bobA} L ${rightX - 80} ${poleY - bobB}`}
        stroke={mix(ELEMENT_COLORS.토, COLORS.bg, 0.45)}
        strokeWidth={12}
        strokeLinecap="round"
      />
      <g transform={`translate(540 ${poleY - (bobA + bobB) / 2})`}>
        <path d="M 0 0 L 0 26" stroke={COLORS.muted} strokeWidth={5} />
        <path
          d="M -14 30 L 14 30 C 58 44 76 96 58 124 C 42 146 -42 146 -58 124 C -76 96 -58 44 -14 30 Z"
          fill={pack.shade}
        />
        <path d="M -20 22 L 0 34 L 20 22 L 12 40 L -12 40 Z" fill={pack.base} />
        <path
          d="M -40 70 C -46 92 -40 112 -26 126"
          stroke={pack.light}
          strokeWidth={6}
          strokeLinecap="round"
          fill="none"
          opacity={0.5}
        />
      </g>
    </g>
  );
}

function Pond({ stemKo, element, season, t }: ArtProps) {
  const palette = SEASON_PALETTES[season];
  const water = mix(ELEMENT_COLORS.수, COLORS.bg, 0.62);
  const id = "pond-clip";
  return (
    <g>
      <defs>
        <clipPath id={id}>
          <ellipse cx={540} cy={GROUND_Y + 20} rx={430} ry={112} />
        </clipPath>
      </defs>
      <ellipse
        cx={540}
        cy={GROUND_Y + 20}
        rx={444}
        ry={130}
        fill={mix(palette.hills[2], COLORS.text, 0.08)}
      />
      <ellipse cx={540} cy={GROUND_Y + 20} rx={430} ry={112} fill={water} />
      <g clipPath={`url(#${id})`}>
        <g transform={`translate(0 ${2 * (GROUND_Y - 80)}) scale(1 -1)`} opacity={0.32}>
          <Character stemKo={stemKo} element={element} frame={t} x={540} y={GROUND_Y - 80} scale={1.7} />
        </g>
        {[0, 1, 2].map((i) => {
          const r = ((t * 1.6 + i * 60) % 180) + 20;
          return (
            <ellipse
              key={i}
              cx={540}
              cy={GROUND_Y + 30}
              rx={r * 2}
              ry={r * 0.45}
              stroke={mix(ELEMENT_COLORS.수, COLORS.text, 0.3)}
              strokeWidth={3}
              fill="none"
              opacity={Math.max(0, 0.5 - r / 400)}
            />
          );
        })}
      </g>
      <Character
        stemKo={stemKo}
        element={element}
        frame={t}
        x={540}
        y={GROUND_Y - 80}
        scale={1.7}
        expression="calm"
      />
    </g>
  );
}

const ART: Record<ConcernKind, (props: ArtProps) => ReactElement> = {
  love: Love,
  work: Work,
  money: Money,
  people: People,
  other: Pond,
};

/** 고민 장면 배지가 놓이는 높이(머리글 아래) */
export const CONCERN_BADGE_TOP = HEADER_TOP + 70;
const BADGE_PADDING_X = 40;

/** 배지 글 크기: 한 줄로 들어가는 크기(38 → 최소 28). 그래도 넘치면 두 줄로 감긴다. */
export function concernBadgeSize(text: string): number {
  return fitFontSize(text, TEXT_COLUMN.width - BADGE_PADDING_X * 2, 38, 28);
}

/** 고민 장면 배지: 작은 머리말("태어난 달의 힘") + 그 고민에서 드러나기 쉬운 모양. */
export function ConcernBadgePanel({ badge, frame }: { badge: ConcernBadge; frame: number }) {
  const shown = ease(frame, 10, 14);
  return (
    <div
      style={{
        position: "absolute",
        top: CONCERN_BADGE_TOP,
        left: TEXT_COLUMN.left,
        width: TEXT_COLUMN.width,
        boxSizing: "border-box",
        padding: `22px ${BADGE_PADDING_X}px 24px`,
        borderRadius: 30,
        backgroundColor: "rgba(20, 22, 22, 0.84)",
        border: `2px solid ${COLORS.line}`,
        fontFamily: FONT_FAMILY,
        textAlign: "center",
        wordBreak: "keep-all",
        display: "flex",
        flexDirection: "column",
        gap: 8,
        opacity: shown,
        transform: `translateY(${(1 - shown) * -10}px)`,
      }}
    >
      <span style={{ fontSize: 28, fontWeight: 500, color: COLORS.muted }}>{badge.label}</span>
      <span
        style={{
          fontSize: concernBadgeSize(badge.text),
          fontWeight: 700,
          color: COLORS.text,
          lineHeight: 1.3,
        }}
      >
        {badge.text}
      </span>
    </div>
  );
}

export function ConcernScene({ video, scene, frame, sceneFrames, intro, fps }: SceneProps) {
  const t = frame + intro;
  const Art = ART[video.concernKind ?? "other"];
  const { character } = video;
  return (
    <SceneLayout
      season={video.season}
      mood={scene.mood}
      frame={t}
      art={
        <>
          <Backdrop season={video.season} frame={t} mood={scene.mood} particles={8} />
          <Art stemKo={character.stemKo} element={character.element} season={video.season} t={t} />
          <BottomFade />
        </>
      }
    >
      <SceneHeader title={scene.name} frame={t} />
      {video.concernBadge ? <ConcernBadgePanel badge={video.concernBadge} frame={t} /> : null}
      <Caption
        lines={scene.lines}
        frame={frame}
        sceneFrames={sceneFrames}
        fps={fps}
        element={video.meeting}
        keywords={[video.concernLabel?.replace(/ 고민$/u, "") ?? "", video.character.name]}
      />
    </SceneLayout>
  );
}
