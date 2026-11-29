// 지금의 대운 · 앞으로 석 달, 달마다 할 일(2026-11-29 P15: 갈림길·평안한 들판·다가오는 문을 바꿨다).
import { Fragment } from "react";
import { interpolate } from "remotion";
import { Character } from "../characters/index.tsx";
import { calmerNextLabel, DECADE_LABELS, decadeTitleLabel, doorDateLabel } from "../labels.ts";
import { ease, pop, wave } from "../motion.ts";
import { Backdrop, BottomFade, Glow, GROUND_Y } from "../stage.tsx";
import { Caption, DecadePanel, SceneHeader, SmallLabel, Tag } from "../text.tsx";
import { COLORS, ELEMENT_COLORS, mix, SEASON_PALETTES, tones } from "../theme.ts";
import { SceneLayout, type SceneProps } from "./common.tsx";

/**
 * 지금의 대운: 지평선까지 곧게 이어진 한 갈래 길 위의 캐릭터와, 머리글 아래 그림 글판(연도·풀이·더 편안한 다음 대운).
 * 다음 대운이 더 편안하면 길 끝 지평선이 밝아진다. 길이 갈라지지 않는다 — '갈림길'은 무엇을 고르는지 몰랐다(P15).
 */
export function DecadeScene({ video, scene, frame, sceneFrames, intro, fps }: SceneProps) {
  const t = frame + intro;
  const palette = SEASON_PALETTES[video.season];
  const road = mix(palette.hills[2], COLORS.text, 0.1);
  const edge = mix(palette.hills[2], COLORS.text, 0.22);
  const dash = mix(palette.hills[2], COLORS.text, 0.34);
  const horizon = 960;
  const calmer = calmerNextLabel(video.decade);
  const dawn = calmer ? ease(t, 24, 40) : 0;
  const lights = 0.75 + 0.25 * wave(t, 80);
  const flow = (t * 2.4) % 42;
  return (
    <SceneLayout
      art={
        <>
          <Backdrop
            season={video.season}
            frame={t}
            mood={scene.mood}
            ground="none"
            particles={10}
            orb={false}
          />
          <Glow
            cx={540}
            cy={horizon - 10}
            r={260 + 120 * dawn}
            color={palette.orb}
            opacity={0.22 + 0.3 * dawn * lights}
          />
          <path
            d={`M -20 ${horizon + 20} C 300 ${horizon - 30} 780 ${horizon - 40} 1100 ${horizon + 10} L 1100 1940 L -20 1940 Z`}
            fill={palette.hills[1]}
          />
          <path
            d={`M -20 ${horizon + 120} C 360 ${horizon + 70} 720 ${horizon + 70} 1100 ${horizon + 120} L 1100 1940 L -20 1940 Z`}
            fill={palette.hills[2]}
          />
          <path
            d={`M 330 1940 L 518 ${horizon - 4} L 562 ${horizon - 4} L 750 1940 Z`}
            fill={road}
            stroke={edge}
            strokeWidth={4}
            strokeLinejoin="round"
          />
          <path
            d={`M 540 1940 L 540 ${horizon + 6}`}
            stroke={dash}
            strokeWidth={5}
            strokeDasharray="18 24"
            strokeDashoffset={flow}
            strokeLinecap="round"
            fill="none"
            opacity={0.7}
          />
          {[1120, 1040, 990].map((y, i) => (
            <circle
              key={y}
              cx={540 + (i % 2 === 0 ? -1 : 1) * (150 - i * 40)}
              cy={y}
              r={6 - i * 1.5}
              fill={mix(ELEMENT_COLORS.토, COLORS.text, 0.5)}
              opacity={0.5}
            />
          ))}
          <Character
            stemKo={video.character.stemKo}
            element={video.character.element}
            frame={t}
            x={540}
            y={1335}
            scale={1.45}
            look={wave(t, 120) * 0.5}
          />
          <BottomFade />
        </>
      }
    >
      <SceneHeader title={scene.name} frame={t} />
      <DecadePanel
        title={decadeTitleLabel(video.decade)}
        gloss={DECADE_LABELS.gloss}
        next={calmer}
        nextColor={tones("목").light}
        frame={t}
      />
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

/**
 * 앞으로 석 달, 달마다 할 일: 문마다 날짜를 크게, 그 아래 할 일 낱말(카드 5 배지와 같은 뜻)과 절기 이름을 작게 그린다.
 * 이웃한 문의 할 일이 같으면 둘째 문에는 흐름 말("엇갈리는 달")이 온다(장면 계획 doorActions — 6단계 리뷰 Grok).
 */
export function MonthsScene({ video, scene, frame, sceneFrames, intro, fps }: SceneProps) {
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
        // 문 위: 날짜를 크게, 그 아래 그 달에 할 일, 맨 아래 절기 이름을 작게(일반 독자는 절기 이름을 몰랐다 — 5단계 피드백,
        // 문이 왜 나오는지 몰랐다 — P15).
        const door = doors[i];
        const opacity = interpolate(ease(t, 10 + i * 8, 12), [0, 1], [0, 1]);
        const action = interpolate(ease(t, 22 + i * 8, 12), [0, 1], [0, 1]);
        return door ? (
          <Fragment key={`label${cx}`}>
            <Tag
              text={doorDateLabel(door.startDate)}
              x={cx}
              y={top - 166}
              size={38}
              weight={700}
              opacity={opacity}
            />
            <SmallLabel
              text={door.action}
              x={cx}
              y={top - 100}
              color={mix(ELEMENT_COLORS.토, COLORS.text, 0.55)}
              size={[...door.action].length > 6 ? 30 : 34}
              weight={700}
              opacity={action}
            />
            <SmallLabel text={door.name} x={cx} y={top - 48} size={24} opacity={opacity} />
          </Fragment>
        ) : null;
      })}
      <Caption lines={scene.lines} frame={frame} sceneFrames={sceneFrames} fps={fps} />
    </SceneLayout>
  );
}
