// 일간(천간 한글) → 캐릭터 그림. 이름은 배역 규칙과 같다(갑 큰 나무 … 계 이슬).
import type { Element } from "@paseo/saju-core";
import { type ComponentType, useId } from "react";
import { COLORS, mix } from "../theme.ts";
import { wave } from "../wave.ts";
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

export { EXPRESSIONS, type Expression } from "./face.tsx";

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
  /** 표정이 든 정도(0~1). strained에서는 몸도 그만큼 살짝 눌리고 앞으로 기운다. 기본 1 */
  intensity?: number;
  look?: number;
  flip?: boolean;
  opacity?: number;
}

/**
 * 힘들어하는 몸짓(strained): 땅에 닿은 점(단위 좌표 y=100)을 기준으로 살짝 눌리고(숨 고르듯 조금씩),
 * 가는 쪽(오른쪽, flip이면 왼쪽)으로 몸을 기울여 끄는 듯하다. 무섭지 않게 몇 도·몇 퍼센트만.
 */
export function strainTransform(frame: number, k: number): string {
  if (k <= 0) return "";
  const heave = Math.abs(wave(frame, 36));
  const squash = k * (0.045 + 0.025 * heave);
  const lean = k * (4 + 1.5 * heave);
  return `translate(0 100) rotate(${lean.toFixed(3)}) scale(${(1 + squash * 0.6).toFixed(4)} ${(1 - squash).toFixed(4)}) translate(0 -100)`;
}

export function Character({
  stemKo,
  element,
  frame,
  x,
  y,
  scale,
  expression = "smile",
  intensity = 1,
  look = 0,
  flip = false,
  opacity = 1,
}: CharacterProps) {
  const Figure = FIGURES[stemKo] ?? BY_ELEMENT[element];
  const seed = stemKo.codePointAt(0) ?? 0;
  const k = expression === "strained" ? Math.min(1, Math.max(0, intensity)) : 0;
  // 땅(y=100)을 축으로 아주 미세하게 숨 쉬는 2차 모션(strained intensity=0과 smile이 완전히 같도록 동일 적용)
  const breath = wave(frame, 84, seed) * 0.016;
  const breathTransform = `translate(0 100) scale(${(1 - breath * 0.5).toFixed(4)} ${(1 + breath).toFixed(4)}) translate(0 -100)`;
  return (
    <g
      transform={`translate(${x} ${y - 100 * scale}) scale(${flip ? -scale : scale} ${scale})`}
      opacity={opacity}
    >
      <g transform={breathTransform}>
        <g transform={strainTransform(frame, k) || undefined}>
          <Figure
            frame={frame}
            expression={expression}
            intensity={k}
            seed={seed}
            look={flip ? -look : look}
          />
        </g>
      </g>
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
  const fillDeep = mix(COLORS.line, COLORS.bg, 0.32);
  const rim = mix(COLORS.line, COLORS.text, 0.42);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const gradId = `shadeBody${uid}`;
  const shadowId = `shadeGround${uid}`;
  const breathe = wave(frame, 90, phase) * 1.5;
  return (
    <g transform={`translate(${x} ${y - 100 * scale}) scale(${scale})`}>
      <defs>
        <linearGradient id={gradId} x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0" stopColor={fill} />
          <stop offset="1" stopColor={fillDeep} />
        </linearGradient>
        <radialGradient id={shadowId} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={COLORS.bg} stopOpacity={0.55} />
          <stop offset="1" stopColor={COLORS.bg} stopOpacity={0} />
        </radialGradient>
      </defs>
      <ellipse cx={0} cy={101} rx={58} ry={13} fill={`url(#${shadowId})`} />
      <path
        d={`M -46 100 C -50 40 -40 ${-6 - breathe} 0 ${-8 - breathe} C 40 ${-6 - breathe} 50 40 46 100 Z`}
        fill={`url(#${gradId})`}
        stroke={rim}
        strokeWidth={2.5}
        strokeOpacity={0.75}
      />
      <circle
        cx={0}
        cy={-46 - breathe}
        r={32}
        fill={`url(#${gradId})`}
        stroke={rim}
        strokeWidth={2.5}
        strokeOpacity={0.75}
      />
    </g>
  );
}
