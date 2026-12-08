// 다섯 기운의 작은 정령: 곁의 기운·짐·나를 돕는 기운에 쓴다. 단위 좌표 반지름 약 45, 가운데 (0, 0).
import type { Element } from "@paseo/saju-core";
import { useId } from "react";
import { eyeOpen, wave } from "./motion.ts";
import { Glow } from "./stage.tsx";
import { COLORS, mix, tones } from "./theme.ts";

function SpriteEyes({ frame, seed, y = 8 }: { frame: number; seed: number; y?: number }) {
  const open = eyeOpen(frame, seed);
  return (
    <g fill={COLORS.ink}>
      <ellipse cx={-9} cy={y} rx={3.6} ry={Math.max(0.6, 4.6 * open)} />
      <ellipse cx={9} cy={y} rx={3.6} ry={Math.max(0.6, 4.6 * open)} />
    </g>
  );
}

function Body({ element, frame, gradId }: { element: Element; frame: number; gradId: string }) {
  const t = tones(element);
  const fill = `url(#${gradId})`;
  switch (element) {
    case "목":
      return (
        <g transform={`rotate(${wave(frame, 80) * 8} 0 44)`}>
          <path d="M 0 44 L 0 52" stroke={t.shade} strokeWidth={5} strokeLinecap="round" />
          <path d="M 0 44 C -40 14 -34 -30 0 -46 C 34 -30 40 14 0 44 Z" fill={fill} />
          <path d="M 0 38 L 0 -30" stroke={t.shade} strokeWidth={3} strokeLinecap="round" opacity={0.65} />
          <path
            d="M -14 -26 C -24 -10 -26 4 -22 14"
            stroke={t.pale}
            strokeWidth={4}
            fill="none"
            opacity={0.55}
          />
        </g>
      );
    case "화": {
      const flicker = 1 + wave(frame, 18) * 0.05;
      return (
        <g transform={`translate(0 46) scale(${2 - flicker} ${flicker}) translate(0 -46)`}>
          <path
            d="M 0 -48 C 22 -20 40 -2 36 18 C 32 38 16 46 0 46 C -16 46 -32 38 -36 18 C -40 -2 -12 -12 0 -48 Z"
            fill={fill}
          />
          <path
            d="M 0 -6 C 10 8 20 16 18 28 C 16 40 8 44 0 44 C -8 44 -16 40 -18 28 C -20 16 -10 10 0 -6 Z"
            fill={t.pale}
          />
        </g>
      );
    }
    case "토":
      return (
        <g>
          <path d="M -42 32 C -48 0 -28 -32 0 -32 C 28 -32 48 0 42 32 C 34 46 -34 46 -42 32 Z" fill={fill} />
          <path
            d="M -36 -4 C -18 -14 18 -14 36 -4"
            stroke={t.pale}
            strokeWidth={4}
            fill="none"
            opacity={0.6}
          />
          <circle cx={-22} cy={28} r={3} fill={t.shade} />
          <circle cx={24} cy={30} r={3} fill={t.shade} />
          <circle cx={4} cy={34} r={2.5} fill={t.shade} />
        </g>
      );
    case "금":
      return (
        <g>
          <circle r={38} fill={fill} />
          <circle r={27} fill="none" stroke={t.pale} strokeWidth={4} opacity={0.85} />
          <path
            d="M -24 -18 A 30 30 0 0 1 4 -32"
            stroke={COLORS.text}
            strokeWidth={5}
            strokeLinecap="round"
            fill="none"
            opacity={0.7}
          />
        </g>
      );
    case "수":
      return (
        <g>
          <path
            d="M 0 -48 C 12 -30 40 -4 40 18 C 40 38 22 48 0 48 C -22 48 -40 38 -40 18 C -40 -4 -12 -30 0 -48 Z"
            fill={fill}
          />
          <ellipse
            cx={-18}
            cy={10}
            rx={5}
            ry={10}
            fill={COLORS.text}
            opacity={0.55}
            transform="rotate(24 -18 10)"
          />
        </g>
      );
  }
}

const EYE_Y: Record<Element, number> = { 목: 4, 화: 22, 토: 10, 금: 4, 수: 22 };

export interface SpriteProps {
  element: Element;
  frame: number;
  x: number;
  y: number;
  scale?: number;
  glow?: number;
  opacity?: number;
  seed?: number;
}

export function ElementSprite({
  element,
  frame,
  x,
  y,
  scale = 1,
  glow = 0.16,
  opacity = 1,
  seed = 1,
}: SpriteProps) {
  const t = tones(element);
  const gradId = `sprite${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} opacity={opacity}>
      <defs>
        <radialGradient id={gradId} cx="0.34" cy="0.3" r="0.76">
          <stop offset="0" stopColor={mix(t.light, t.pale, 0.35)} />
          <stop offset="0.58" stopColor={t.base} />
          <stop offset="1" stopColor={t.shade} />
        </radialGradient>
      </defs>
      {glow > 0 ? <Glow cx={0} cy={0} r={78} color={t.base} opacity={glow * 2.4} /> : null}
      <Body element={element} frame={frame + seed * 7} gradId={gradId} />
      <SpriteEyes frame={frame} seed={seed + element.charCodeAt(0)} y={EYE_Y[element]} />
    </g>
  );
}
