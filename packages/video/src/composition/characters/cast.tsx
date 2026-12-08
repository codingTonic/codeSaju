// 일간 10개 캐릭터(새로 그린 그림). 모두 같은 좌표계: 가로 −100~100, 땅은 y=100, 얼굴은 같은 Face.
// 둥근 단순 도형 + 오행 색 단계(tones)로 그리고, 숨쉬기·흔들림처럼 작은 움직임만 준다.
import { useId } from "react";
import { Glow } from "../glow.tsx";
import { COLORS, ELEMENT_COLORS, mix, tones } from "../theme.ts";
import { wave } from "../wave.ts";
import { type Expression, Face } from "./face.tsx";

export interface FigureProps {
  frame: number;
  expression: Expression;
  /** 표정이 든 정도(0~1, Face) */
  intensity: number;
  seed: number;
  look: number;
}

/** SVG url(#id)에 쓸 수 있는 고유 id */
function useSvgId(prefix: string): string {
  return `${prefix}${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
}

function GroundShadow({ rx = 72, opacity = 0.56 }: { rx?: number; opacity?: number }) {
  const id = useSvgId("gshadow");
  return (
    <g>
      <defs>
        <radialGradient id={id} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={COLORS.bg} stopOpacity={opacity} />
          <stop offset="0.62" stopColor={COLORS.bg} stopOpacity={opacity * 0.45} />
          <stop offset="1" stopColor={COLORS.bg} stopOpacity={0} />
        </radialGradient>
      </defs>
      <ellipse cx={0} cy={101} rx={rx * 1.18} ry={14} fill={`url(#${id})`} />
    </g>
  );
}

/** 갑 · 큰 나무: 굵은 줄기 위 둥근 잎 덩어리, 바람에 천천히 흔들린다. */
export function BigTree({ frame, expression, intensity, seed, look }: FigureProps) {
  const t = tones("목");
  const trunk = mix(ELEMENT_COLORS.토, COLORS.bg, 0.48);
  const trunkLit = mix(ELEMENT_COLORS.토, COLORS.bg, 0.34);
  const leafId = useSvgId("treeLeaf");
  const trunkId = useSvgId("treeTrunk");
  const sway = wave(frame, 150) * 2.2;
  const blobs: [number, number, number][] = [
    [0, -34, 62],
    [-52, -6, 44],
    [52, -6, 44],
    [-28, -70, 42],
    [30, -68, 44],
  ];
  return (
    <g>
      <GroundShadow rx={64} />
      <defs>
        <radialGradient id={leafId} cx="0.34" cy="0.28" r="0.78">
          <stop offset="0" stopColor={mix(t.light, t.base, 0.4)} />
          <stop offset="0.58" stopColor={t.base} />
          <stop offset="1" stopColor={t.shade} />
        </radialGradient>
        <linearGradient id={trunkId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={trunkLit} />
          <stop offset="1" stopColor={trunk} />
        </linearGradient>
      </defs>
      <path d="M -15 100 L -12 18 Q 0 8 12 18 L 15 100 Z" fill={`url(#${trunkId})`} />
      <path d="M -4 60 Q -22 44 -30 30" stroke={trunk} strokeWidth={7} strokeLinecap="round" fill="none" />
      <g transform={`rotate(${sway} 0 30)`}>
        {blobs.map(([x, y, r]) => (
          <circle key={`s${x}${y}`} cx={x} cy={y + 7} r={r} fill={t.shade} />
        ))}
        {blobs.map(([x, y, r]) => (
          <circle key={`b${x}${y}`} cx={x} cy={y} r={r} fill={`url(#${leafId})`} />
        ))}
        <circle cx={-30} cy={-78} r={16} fill={t.pale} opacity={0.34} />
        <circle cx={-52} cy={-20} r={11} fill={t.light} opacity={0.42} />
        <circle cx={22} cy={-82} r={10} fill={t.light} opacity={0.38} />
        <Face
          y={-22}
          scale={1.1}
          frame={frame}
          seed={seed}
          expression={expression}
          intensity={intensity}
          look={look}
        />
      </g>
    </g>
  );
}

/** 을 · 풀꽃: 가는 줄기와 두 잎, 연한 꽃잎 가운데 얼굴. */
export function Wildflower({ frame, expression, intensity, seed, look }: FigureProps) {
  const t = tones("목");
  const sway = wave(frame, 110) * 3.5;
  const petal = mix(ELEMENT_COLORS.목, COLORS.text, 0.7);
  const disc = mix(ELEMENT_COLORS.토, COLORS.text, 0.35);
  const petalId = useSvgId("wfPetal");
  const discId = useSvgId("wfDisc");
  return (
    <g>
      <GroundShadow rx={46} />
      <defs>
        <radialGradient id={petalId} cx="0.4" cy="0.35" r="0.72">
          <stop offset="0" stopColor={mix(petal, COLORS.text, 0.45)} />
          <stop offset="0.72" stopColor={petal} />
          <stop offset="1" stopColor={mix(petal, t.base, 0.24)} />
        </radialGradient>
        <radialGradient id={discId} cx="0.38" cy="0.35" r="0.72">
          <stop offset="0" stopColor={mix(disc, COLORS.text, 0.32)} />
          <stop offset="0.65" stopColor={disc} />
          <stop offset="1" stopColor={mix(disc, ELEMENT_COLORS.토, 0.35)} />
        </radialGradient>
      </defs>
      <g transform={`rotate(${sway} 0 100)`}>
        <path
          d="M 0 100 C -8 64 8 30 0 -4"
          stroke={t.shade}
          strokeWidth={9}
          strokeLinecap="round"
          fill="none"
        />
        <path d="M -2 62 C -30 62 -54 44 -60 26 C -36 24 -12 36 -2 62 Z" fill={t.base} />
        <path d="M 2 40 C 28 40 50 22 56 6 C 32 4 10 16 2 40 Z" fill={t.light} />
        <g transform={`rotate(${wave(frame, 200) * 6} 0 -42)`}>
          {[0, 60, 120, 180, 240, 300].map((angle) => (
            <ellipse
              key={angle}
              cx={0}
              cy={-78}
              rx={23}
              ry={34}
              fill={`url(#${petalId})`}
              transform={`rotate(${angle} 0 -42)`}
            />
          ))}
        </g>
        <circle cx={0} cy={-42} r={33} fill={`url(#${discId})`} />
        <Face
          y={-44}
          scale={0.82}
          frame={frame}
          seed={seed}
          expression={expression}
          intensity={intensity}
          look={look}
        />
      </g>
    </g>
  );
}

const RAY_ANGLES = Array.from({ length: 12 }, (_, i) => i * 30);

/** 병 · 해: 천천히 도는 둥근 햇살과 따뜻한 몸. */
export function Sun({ frame, expression, intensity, seed, look }: FigureProps) {
  const t = tones("화");
  const id = useSvgId("sun");
  const lift = wave(frame, 90) * 5;
  return (
    <g>
      <GroundShadow rx={50} opacity={0.3} />
      <defs>
        <radialGradient id={id} cx="0.42" cy="0.38" r="0.7">
          <stop offset="0" stopColor={t.pale} />
          <stop offset="0.6" stopColor={t.light} />
          <stop offset="1" stopColor={t.base} />
        </radialGradient>
      </defs>
      <g transform={`translate(0 ${-8 + lift})`}>
        <Glow cx={0} cy={0} r={130} color={t.base} opacity={0.35 + 0.08 * wave(frame, 60)} />
        <g transform={`rotate(${frame * 0.35})`}>
          {RAY_ANGLES.map((angle) => (
            <rect
              key={angle}
              x={-8}
              y={-96}
              width={16}
              height={28}
              rx={8}
              fill={angle % 60 === 0 ? t.light : t.base}
              transform={`rotate(${angle})`}
            />
          ))}
        </g>
        <circle r={62} fill={`url(#${id})`} stroke={t.pale} strokeWidth={2.5} strokeOpacity={0.42} />
        <Face
          y={4}
          scale={1.1}
          frame={frame}
          seed={seed}
          expression={expression}
          intensity={intensity}
          blush="#C9573E"
          look={look}
        />
      </g>
    </g>
  );
}

/** 정 · 등불: 종이 등의 둥근 몸, 안에서 빛이 숨 쉬듯 밝아졌다 흐려진다. */
export function Lantern({ frame, expression, intensity, seed, look }: FigureProps) {
  const t = tones("화");
  const id = useSvgId("lantern");
  const breathe = 0.5 + 0.5 * wave(frame, 70);
  return (
    <g>
      <GroundShadow rx={52} />
      <defs>
        <radialGradient id={id} cx="0.5" cy="0.45" r="0.62">
          <stop offset="0" stopColor={mix(t.pale, COLORS.text, 0.3 * breathe)} />
          <stop offset="0.55" stopColor={t.light} />
          <stop offset="1" stopColor={t.base} />
        </radialGradient>
      </defs>
      <Glow cx={0} cy={-4} r={162} color={t.light} opacity={0.32 + 0.14 * breathe} />
      <path d="M -24 -80 Q 0 -114 24 -80" stroke={t.deep} strokeWidth={6} strokeLinecap="round" fill="none" />
      <rect x={-36} y={-84} width={72} height={16} rx={7} fill={t.deep} />
      <rect
        x={-60}
        y={-70}
        width={120}
        height={138}
        rx={48}
        fill={`url(#${id})`}
        stroke={t.pale}
        strokeWidth={2}
        strokeOpacity={0.38}
      />
      {[-38, -18, 18, 38].map((x) => (
        <path
          key={x}
          d={`M ${x} -66 Q ${x * 1.25} 0 ${x} 64`}
          stroke={t.shade}
          strokeWidth={3}
          fill="none"
          opacity={0.35}
        />
      ))}
      <rect x={-32} y={66} width={64} height={14} rx={6} fill={t.deep} />
      <rect x={-18} y={80} width={36} height={20} rx={5} fill={t.deep} />
      <Face
        y={2}
        scale={1.05}
        frame={frame}
        seed={seed}
        expression={expression}
        intensity={intensity}
        blush="#C9573E"
        look={look}
      />
    </g>
  );
}

/** 무 · 산: 둥근 봉우리와 밝은 머리, 작은 구름이 곁을 지난다. */
export function Mountain({ frame, expression, intensity, seed, look }: FigureProps) {
  const t = tones("토");
  const peakId = useSvgId("mtnPeak");
  const snowId = useSvgId("mtnSnow");
  const cloudX = wave(frame, 240) * 34;
  return (
    <g>
      <GroundShadow rx={96} />
      <defs>
        <linearGradient id={peakId} x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0" stopColor={mix(t.light, t.base, 0.45)} />
          <stop offset="0.55" stopColor={t.base} />
          <stop offset="1" stopColor={t.shade} />
        </linearGradient>
        <linearGradient id={snowId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={COLORS.text} />
          <stop offset="1" stopColor={t.pale} />
        </linearGradient>
      </defs>
      <path d="M -104 100 L -60 14 Q -50 0 -40 14 L 4 100 Z" fill={t.shade} />
      <path d="M -96 100 L -14 -70 Q 0 -92 14 -70 L 96 100 Z" fill={`url(#${peakId})`} />
      <path
        d="M -31 -34 L -14 -70 Q 0 -92 14 -70 L 31 -34 Q 21 -25 11 -34 Q 0 -23 -10 -34 Q -21 -25 -31 -34 Z"
        fill={`url(#${snowId})`}
      />
      <path d="M 40 100 L 18 54 Q 30 70 56 100 Z" fill={t.shade} opacity={0.45} />
      <g transform={`translate(${44 + cloudX} -48)`} opacity={0.62}>
        <circle cx={-14} cy={4} r={11} fill={COLORS.text} />
        <circle cx={2} cy={-2} r={15} fill={COLORS.text} />
        <circle cx={18} cy={5} r={10} fill={COLORS.text} />
      </g>
      <Face
        y={34}
        scale={1.05}
        frame={frame}
        seed={seed}
        expression={expression}
        intensity={intensity}
        look={look}
      />
    </g>
  );
}

/** 기 · 밭: 낮고 넓은 둔덕에 고랑, 위에 새싹 셋이 살랑인다. */
export function Field({ frame, expression, intensity, seed, look }: FigureProps) {
  const t = tones("토");
  const sprout = tones("목");
  const moundId = useSvgId("fieldMound");
  return (
    <g>
      <GroundShadow rx={100} />
      <defs>
        <radialGradient id={moundId} cx="0.38" cy="0.22" r="0.82">
          <stop offset="0" stopColor={mix(t.light, t.base, 0.45)} />
          <stop offset="0.58" stopColor={t.base} />
          <stop offset="1" stopColor={t.shade} />
        </radialGradient>
      </defs>
      <path d="M -102 100 C -102 18 -52 -14 0 -14 C 52 -14 102 18 102 100 Z" fill={`url(#${moundId})`} />
      <path d="M -96 100 C -96 40 -60 14 -20 6" stroke={t.pale} strokeWidth={5} fill="none" opacity={0.42} />
      {[64, 84].map((y) => (
        <path
          key={y}
          d={`M -88 ${y + 6} Q 0 ${y - 16} 88 ${y + 6}`}
          stroke={t.shade}
          strokeWidth={5}
          strokeLinecap="round"
          fill="none"
          opacity={0.55}
        />
      ))}
      {[-44, 0, 44].map((x, i) => (
        <g key={x} transform={`translate(${x} ${x === 0 ? -12 : -4}) rotate(${wave(frame, 70, i * 20) * 7})`}>
          <path d="M 0 0 L 0 -24" stroke={sprout.shade} strokeWidth={4} strokeLinecap="round" />
          <path d="M 0 -20 C -16 -22 -22 -34 -20 -40 C -8 -38 -2 -30 0 -20 Z" fill={sprout.base} />
          <path d="M 0 -16 C 14 -18 20 -28 18 -34 C 8 -32 2 -26 0 -16 Z" fill={sprout.light} />
        </g>
      ))}
      <Face
        y={30}
        scale={1.05}
        frame={frame}
        seed={seed}
        expression={expression}
        intensity={intensity}
        look={look}
      />
    </g>
  );
}

/** 경 · 쇳덩이: 묵직한 덩이와 윗면, 가끔 빛줄기가 표면을 스친다. */
export function Ingot({ frame, expression, intensity, seed, look }: FigureProps) {
  const t = tones("금");
  const grad = useSvgId("ingot");
  const clip = useSvgId("ingotClip");
  const shine = -170 + ((frame * 7) % 520);
  const body = "M -86 100 L -66 -8 L 66 -8 L 86 100 Z";
  return (
    <g>
      <GroundShadow rx={92} />
      <defs>
        <linearGradient id={grad} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={t.light} />
          <stop offset="1" stopColor={t.shade} />
        </linearGradient>
        <clipPath id={clip}>
          <path d={body} />
          <path d="M -66 -8 L -50 -46 L 50 -46 L 66 -8 Z" />
        </clipPath>
      </defs>
      <path d={body} fill={`url(#${grad})`} stroke={t.base} strokeWidth={12} strokeLinejoin="round" />
      <path
        d="M -66 -8 L -50 -46 L 50 -46 L 66 -8 Z"
        fill={t.pale}
        stroke={t.pale}
        strokeWidth={12}
        strokeLinejoin="round"
      />
      <path d="M -60 4 L 60 4" stroke={t.pale} strokeWidth={3} opacity={0.6} />
      <g clipPath={`url(#${clip})`}>
        <rect
          x={shine}
          y={-70}
          width={26}
          height={200}
          fill={COLORS.text}
          opacity={0.35}
          transform="skewX(-20)"
        />
      </g>
      <Face
        y={44}
        scale={1.05}
        frame={frame}
        seed={seed}
        expression={expression}
        intensity={intensity}
        look={look}
      />
    </g>
  );
}

/** 신 · 보석: 면이 나뉜 작은 보석, 둥실 떠서 반짝인다. */
export function Gem({ frame, expression, intensity, seed, look }: FigureProps) {
  const t = tones("금");
  const lift = wave(frame, 80) * 6;
  const twinkle = Math.max(0, wave(frame, 54));
  const cool = mix(ELEMENT_COLORS.금, ELEMENT_COLORS.수, 0.25);
  return (
    <g>
      <GroundShadow rx={58 - lift} opacity={0.35} />
      <g transform={`translate(0 ${-10 + lift})`}>
        <Glow cx={0} cy={10} r={120} color={t.pale} opacity={0.2} />
        <polygon points="-56,-50 56,-50 36,-8 -36,-8" fill={t.pale} />
        <polygon points="-56,-50 -36,-8 -92,-8" fill={t.light} />
        <polygon points="56,-50 92,-8 36,-8" fill={cool} />
        <polygon points="-92,-8 -36,-8 0,92" fill={t.base} />
        <polygon points="-36,-8 36,-8 0,92" fill={t.light} />
        <polygon points="36,-8 92,-8 0,92" fill={t.shade} />
        <g transform={`translate(70 -66) scale(${0.4 + twinkle * 0.8})`} opacity={0.4 + twinkle * 0.6}>
          <path d="M 0 -18 Q 3 -3 18 0 Q 3 3 0 18 Q -3 3 -18 0 Q -3 -3 0 -18 Z" fill={COLORS.text} />
        </g>
        <Face
          y={14}
          scale={0.92}
          frame={frame}
          seed={seed}
          expression={expression}
          intensity={intensity}
          look={look}
        />
      </g>
    </g>
  );
}

function wavePath(y: number, phase: number, amplitude = 5): string {
  const points: string[] = [];
  for (let x = -110; x <= 110; x += 10) {
    points.push(`${x === -110 ? "M" : "L"} ${x} ${(y + Math.sin(x / 16 + phase) * amplitude).toFixed(1)}`);
  }
  return points.join(" ");
}

/** 임 · 큰 강: 넓은 물결 몸에 말려 오르는 물마루, 몸 위로 물결이 흐른다. */
export function River({ frame, expression, intensity, seed, look }: FigureProps) {
  const t = tones("수");
  const clip = useSvgId("river");
  const fillId = useSvgId("riverFill");
  const body = "M -100 100 L -100 12 C -100 -44 -56 -70 0 -70 C 56 -70 100 -44 100 12 L 100 100 Z";
  const phase = frame / 9;
  return (
    <g>
      <GroundShadow rx={100} />
      <defs>
        <clipPath id={clip}>
          <path d={body} />
        </clipPath>
        <linearGradient id={fillId} x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0" stopColor={mix(t.light, t.base, 0.45)} />
          <stop offset="0.55" stopColor={t.base} />
          <stop offset="1" stopColor={t.shade} />
        </linearGradient>
      </defs>
      <path d={body} fill={`url(#${fillId})`} />
      <g clipPath={`url(#${clip})`}>
        <path d={`${wavePath(50, phase)} L 110 120 L -110 120 Z`} fill={t.shade} opacity={0.5} />
        {[62, 80].map((y, i) => (
          <path
            key={y}
            d={wavePath(y, phase + i * 1.7, 4)}
            stroke={t.light}
            strokeWidth={4}
            fill="none"
            opacity={0.5}
          />
        ))}
      </g>
      <path
        d="M -66 -52 C -50 -96 4 -104 20 -72 C 6 -84 -16 -80 -22 -62 C -34 -66 -50 -62 -66 -52 Z"
        fill={t.pale}
        transform={`rotate(${wave(frame, 120) * 3} -20 -60)`}
      />
      <circle cx={34} cy={-84} r={6} fill={t.pale} opacity={0.8} />
      <circle cx={48} cy={-72} r={4} fill={t.pale} opacity={0.6} />
      <Face
        y={-4}
        scale={1.1}
        frame={frame}
        seed={seed}
        expression={expression}
        intensity={intensity}
        look={look}
      />
    </g>
  );
}

/** 계 · 이슬: 잎 위에 앉은 물방울, 말랑하게 출렁인다. */
export function Dew({ frame, expression, intensity, seed, look }: FigureProps) {
  const t = tones("수");
  const leaf = tones("목");
  const id = useSvgId("dew");
  const leafId = useSvgId("dewLeaf");
  const squash = wave(frame, 64) * 0.03;
  return (
    <g>
      <GroundShadow rx={84} opacity={0.42} />
      <defs>
        <linearGradient id={leafId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={leaf.base} />
          <stop offset="0.5" stopColor={leaf.shade} />
          <stop offset="1" stopColor={leaf.deep} />
        </linearGradient>
        <radialGradient id={id} cx="0.38" cy="0.4" r="0.75">
          <stop offset="0" stopColor={t.pale} />
          <stop offset="0.55" stopColor={t.light} />
          <stop offset="1" stopColor={t.base} />
        </radialGradient>
      </defs>
      <path d="M -96 100 C -50 78 50 78 96 100 C 50 112 -50 112 -96 100 Z" fill={`url(#${leafId})`} />
      <path d="M -80 100 L 80 100" stroke={leaf.light} strokeWidth={2.5} opacity={0.55} />
      <Glow cx={0} cy={22} r={96} color={t.light} opacity={0.2} />
      <g transform={`translate(0 96) scale(${1 + squash} ${1 - squash}) translate(0 -96)`}>
        <path
          d="M 0 -88 C 18 -60 66 -12 66 30 C 66 68 36 94 0 94 C -36 94 -66 68 -66 30 C -66 -12 -18 -60 0 -88 Z"
          fill={`url(#${id})`}
        />
        <ellipse
          cx={-34}
          cy={4}
          rx={9}
          ry={18}
          fill={COLORS.text}
          opacity={0.55}
          transform="rotate(24 -34 4)"
        />
        <circle cx={-24} cy={-22} r={4} fill={COLORS.text} opacity={0.6} />
        <Face
          y={40}
          scale={0.98}
          frame={frame}
          seed={seed}
          expression={expression}
          intensity={intensity}
          look={look}
        />
      </g>
    </g>
  );
}
