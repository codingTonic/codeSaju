// 장면 무대: 1080×1920 SVG 한 장 + 계절 하늘·언덕·떠다니는 것. 다크 바탕 위에서 계절마다 색조만 바꾼다.
import type { Mood } from "@paseo/content";
import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill, Img, random, staticFile, useRemotionEnvironment } from "remotion";
import { VIDEO_HEIGHT, VIDEO_WIDTH } from "../props.ts";
import { wave } from "./motion.ts";
import { COLORS, SEASON_PALETTES, type Season } from "./theme.ts";

const SEASON_KEYS: Record<Season, string> = { 봄: "spring", 여름: "summer", 가을: "autumn", 겨울: "winter" };

/** 계절별 따뜻한 그림동화·수채화 밤풍경 배경(packages/video/public/bg/) */
export const SEASON_BACKGROUNDS: Record<Season, string> = {
  봄: "bg/spring.jpg",
  여름: "bg/summer.jpg",
  가을: "bg/autumn.jpg",
  겨울: "bg/winter.jpg",
};

/**
 * 수채화 배경 일러스트 레이어(<Stage> 바로 아래에 깔린다).
 * Remotion <Img>로 렌더 시 이미지 디코딩 완료를 보장하고, 느린 켄 번즈 줌·패닝과 분위기별 명암 보정을 적용한다.
 */
export function WatercolorBackdrop({ season, frame, mood }: { season: Season; frame: number; mood: Mood }) {
  // 1.04 ~ 1.07(여름은 언덕 능선을 발밑 높이에 맞추기 위해 여유 확대) 느린 켄 번즈 줌 + 미세 패닝
  const baseZoom = season === "여름" ? 1.12 : 1.04;
  const baseOffsetY = season === "여름" ? -78 : 0;
  const zoom = baseZoom + 0.03 * Math.min(1, Math.max(0, frame) / 240);
  const driftX = wave(frame, 480) * 18;
  const driftY = baseOffsetY + wave(frame, 600, 90) * 10;
  // CSS filter 대신 가벼운 반투명 틴트 레이어로 분위기 명암을 조절해 60초 렌더 부하를 줄인다
  const tint = mood === "고비" ? "rgba(8, 11, 16, 0.30)" : mood === "평안" ? null : "rgba(8, 10, 12, 0.10)";
  const env = useRemotionEnvironment();
  const inRemotion =
    env.isRendering || env.isPlayer || env.isStudio || env.isReadOnlyStudio || env.isClientSideRendering;
  const src = staticFile(SEASON_BACKGROUNDS[season]);
  const imgStyle: CSSProperties = {
    width: VIDEO_WIDTH,
    height: VIDEO_HEIGHT,
    objectFit: "cover",
    transform: `translate(${driftX.toFixed(2)}px, ${driftY.toFixed(2)}px) scale(${zoom.toFixed(4)})`,
  };
  return (
    <AbsoluteFill style={{ overflow: "hidden", backgroundColor: COLORS.bg }} aria-hidden="true">
      {inRemotion ? <Img src={src} style={imgStyle} /> : <img src={src} alt="" style={imgStyle} />}
      {tint ? <AbsoluteFill style={{ backgroundColor: tint }} /> : null}
    </AbsoluteFill>
  );
}

/** 캐릭터가 서는 땅 높이(가까운 언덕 꼭대기 근처) */
export const GROUND_Y = 1190;

export function Stage({ children }: { children: ReactNode }) {
  return (
    <svg
      width={VIDEO_WIDTH}
      height={VIDEO_HEIGHT}
      viewBox={`0 0 ${VIDEO_WIDTH} ${VIDEO_HEIGHT}`}
      style={{ position: "absolute", inset: 0 }}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

function Particles({ season, frame, count }: { season: Season; frame: number; count: number }) {
  const palette = SEASON_PALETTES[season];
  return (
    <g>
      {Array.from({ length: count }, (_, i) => {
        const seed = `${season}-${i}`;
        const baseX = random(`${seed}x`) * VIDEO_WIDTH;
        const baseY = 260 + random(`${seed}y`) * 1300;
        const speed = 0.4 + random(`${seed}s`) * 0.8;
        const size = 0.7 + random(`${seed}r`) * 0.8;
        const color = i % 3 === 0 ? palette.particle2 : palette.particle;
        if (season === "여름") {
          // 반딧불: 제자리에서 둥실, 빛이 숨 쉰다.
          const x = baseX + wave(frame, 140 + i * 9, i * 30) * 24;
          const y = baseY + wave(frame, 110 + i * 7, i * 50) * 18;
          const glow = 0.35 + 0.65 * Math.max(0, wave(frame, 60 + i * 5, i * 13));
          return (
            <g key={seed} opacity={glow}>
              <circle cx={x} cy={y} r={14 * size} fill={color} opacity={0.18} />
              <circle cx={x} cy={y} r={4 * size} fill={color} />
            </g>
          );
        }
        const fall = (baseY + frame * speed * (season === "겨울" ? 2.2 : 1.6)) % 1500;
        const y = 220 + fall;
        const x = baseX + wave(frame, 120 + i * 11, i * 40) * 30;
        const spin = frame * (1 + speed) + i * 40;
        if (season === "겨울") {
          return <circle key={seed} cx={x} cy={y} r={5 * size} fill={color} opacity={0.55} />;
        }
        if (season === "가을") {
          return (
            <path
              key={seed}
              d="M 0 -12 C 9 -6 9 6 0 12 C -9 6 -9 -6 0 -12 Z"
              fill={color}
              opacity={0.6}
              transform={`translate(${x} ${y}) rotate(${spin}) scale(${size * 1.3})`}
            />
          );
        }
        return (
          <ellipse
            key={seed}
            cx={0}
            cy={0}
            rx={7 * size}
            ry={4.5 * size}
            fill={color}
            opacity={0.55}
            transform={`translate(${x} ${y}) rotate(${spin})`}
          />
        );
      })}
    </g>
  );
}

export interface BackdropProps {
  season: Season;
  frame: number;
  mood: Mood;
  /** hills: 세 겹 언덕, none: 하늘만(장면이 땅을 따로 그림) */
  ground?: "hills" | "none";
  particles?: number;
  /** 하늘의 둥근 빛을 보일지 */
  orb?: boolean;
}

export function Backdrop({
  season,
  frame,
  mood,
  ground = "hills",
  particles = 14,
  orb = true,
}: BackdropProps) {
  const palette = SEASON_PALETTES[season];
  const glowId = `glow-${SEASON_KEYS[season]}`;
  const rayId = `ray-${SEASON_KEYS[season]}`;
  const mistId = `mist-${SEASON_KEYS[season]}`;
  const vignetteId = `vignette-${SEASON_KEYS[season]}`;
  const drift = wave(frame, 600) * 10;
  const rayOpacity = mood === "평안" ? 0.16 : mood === "고비" ? 0.06 : 0.11;
  return (
    <g>
      <defs>
        <radialGradient id={glowId} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={palette.orb} stopOpacity={0.32} />
          <stop offset="1" stopColor={palette.orb} stopOpacity={0} />
        </radialGradient>
        <radialGradient id={rayId} cx="0.5" cy="0.32" r="0.58">
          <stop offset="0" stopColor={palette.orb} stopOpacity={1} />
          <stop offset="0.5" stopColor={palette.orb} stopOpacity={0.32} />
          <stop offset="1" stopColor={palette.orb} stopOpacity={0} />
        </radialGradient>
        <linearGradient id={mistId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={palette.orb} stopOpacity={0} />
          <stop offset="0.5" stopColor={palette.orb} stopOpacity={mood === "고비" ? 0.05 : 0.1} />
          <stop offset="1" stopColor={palette.hills[2]} stopOpacity={0} />
        </linearGradient>
        <radialGradient id={vignetteId} cx="0.5" cy="0.46" r="0.68">
          <stop offset="0.52" stopColor={COLORS.bg} stopOpacity={0} />
          <stop offset="1" stopColor={COLORS.bg} stopOpacity={mood === "고비" ? 0.54 : 0.34} />
        </radialGradient>
      </defs>
      {/* 사선 달빛 번짐: SVG blur 필터 대신 기울인 방사 그라디언트로 경계선 없이 가볍게 표현한다 */}
      <g opacity={rayOpacity}>
        <ellipse
          cx={700 + drift}
          cy={420}
          rx={240}
          ry={860}
          fill={`url(#${rayId})`}
          transform={`rotate(24 ${700 + drift} 420)`}
        />
        <ellipse
          cx={920 + drift * 0.7}
          cy={360}
          rx={150}
          ry={720}
          fill={`url(#${rayId})`}
          opacity={0.65}
          transform={`rotate(20 ${920 + drift * 0.7} 360)`}
        />
      </g>
      {/* 반짝이는 작은 별(수채화 정적 밤하늘 위에 살아 움직이는 빛을 보탠다) */}
      {Array.from({ length: 18 }, (_, i) => {
        const x = random(`star-x-${i}`) * VIDEO_WIDTH;
        const y = 210 + random(`star-y-${i}`) * 580;
        const twinkle = 0.2 + 0.45 * (0.5 + 0.5 * wave(frame, 70 + i * 4, i * 17));
        return (
          <circle
            key={`star${x}`}
            cx={x}
            cy={y}
            r={1.5 + random(`star-r-${i}`) * 1.4}
            fill={COLORS.text}
            opacity={twinkle}
          />
        );
      })}
      {orb ? (
        <g transform={`translate(${810 + drift} 500)`}>
          <circle r={240} fill={`url(#${glowId})`} />
          <circle r={74} fill={palette.orb} opacity={0.78} />
          <circle r={74} fill={palette.skyBottom} opacity={0.22} transform="translate(18 -10)" />
        </g>
      ) : null}
      {ground === "hills" ? (
        <rect x={0} y={1020} width={VIDEO_WIDTH} height={240} fill={`url(#${mistId})`} />
      ) : null}
      <Particles season={season} frame={frame} count={particles} />
      {mood === "고비" ? (
        <rect width={VIDEO_WIDTH} height={VIDEO_HEIGHT} fill={COLORS.bg} opacity={0.18} />
      ) : null}
      <rect width={VIDEO_WIDTH} height={VIDEO_HEIGHT} fill={`url(#${vignetteId})`} />
    </g>
  );
}

export { Glow } from "./glow.tsx";

/** 바닥 쪽을 어둡게 눌러 자막판·화면 아래가 차분해 보이게 한다. */
export function BottomFade() {
  return (
    <g>
      <defs>
        <linearGradient id="bottom-fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={COLORS.bg} stopOpacity={0} />
          <stop offset="1" stopColor={COLORS.bg} stopOpacity={0.75} />
        </linearGradient>
      </defs>
      <rect y={1400} width={VIDEO_WIDTH} height={520} fill="url(#bottom-fade)" />
    </g>
  );
}
