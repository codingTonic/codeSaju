// 영상 B 장면 그림(P23). 영상 A와 같은 무대(계절 하늘·언덕)·캐릭터·오행 기운·짐 보따리를 쓰고, 상징 소품만 더 그린다.
// 그림은 책 문장의 뜻을 보여 주는 상징 장면이다(갈림길 = 고를 일, 문 = 다가오는 때 …) — 실제 사건을 그리지 않는다.
import type { Element } from "@paseo/saju-core";
import { interpolate } from "remotion";
import type { StoryAction, StoryScene, StoryVideoProps, StoryVisual } from "../../story-props.ts";
import { Character, Shade } from "../characters/index.tsx";
import { ease, wave } from "../motion.ts";
import { Sack } from "../scenes/opening.tsx";
import { ElementSprite } from "../sprites.tsx";
import { Backdrop, BottomFade, Glow, GROUND_Y } from "../stage.tsx";
import { COLORS, mix, SEASON_PALETTES, tones } from "../theme.ts";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const SCALE = 2;

/** 캐릭터 자리·몸짓(행동마다). t = 화면에 보인 지 몇 프레임, total = 장면 전체 프레임 */
function pose(action: StoryAction, visual: StoryVisual, t: number, total: number) {
  const p = Math.min(1, Math.max(0, t / Math.max(1, total)));
  // 소품이 오른쪽에 있는 장면은 캐릭터를 왼쪽에 둔다
  const left = ["door", "book", "together", "coins", "calendar", "seed", "rest"].includes(visual);
  const home = left ? 380 : 540;
  switch (action) {
    case "walk":
      return {
        x: interpolate(p, [0, 1], [home - 150, home + 60]),
        lift: Math.abs(wave(t, 28)) * 12,
        look: 0.3,
      };
    case "carry":
      return {
        x: interpolate(p, [0, 1], [home - 110, home + 30]),
        lift: Math.abs(wave(t, 40)) * 6,
        look: 0.2,
      };
    case "pause": {
      const walkUntil = 0.45;
      const x = interpolate(p, [0, walkUntil], [home - 170, home], clamp);
      const look = p < walkUntil ? 0.3 : wave(t, 70) * 0.9;
      return { x, lift: p < walkUntil ? Math.abs(wave(t, 28)) * 10 : 0, look };
    }
    case "cheer":
      return { x: home, lift: t < 50 ? Math.abs(Math.sin((t / 25) * Math.PI)) * 46 : 0, look: 0 };
    case "sit":
      return { x: home, lift: 0, look: 0.35 };
    default:
      return { x: home, lift: 0, look: 0.15 };
  }
}

function Sparkles({
  t,
  x,
  y,
  color,
  count = 7,
  radius = 220,
}: {
  t: number;
  x: number;
  y: number;
  color: string;
  count?: number;
  radius?: number;
}) {
  return (
    <g>
      {Array.from({ length: count }, (_, i) => {
        const id = `spark-${i}`;
        const a = (i / count) * Math.PI * 2 + t / 90;
        const r = radius + wave(t, 80, i * 11) * 26;
        const twinkle = 0.35 + 0.65 * Math.max(0, wave(t, 40 + i * 3, i * 7));
        return (
          <path
            key={id}
            d="M 0 -14 L 4 -4 L 14 0 L 4 4 L 0 14 L -4 4 L -14 0 L -4 -4 Z"
            fill={color}
            opacity={twinkle}
            transform={`translate(${x + Math.cos(a) * r} ${y + Math.sin(a) * r * 0.6})`}
          />
        );
      })}
    </g>
  );
}

function Road({ fill }: { fill: string }) {
  return (
    <path
      d={`M 380 1940 C 420 1500, 640 1360, 560 ${GROUND_Y - 120} C 520 ${GROUND_Y - 200}, 600 ${GROUND_Y - 250}, 640 ${GROUND_Y - 290} L 660 ${GROUND_Y - 290} C 640 ${GROUND_Y - 240}, 600 ${GROUND_Y - 190}, 640 ${GROUND_Y - 110} C 760 1380, 600 1520, 700 1940 Z`}
      fill={fill}
      opacity={0.58}
    />
  );
}

function Fork({ t, fill, post }: { t: number; fill: string; post: string }) {
  const sway = wave(t, 90) * 2;
  const y = GROUND_Y + 30;
  return (
    <g>
      {/* 아래에서 올라온 길이 갈림목에서 왼쪽·오른쪽 언덕 너머로 갈라진다 */}
      <g opacity={0.58}>
        <path d={`M 330 1940 L 470 ${y} L 610 ${y} L 750 1940 Z`} fill={fill} />
        <path
          d={`M 470 ${y} C 380 ${y - 60}, 220 ${y - 120}, 40 ${y - 150} L 40 ${y - 110} C 230 ${y - 80}, 400 ${y - 20}, 540 ${y} Z`}
          fill={fill}
        />
        <path
          d={`M 610 ${y} C 700 ${y - 60}, 860 ${y - 120}, 1040 ${y - 150} L 1040 ${y - 110} C 850 ${y - 80}, 680 ${y - 20}, 540 ${y} Z`}
          fill={fill}
        />
      </g>
      <g transform={`translate(760 ${GROUND_Y - 20}) rotate(${sway})`}>
        <rect x={-8} y={-230} width={16} height={230} rx={6} fill={post} />
        <path d="M -8 -220 L -130 -220 L -160 -195 L -130 -170 L -8 -170 Z" fill={post} />
        <path d="M 8 -150 L 130 -150 L 160 -125 L 130 -100 L 8 -100 Z" fill={post} />
      </g>
    </g>
  );
}

function Door({
  t,
  total,
  light,
  frame: frameColor,
}: {
  t: number;
  total: number;
  light: string;
  frame: string;
}) {
  const open = ease(t, total * 0.25, total * 0.35);
  return (
    <g transform={`translate(780 ${GROUND_Y + 8})`}>
      <Glow cx={0} cy={-200} r={260 * (0.5 + open * 0.7)} color={light} opacity={0.5 * open} />
      <path
        d="M -120 0 L -120 -300 A 120 120 0 0 1 120 -300 L 120 0 Z"
        fill={mix(light, COLORS.bg, 0.2)}
        opacity={0.25 + 0.6 * open}
      />
      <path
        d="M -120 0 L -120 -300 A 120 120 0 0 1 120 -300 L 120 0"
        fill="none"
        stroke={frameColor}
        strokeWidth={18}
      />
      <g transform={`translate(-112 0) scale(${1 - 0.85 * open} 1)`}>
        <rect x={0} y={-300} width={224} height={300} fill={mix(frameColor, COLORS.bg, 0.35)} />
        <circle cx={190} cy={-150} r={10} fill={light} />
      </g>
    </g>
  );
}

function Book({ t, color, paper }: { t: number; color: string; paper: string }) {
  const flip = (t % 60) / 60;
  return (
    <g transform={`translate(720 ${GROUND_Y - 20})`}>
      <path d="M -150 0 L 0 -30 L 150 0 L 150 -150 L 0 -180 L -150 -150 Z" fill={color} />
      <path d="M -140 -10 L -4 -38 L -4 -170 L -140 -144 Z" fill={paper} />
      <path d="M 140 -10 L 4 -38 L 4 -170 L 140 -144 Z" fill={paper} />
      <g transform={`scale(${Math.cos(flip * Math.PI)} 1)`}>
        <path d="M 0 -38 L 120 -16 L 120 -150 L 0 -170 Z" fill={mix(paper, COLORS.text, 0.4)} opacity={0.9} />
      </g>
      {Array.from({ length: 5 }, (_, i) => {
        const rise = ((t + i * 23) % 110) / 110;
        const id = `letter-${i}`;
        return (
          <circle
            key={id}
            cx={-60 + i * 30}
            cy={-180 - rise * 260}
            r={6 + (i % 2) * 3}
            fill={paper}
            opacity={(1 - rise) * 0.8}
          />
        );
      })}
    </g>
  );
}

function Rest({ t, cup, stone }: { t: number; cup: string; stone: string }) {
  return (
    <g>
      <ellipse cx={380} cy={GROUND_Y + 20} rx={210} ry={44} fill={stone} />
      <g transform={`translate(720 ${GROUND_Y - 10})`}>
        <path d="M -60 -90 L 60 -90 L 48 0 L -48 0 Z" fill={cup} />
        <path d="M 60 -70 C 100 -70 100 -20 52 -20" fill="none" stroke={cup} strokeWidth={14} />
        {[0, 1, 2].map((i) => {
          const rise = ((t + i * 26) % 80) / 80;
          return (
            <path
              key={`steam-${i}`}
              d={`M ${-24 + i * 24} -100 c 14 -30 -14 -50 0 -80`}
              fill="none"
              stroke={COLORS.text}
              strokeWidth={6}
              strokeLinecap="round"
              opacity={(1 - rise) * 0.45}
              transform={`translate(0 ${-rise * 50})`}
            />
          );
        })}
      </g>
    </g>
  );
}

function CoinJar({ t, total, glass, coin }: { t: number; total: number; glass: string; coin: string }) {
  const count = Math.min(6, Math.floor((t / Math.max(1, total)) * 9));
  const drop = (t % 40) / 40;
  return (
    <g transform={`translate(760 ${GROUND_Y + 6})`}>
      {Array.from({ length: count }, (_, i) => `coin-${i}`).map((id, i) => (
        <ellipse
          key={id}
          cx={0}
          cy={-26 - i * 26}
          rx={70}
          ry={16}
          fill={coin}
          stroke={mix(coin, COLORS.bg, 0.4)}
          strokeWidth={4}
        />
      ))}
      {count < 6 ? (
        <circle cx={0} cy={-330 + drop * (300 - count * 26)} r={22} fill={coin} opacity={1 - drop * 0.3} />
      ) : null}
      <path
        d="M -110 0 L -110 -230 Q -110 -260 -80 -260 L 80 -260 Q 110 -260 110 -230 L 110 0 Z"
        fill={glass}
        opacity={0.22}
        stroke={glass}
        strokeWidth={6}
      />
    </g>
  );
}

function Calendar({
  t,
  total,
  board,
  sheet,
  mark,
}: {
  t: number;
  total: number;
  board: string;
  sheet: string;
  mark: string;
}) {
  const done = Math.min(3, Math.floor((t / Math.max(1, total)) * 4));
  return (
    <g transform={`translate(760 ${GROUND_Y - 360})`}>
      <rect x={-170} y={0} width={340} height={330} rx={26} fill={board} />
      {[0, 1, 2].map((i) => (
        <g key={`sheet-${i}`} transform={`translate(${-130 + i * 95} 60)`}>
          <rect x={0} y={0} width={80} height={110} rx={12} fill={sheet} opacity={i < done ? 0.55 : 1} />
          {i < done ? (
            <path
              d="M 18 58 L 36 78 L 64 34"
              fill="none"
              stroke={mark}
              strokeWidth={10}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : null}
        </g>
      ))}
      <rect x={-130} y={200} width={260} height={16} rx={8} fill={sheet} opacity={0.6} />
      <rect x={-130} y={240} width={180} height={16} rx={8} fill={sheet} opacity={0.4} />
      <rect x={-10} y={330} width={20} height={40} fill={board} />
    </g>
  );
}

function Sprout({ t, total, leaf, stem }: { t: number; total: number; leaf: string; stem: string }) {
  const grow = ease(t, total * 0.1, total * 0.6);
  const h = 60 + grow * 230;
  return (
    <g transform={`translate(740 ${GROUND_Y + 4})`}>
      <ellipse cx={0} cy={0} rx={90} ry={22} fill={mix(stem, COLORS.bg, 0.5)} />
      <path
        d={`M 0 0 C 10 ${-h * 0.4} -10 ${-h * 0.7} 0 ${-h}`}
        stroke={stem}
        strokeWidth={14}
        fill="none"
        strokeLinecap="round"
      />
      <g transform={`translate(0 ${-h * 0.62}) rotate(${-30 + wave(t, 80) * 4}) scale(${0.4 + 0.6 * grow})`}>
        <path d="M 0 0 C 40 -50 100 -40 120 0 C 80 20 30 20 0 0 Z" fill={leaf} />
      </g>
      <g
        transform={`translate(0 ${-h * 0.82}) rotate(${200 + wave(t, 90, 20) * 4}) scale(${0.3 + 0.7 * grow})`}
      >
        <path d="M 0 0 C 40 -50 100 -40 120 0 C 80 20 30 20 0 0 Z" fill={leaf} />
      </g>
      <Glow cx={0} cy={-h} r={90} color={leaf} opacity={0.35 * grow} />
    </g>
  );
}

function Orbit({ t, x, y, elements }: { t: number; x: number; y: number; elements: Element[] }) {
  return (
    <g>
      {elements.map((element, i) => {
        const a = t / 70 + (i / elements.length) * Math.PI * 2;
        const id = `orbit-${element}-${i}`;
        return (
          <ElementSprite
            key={id}
            element={element}
            frame={t}
            x={x + Math.cos(a) * 300}
            y={y + Math.sin(a) * 120}
            scale={0.8}
            glow={0.12}
            seed={i + 2}
          />
        );
      })}
    </g>
  );
}

export interface StoryArtProps {
  video: StoryVideoProps;
  scene: StoryScene;
  /** 화면에 보인 지 몇 프레임(전환 포함) */
  t: number;
  /** 화면에 보이는 전체 프레임 */
  total: number;
}

/** 장면 하나의 그림(무대 + 소품 + 캐릭터). 천천히 다가가는 카메라 움직임을 함께 준다. */
export function StoryArt({ video, scene, t, total }: StoryArtProps) {
  const palette = SEASON_PALETTES[video.season];
  const mine = tones(video.character.element);
  const good = tones(video.meeting);
  const { visual, action, emotion } = scene;
  const ground = ["crossroads", "path"].includes(visual) ? "hills" : "hills";
  const { x, lift, look } = pose(action, visual, t, total);
  const zoom = 1 + 0.045 * Math.min(1, t / Math.max(1, total));
  const pan = visual === "path" || visual === "door" ? -18 * Math.min(1, t / Math.max(1, total)) : 0;
  const scale = action === "sit" ? SCALE * 0.94 : SCALE;
  const footY = action === "sit" ? GROUND_Y - 10 : GROUND_Y + 10;
  const intensity = emotion === "strained" ? ease(t, 8, 24) : 1;
  return (
    <g>
      <Backdrop
        season={video.season}
        frame={t}
        mood={scene.mood}
        ground={ground}
        particles={visual === "closing" ? 18 : 10}
      />
      <g transform={`translate(540 1100) scale(${zoom}) translate(${-540 + pan} -1100)`}>
        {visual === "path" ? <Road fill={mix(palette.hills[2], COLORS.text, 0.12)} /> : null}
        {visual === "crossroads" ? (
          <Fork
            t={t}
            fill={mix(palette.hills[2], COLORS.text, 0.12)}
            post={mix(COLORS.line, COLORS.text, 0.25)}
          />
        ) : null}
        {visual === "door" ? (
          <Door t={t} total={total} light={good.light} frame={mix(COLORS.line, COLORS.text, 0.3)} />
        ) : null}
        {visual === "book" ? (
          <Book t={t} color={good.shade} paper={mix(COLORS.text, good.base, 0.12)} />
        ) : null}
        {visual === "rest" ? (
          <Rest t={t} cup={good.light} stone={mix(palette.hills[1], COLORS.text, 0.08)} />
        ) : null}
        {visual === "coins" ? (
          <CoinJar t={t} total={total} glass={COLORS.text} coin={tones("토").light} />
        ) : null}
        {visual === "calendar" ? (
          <Calendar
            t={t}
            total={total}
            board={mix(COLORS.line, COLORS.text, 0.15)}
            sheet={COLORS.text}
            mark={good.base}
          />
        ) : null}
        {visual === "seed" ? (
          <Sprout t={t} total={total} leaf={tones("목").light} stem={tones("목").base} />
        ) : null}
        {visual === "together" ? <Shade frame={t} x={720} y={GROUND_Y + 10} scale={1.6} phase={20} /> : null}
        {visual === "intro" || visual === "closing" ? (
          <Glow cx={x} cy={GROUND_Y - 220} r={330} color={mine.base} opacity={0.42} />
        ) : null}
        {visual === "trait" ? (
          <Orbit t={t} x={540} y={GROUND_Y - 200} elements={[...video.companions, video.meeting]} />
        ) : null}
        {visual === "burden" ? (
          // 보따리는 캐릭터 등 뒤 왼쪽 위로(큰 캐릭터에 가리지 않게)
          <g transform={`translate(${x - 175} ${footY - 95 - lift}) rotate(-8) scale(1.15)`}>
            <Sack element={video.burden} frame={t} />
          </g>
        ) : null}
        <Character
          stemKo={video.character.stemKo}
          element={video.character.element}
          frame={t}
          x={x}
          y={footY - lift}
          scale={scale}
          expression={emotion}
          intensity={intensity}
          look={look}
        />
        {visual === "together" ? (
          <g>
            {[0, 1, 2].map((i) => {
              const k = ((t + i * 18) % 54) / 54;
              return (
                <circle
                  key={`bond-${i}`}
                  cx={interpolate(k, [0, 1], [x + 110, 610])}
                  cy={GROUND_Y - 220 - Math.sin(k * Math.PI) * 50}
                  r={9}
                  fill={good.light}
                  opacity={0.75}
                />
              );
            })}
          </g>
        ) : null}
        {visual === "intro" || visual === "closing" ? (
          <Sparkles
            t={t}
            x={x}
            y={GROUND_Y - 240}
            color={visual === "closing" ? COLORS.accent : mine.light}
          />
        ) : null}
      </g>
      <BottomFade />
    </g>
  );
}
