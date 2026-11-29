// 장면 무대: 1080×1920 SVG 한 장 + 계절 하늘·언덕·떠다니는 것. 다크 바탕 위에서 계절마다 색조만 바꾼다.
import type { Mood } from "@paseo/content";
import { type ReactNode, useId } from "react";
import { random } from "remotion";
import { VIDEO_HEIGHT, VIDEO_WIDTH } from "../props.ts";
import { wave } from "./motion.ts";
import { COLORS, SEASON_PALETTES, type Season } from "./theme.ts";

const SEASON_KEYS: Record<Season, string> = { 봄: "spring", 여름: "summer", 가을: "autumn", 겨울: "winter" };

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

function hillPath(top: number, swell: number, offset: number): string {
  const w = VIDEO_WIDTH;
  return [
    `M -20 ${top + swell * 0.6}`,
    `C ${w * 0.18 + offset} ${top - swell}, ${w * 0.4 + offset} ${top - swell * 0.2}, ${w * 0.55} ${top}`,
    `C ${w * 0.72 - offset} ${top + swell * 0.25}, ${w * 0.86 - offset} ${top - swell * 0.9}, ${w + 20} ${top - swell * 0.3}`,
    `L ${w + 20} ${VIDEO_HEIGHT + 20} L -20 ${VIDEO_HEIGHT + 20} Z`,
  ].join(" ");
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
  const id = `sky-${SEASON_KEYS[season]}`;
  const glowId = `glow-${SEASON_KEYS[season]}`;
  const drift = wave(frame, 600) * 10;
  return (
    <g>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={palette.skyTop} />
          <stop offset="0.7" stopColor={palette.skyBottom} />
          <stop offset="1" stopColor={palette.skyBottom} />
        </linearGradient>
        <radialGradient id={glowId} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={palette.orb} stopOpacity={0.32} />
          <stop offset="1" stopColor={palette.orb} stopOpacity={0} />
        </radialGradient>
      </defs>
      <rect width={VIDEO_WIDTH} height={VIDEO_HEIGHT} fill={`url(#${id})`} />
      {Array.from({ length: 26 }, (_, i) => {
        const x = random(`star-x-${i}`) * VIDEO_WIDTH;
        const y = 210 + random(`star-y-${i}`) * 720;
        const twinkle = 0.25 + 0.35 * (0.5 + 0.5 * wave(frame, 70 + i * 4, i * 17));
        return (
          <circle
            key={`star${x}`}
            cx={x}
            cy={y}
            r={1.6 + random(`star-r-${i}`) * 1.6}
            fill={COLORS.text}
            opacity={twinkle}
          />
        );
      })}
      {orb ? (
        <g transform={`translate(${800 + drift} 520)`}>
          <circle r={230} fill={`url(#${glowId})`} />
          <circle r={74} fill={palette.orb} opacity={0.82} />
          <circle r={74} fill={palette.skyBottom} opacity={0.18} transform="translate(18 -10)" />
        </g>
      ) : null}
      {ground === "hills" ? (
        <g>
          <path d={hillPath(1010, 70, 40)} fill={palette.hills[0]} />
          <path d={hillPath(1110, 50, -60)} fill={palette.hills[1]} />
          <path
            d={`M -20 ${GROUND_Y + 10} C 260 ${GROUND_Y - 30}, 820 ${GROUND_Y - 30}, 1100 ${GROUND_Y + 14} L 1100 1940 L -20 1940 Z`}
            fill={palette.hills[2]}
          />
        </g>
      ) : null}
      <Particles season={season} frame={frame} count={particles} />
      {mood === "고비" ? (
        <rect width={VIDEO_WIDTH} height={VIDEO_HEIGHT} fill={COLORS.bg} opacity={0.22} />
      ) : null}
    </g>
  );
}

/** 가운데가 밝고 가장자리로 사라지는 둥근 빛(납작한 원판처럼 보이지 않게). */
export function Glow({
  cx,
  cy,
  r,
  color,
  opacity = 0.3,
}: {
  cx: number;
  cy: number;
  r: number;
  color: string;
  opacity?: number;
}) {
  const id = `glow${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <g>
      <defs>
        <radialGradient id={id} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={color} stopOpacity={opacity} />
          <stop offset="0.55" stopColor={color} stopOpacity={opacity * 0.45} />
          <stop offset="1" stopColor={color} stopOpacity={0} />
        </radialGradient>
      </defs>
      <circle cx={cx} cy={cy} r={r} fill={`url(#${id})`} />
    </g>
  );
}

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
