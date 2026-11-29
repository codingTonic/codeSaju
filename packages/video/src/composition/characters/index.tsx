// 일간(천간 한글) → 캐릭터 그림. 이름은 배역 규칙과 같다(갑 큰 나무 … 계 이슬).
import type { Element } from "@paseo/saju-core";
import type { ComponentType } from "react";
import { wave } from "../motion.ts";
import { COLORS, mix } from "../theme.ts";
import {
  BigTree,
  Dew,
  Field,
  type FigureProps,
  Gem,
  Ingot,
  Lantern,
  Mountain,
  River,
  Sun,
  Wildflower,
} from "./cast.tsx";
import type { Expression } from "./face.tsx";

export type { Expression } from "./face.tsx";

export { CHARACTERS } from "./roster.ts";

const FIGURES: Record<string, ComponentType<FigureProps>> = {
  갑: BigTree,
  을: Wildflower,
  병: Sun,
  정: Lantern,
  무: Mountain,
  기: Field,
  경: Ingot,
  신: Gem,
  임: River,
  계: Dew,
};

/** 모르는 천간이 오면 같은 오행의 첫 캐릭터로 그린다. */
const BY_ELEMENT: Record<Element, ComponentType<FigureProps>> = {
  목: BigTree,
  화: Sun,
  토: Mountain,
  금: Ingot,
  수: River,
};

/** 캐릭터 머리 꼭대기(단위 좌표, 땅 y=100 기준). 짐·말풍선 같은 것을 얹을 때 쓴다. */
export const CHARACTER_TOP: Record<string, number> = {
  갑: -112,
  을: -112,
  병: -112,
  정: -112,
  무: -92,
  기: -52,
  경: -54,
  신: -66,
  임: -100,
  계: -88,
};

export interface CharacterProps {
  stemKo: string;
  element: Element;
  frame: number;
  /** 땅에 닿는 점의 화면 좌표 */
  x: number;
  y: number;
  scale: number;
  expression?: Expression;
  look?: number;
  flip?: boolean;
  opacity?: number;
}

export function Character({
  stemKo,
  element,
  frame,
  x,
  y,
  scale,
  expression = "smile",
  look = 0,
  flip = false,
  opacity = 1,
}: CharacterProps) {
  const Figure = FIGURES[stemKo] ?? BY_ELEMENT[element];
  const seed = stemKo.codePointAt(0) ?? 0;
  return (
    <g
      transform={`translate(${x} ${y - 100 * scale}) scale(${flip ? -scale : scale} ${scale})`}
      opacity={opacity}
    >
      <Figure frame={frame} expression={expression} seed={seed} look={flip ? -look : look} />
    </g>
  );
}

/** 마주 선 사람·길동무: 얼굴 없는 부드러운 그림자(고민 장면). */
export function Shade({
  frame,
  x,
  y,
  scale,
  phase = 0,
}: {
  frame: number;
  x: number;
  y: number;
  scale: number;
  phase?: number;
}) {
  const fill = mix(COLORS.line, COLORS.text, 0.16);
  const rim = mix(COLORS.line, COLORS.text, 0.4);
  const breathe = wave(frame, 90, phase) * 1.5;
  return (
    <g transform={`translate(${x} ${y - 100 * scale}) scale(${scale})`}>
      <ellipse cx={0} cy={100} rx={50} ry={9} fill={COLORS.bg} opacity={0.45} />
      <path
        d={`M -46 100 C -50 40 -40 ${-6 - breathe} 0 ${-8 - breathe} C 40 ${-6 - breathe} 50 40 46 100 Z`}
        fill={fill}
        stroke={rim}
        strokeWidth={3}
      />
      <circle cx={0} cy={-46 - breathe} r={32} fill={fill} stroke={rim} strokeWidth={3} />
    </g>
  );
}
