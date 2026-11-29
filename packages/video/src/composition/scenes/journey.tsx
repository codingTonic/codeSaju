// 지금의 갈림길 · 평안한 들판(또는 지금 할 일) · 다가오는 문.
import { Fragment } from "react";
import { interpolate } from "remotion";
import { Character } from "../characters/index.tsx";
import { doorDateLabel } from "../labels.ts";
import { ease, pop, wave } from "../motion.ts";
import { Backdrop, BottomFade, Glow, GROUND_Y } from "../stage.tsx";
import { Caption, SceneHeader, SmallLabel, Tag } from "../text.tsx";
import { COLORS, ELEMENT_COLORS, mix, SEASON_PALETTES, tones } from "../theme.ts";
import { SceneLayout, type SceneProps } from "./common.tsx";

export function CrossroadsScene({ video, scene, frame, sceneFrames, intro, fps }: SceneProps) {
  const t = frame + intro;
  const palette = SEASON_PALETTES[video.season];
  const road = mix(palette.hills[2], COLORS.text, 0.1);
  const edge = mix(palette.hills[2], COLORS.text, 0.22);
  const dash = mix(palette.hills[2], COLORS.text, 0.34);
  const horizon = 960;
  const forkY = 1130;
  const lights = 0.75 + 0.25 * wave(t, 80);
  const board = mix(COLORS.line, COLORS.text, 0.15);
  return (
    <SceneLayout
      art={
        <>
          <Backdrop season={video.season} frame={t} mood={scene.mood} ground="none" particles={10} />
          <path
            d={`M -20 ${horizon + 20} C 300 ${horizon - 30} 780 ${horizon - 40} 1100 ${horizon + 10} L 1100 1940 L -20 1940 Z`}
            fill={palette.hills[1]}
          />
          <path
            d={`M -20 ${horizon + 120} C 360 ${horizon + 70} 720 ${horizon + 70} 1100 ${horizon + 120} L 1100 1940 L -20 1940 Z`}
            fill={palette.hills[2]}
          />
          <Glow cx={190} cy={horizon + 20} r={170} color={palette.orb} opacity={0.3 * lights} />
          <Glow cx={890} cy={horizon + 10} r={170} color={palette.orb} opacity={0.3 * lights} />
          <path
            d={`M 360 1940 L 480 ${forkY} L 170 ${horizon + 40} L 215 ${horizon + 32} L 540 ${forkY - 70} L 865 ${horizon + 26} L 910 ${horizon + 34} L 600 ${forkY} L 720 1940 Z`}
            fill={road}
            stroke={edge}
            strokeWidth={4}
            strokeLinejoin="round"
          />
          <path
            d={`M 540 1940 L 540 ${forkY - 10} M 540 ${forkY - 40} L 240 ${horizon + 44} M 540 ${forkY - 40} L 845 ${horizon + 38}`}
            stroke={dash}
            strokeWidth={5}
            strokeDasharray="18 24"
            strokeLinecap="round"
            fill="none"
            opacity={0.7}
          />
          <g transform={`translate(720 ${forkY - 10})`}>
            <rect
              x={-7}
              y={-260}
              width={14}
              height={260}
              rx={6}
              fill={mix(ELEMENT_COLORS.토, COLORS.bg, 0.45)}
            />
            <path
              d="M -8 -240 L -100 -240 L -124 -215 L -100 -190 L -8 -190 Z"
              fill={board}
              stroke={edge}
              strokeWidth={3}
            />
            <path
              d="M 8 -170 L 100 -170 L 124 -145 L 100 -120 L 8 -120 Z"
              fill={board}
              stroke={edge}
              strokeWidth={3}
            />
          </g>
          <Character
            stemKo={video.character.stemKo}
            element={video.character.element}
            frame={t}
            x={520}
            y={1335}
            scale={1.45}
            look={wave(t, 120) * 0.9}
          />
          <BottomFade />
        </>
      }
    >
      <SceneHeader title={scene.name} frame={t} />
      <Caption lines={scene.lines} frame={frame} sceneFrames={sceneFrames} fps={fps} />
    </SceneLayout>
  );
}

function Butterfly({
  t,
  x,
  y,
  color,
  phase,
}: {
  t: number;
  x: number;
  y: number;
  color: string;
  phase: number;
}) {
  const flap = 0.35 + 0.65 * Math.abs(wave(t, 12, phase));
  const px = x + wave(t, 150, phase) * 90;
  const py = y + wave(t, 90, phase * 2) * 40;
  return (
    <g transform={`translate(${px} ${py}) scale(1.8)`}>
      <ellipse cx={-12 * flap} cy={-4} rx={14 * flap} ry={18} fill={color} opacity={0.85} />
      <ellipse cx={12 * flap} cy={-4} rx={14 * flap} ry={18} fill={color} opacity={0.85} />
      <rect x={-2} y={-14} width={4} height={24} rx={2} fill={COLORS.ink} />
    </g>
  );
}

/** 이름이 '지금 할 일'이면 평안한 대운이 없거나 먼 노년이라 들판 대신 작은 디딤돌 길을 그린다(storyboard). */
export const NEXT_STEP_SCENE_NAME = "지금 할 일";

export function MeadowScene({ video, scene, frame, sceneFrames, intro, fps }: SceneProps) {
  const t = frame + intro;
  const palette = SEASON_PALETTES[video.season];
  const { character } = video;
  const nextStep = scene.name === NEXT_STEP_SCENE_NAME;
  const grass = mix(ELEMENT_COLORS.목, palette.hills[2], 0.45);
  const flowers = [ELEMENT_COLORS.화, ELEMENT_COLORS.토, ELEMENT_COLORS.금, ELEMENT_COLORS.수];
  const hop = nextStep ? Math.max(0, wave(t, 44)) * 34 : 0;
  const stones = [
    [540, 1350, 150],
    [520, 1250, 120],
    [560, 1170, 96],
    [535, 1105, 76],
    [552, 1058, 60],
  ] as const;
  return (
    <SceneLayout
      art={
        <>
          <Backdrop season={video.season} frame={t} mood={scene.mood} particles={10} />
          {nextStep
            ? stones.map(([x, y, rx], i) => (
                <ellipse
                  key={y}
                  cx={x}
                  cy={y}
                  rx={rx}
                  ry={rx * 0.32}
                  fill={mix(COLORS.line, COLORS.text, 0.2 - i * 0.03)}
                  opacity={ease(t, i * 6, 14)}
                />
              ))
            : Array.from({ length: 46 }, (_, i) => {
                const x = (i * 97) % 1100;
                const y = GROUND_Y + 10 + ((i * 53) % 260);
                const sway = wave(t, 70, i * 9) * 8;
                return (
                  <path
                    key={`g${x}${y}`}
                    d={`M ${x} ${y} q ${sway} -26 ${sway * 1.6} -46`}
                    stroke={grass}
                    strokeWidth={5}
                    strokeLinecap="round"
                    fill="none"
                    opacity={0.75}
                  />
                );
              })}
          {nextStep
            ? null
            : Array.from({ length: 14 }, (_, i) => (
                <circle
                  key={`f${String(i)}`}
                  cx={(i * 173 + 60) % 1060}
                  cy={GROUND_Y + 40 + ((i * 71) % 220)}
                  r={7}
                  fill={flowers[i % flowers.length]}
                  opacity={0.8}
                />
              ))}
          <Character
            stemKo={character.stemKo}
            element={character.element}
            frame={t}
            x={540}
            y={(nextStep ? 1338 : GROUND_Y + 10) - hop}
            scale={nextStep ? 1.5 : 2.2}
            expression={nextStep ? "smile" : "soft"}
          />
          {nextStep ? null : (
            <>
              <Butterfly t={t} x={250} y={820} color={tones("토").light} phase={0} />
              <Butterfly t={t} x={820} y={700} color={tones("수").light} phase={37} />
            </>
          )}
          <BottomFade />
        </>
      }
    >
      <SceneHeader title={scene.name} frame={t} />
      <Caption lines={scene.lines} frame={frame} sceneFrames={sceneFrames} fps={fps} />
    </SceneLayout>
  );
}

export const DOOR = { width: 214, height: 400, gap: 56 } as const;

/** 문 n개의 가운데 x(화면 가운데 정렬) */
export function doorCenters(count: number): number[] {
  const span = count * DOOR.width + Math.max(0, count - 1) * DOOR.gap;
  const left = 540 - span / 2 + DOOR.width / 2;
  return Array.from({ length: count }, (_, i) => left + i * (DOOR.width + DOOR.gap));
}

export function DoorsScene({ video, scene, frame, sceneFrames, intro, fps }: SceneProps) {
  const t = frame + intro;
  const palette = SEASON_PALETTES[video.season];
  const doors = video.doors.slice(0, 3);
  const centers = doorCenters(doors.length);
  const bottom = GROUND_Y + 10;
  const top = bottom - DOOR.height;
  const frameColor = mix(COLORS.line, COLORS.text, 0.18);
  const panel = mix(palette.hills[1], COLORS.text, 0.1);
  const light = mix(ELEMENT_COLORS.토, COLORS.text, 0.55);
  return (
    <SceneLayout
      art={
        <>
          <Backdrop season={video.season} frame={t} mood={scene.mood} particles={8} />
          {centers.map((cx, i) => {
            const open = ease(t, 26 + i * 22, 30);
            const rise = pop(t, 4 + i * 6);
            const left = cx - DOOR.width / 2;
            const arch = `M ${left} ${bottom} L ${left} ${top + DOOR.width / 2} A ${DOOR.width / 2} ${DOOR.width / 2} 0 0 1 ${left + DOOR.width} ${top + DOOR.width / 2} L ${left + DOOR.width} ${bottom} Z`;
            return (
              <g
                key={`${doors[i]?.startDate ?? ""}${cx}`}
                opacity={Math.min(1, rise)}
                transform={`translate(0 ${(1 - rise) * 40})`}
              >
                <path
                  d={`M ${left + 10} ${bottom} L ${left - 60} ${bottom + 150} L ${left + DOOR.width + 60} ${bottom + 150} L ${left + DOOR.width - 10} ${bottom} Z`}
                  fill={light}
                  opacity={0.16 * open}
                />
                <path d={arch} fill={light} opacity={0.25 + 0.65 * open} />
                <path d={arch} fill="none" stroke={frameColor} strokeWidth={14} strokeLinejoin="round" />
                <g transform={`translate(${left} 0) scale(${1 - open * 0.72} 1) translate(${-left} 0)`}>
                  <path d={arch} fill={panel} />
                  <rect
                    x={left + DOOR.width - 46}
                    y={top + DOOR.height * 0.58}
                    width={14}
                    height={14}
                    rx={7}
                    fill={frameColor}
                  />
                  <path
                    d={`M ${left + 30} ${top + DOOR.width / 2 + 10} L ${left + DOOR.width - 30} ${top + DOOR.width / 2 + 10}`}
                    stroke={mix(panel, COLORS.text, 0.12)}
                    strokeWidth={4}
                  />
                </g>
              </g>
            );
          })}
          <Character
            stemKo={video.character.stemKo}
            element={video.character.element}
            frame={t}
            x={540}
            y={bottom + 150}
            scale={1.15}
            look={wave(t, 100) * 0.9}
          />
          <BottomFade />
        </>
      }
    >
      <SceneHeader title={scene.name} frame={t} />
      {centers.map((cx, i) => {
        // 문 위: 날짜를 크게, 그 아래 절기 이름을 작게(일반 독자는 절기 이름을 몰랐다 — 5단계 피드백).
        const door = doors[i];
        const opacity = interpolate(ease(t, 10 + i * 8, 12), [0, 1], [0, 1]);
        return door ? (
          <Fragment key={`label${cx}`}>
            <Tag
              text={doorDateLabel(door.startDate)}
              x={cx}
              y={top - 96}
              size={38}
              weight={700}
              opacity={opacity}
            />
            <SmallLabel text={door.name} x={cx} y={top - 40} opacity={opacity} />
          </Fragment>
        ) : null;
      })}
      <Caption lines={scene.lines} frame={frame} sceneFrames={sceneFrames} fps={fps} />
    </SceneLayout>
  );
}
