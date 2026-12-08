// 지금의 대운 · 앞으로 석 달, 달마다 할 일(2026-11-29 P15: 갈림길·평안한 들판·다가오는 문을 바꿨다).
// P20: 지금의 대운은 빈 길 대신 앞·지금·다음 세 칸(다음 칸은 더 편안해질 때만). 석 달 장면의 배경 달은 셋째 문 날짜와 겹쳐 뺐다.
import type { DecadeTerrain, StoryDecadeCell } from "@paseo/content";
import { Fragment } from "react";
import { interpolate } from "remotion";
import { Character } from "../characters/index.tsx";
import { DECADE_LABELS, decadeYearsLabel, doorDateLabel, nextDecadeLabel } from "../labels.ts";
import { fitFontSize, TEXT_COLUMN } from "../layout.ts";
import { ease, pop, wave } from "../motion.ts";
import { Backdrop, BottomFade, GROUND_Y } from "../stage.tsx";
import { Caption, DecadePanel, SceneHeader, SmallLabel, Tag } from "../text.tsx";
import { COLORS, ELEMENT_COLORS, mix, SEASON_PALETTES, type SeasonPalette, tones } from "../theme.ts";
import { SceneLayout, type SceneProps } from "./common.tsx";

/** 대운 칸의 세로 배치: 칸 위·아래 끝, 땅 높이, 칸 이름·연도 글의 가운데 y, 칸 사이 간격. */
export const DECADE_CELL = { top: 470, bottom: 1150, ground: 1020, label: 524, years: 594, gap: 34 } as const;

/** 칸 n개의 가로 자리(글자 띠 안, 가운데 정렬): 셋이면 띠를 꽉 채우고, 둘·하나면 조금 넓게. */
export function decadeCellBoxes(count: number): { left: number; width: number }[] {
  const width = count >= 3 ? (TEXT_COLUMN.width - 2 * DECADE_CELL.gap) / 3 : count === 2 ? 340 : 400;
  const span = count * width + Math.max(0, count - 1) * DECADE_CELL.gap;
  const left = TEXT_COLUMN.center - span / 2;
  return Array.from({ length: count }, (_, i) => ({ left: left + i * (width + DECADE_CELL.gap), width }));
}

/** 지형의 땅 높이: 오르막은 칸 안에서 오른쪽으로 올라가고(짐 쪽), 평지·바람길은 평평하다. 숫자 높이는 쓰지 않는다. */
export function terrainY(terrain: DecadeTerrain, left: number, width: number, x: number): number {
  if (terrain !== "uphill") return DECADE_CELL.ground;
  const u = Math.min(1, Math.max(0, (x - left) / width));
  return DECADE_CELL.ground + 50 - 120 * u;
}

function terrainFill(terrain: DecadeTerrain, palette: SeasonPalette): string {
  // 오르막은 흙빛이 도는 짙은 색(무거운 쪽), 바람길은 밝은 초록(보탬 쪽), 평지는 계절 언덕색
  if (terrain === "uphill") return mix(palette.hills[2], ELEMENT_COLORS.토, 0.22);
  if (terrain === "breeze") return mix(palette.hills[2], tones("목").base, 0.28);
  return palette.hills[2];
}

/** 칸 하나의 땅: 오르막(무거운 쪽 — 짙은 색과 빗금), 평지, 바람길(보탬 쪽 — 밝은 색과 흐르는 바람). */
function Terrain({
  cell,
  box,
  index,
  palette,
  t,
}: {
  cell: StoryDecadeCell;
  box: { left: number; width: number };
  index: number;
  palette: SeasonPalette;
  t: number;
}) {
  const { left, width } = box;
  const right = left + width;
  const id = `decade-cell-${index}`;
  const y0 = terrainY(cell.terrain, left, width, left);
  const y1 = terrainY(cell.terrain, left, width, right);
  const wind = tones("목").light;
  const flow = (t * 2.2) % 60;
  return (
    <g>
      <defs>
        <clipPath id={id}>
          <rect
            x={left}
            y={DECADE_CELL.top}
            width={width}
            height={DECADE_CELL.bottom - DECADE_CELL.top}
            rx={30}
          />
        </clipPath>
      </defs>
      <rect
        x={left}
        y={DECADE_CELL.top}
        width={width}
        height={DECADE_CELL.bottom - DECADE_CELL.top}
        rx={30}
        fill="rgba(20, 22, 22, 0.55)"
        stroke={cell.role === "now" ? mix(COLORS.line, COLORS.text, 0.3) : COLORS.line}
        strokeWidth={cell.role === "now" ? 4 : 2}
      />
      <g clipPath={`url(#${id})`}>
        <path
          d={`M ${left} ${y0} L ${right} ${y1} L ${right} ${DECADE_CELL.bottom} L ${left} ${DECADE_CELL.bottom} Z`}
          fill={terrainFill(cell.terrain, palette)}
        />
        <path
          d={`M ${left} ${y0} L ${right} ${y1}`}
          stroke={mix(terrainFill(cell.terrain, palette), COLORS.text, 0.35)}
          strokeWidth={4}
        />
        {cell.terrain === "uphill"
          ? [0.2, 0.45, 0.7].map((u) => {
              const x = left + width * u;
              const y = terrainY(cell.terrain, left, width, x);
              return (
                <path
                  key={u}
                  d={`M ${x} ${y + 26} l 34 -40`}
                  stroke={mix(palette.hills[2], COLORS.text, 0.3)}
                  strokeWidth={5}
                  strokeLinecap="round"
                />
              );
            })
          : null}
        {cell.terrain === "breeze"
          ? [0, 1, 2].map((i) => {
              const y = DECADE_CELL.ground - 150 - i * 52;
              return (
                <path
                  key={i}
                  d={`M ${left + 20} ${y} C ${left + width * 0.3} ${y - 24}, ${left + width * 0.55} ${y + 24}, ${right - 20} ${y}`}
                  stroke={wind}
                  strokeWidth={4}
                  strokeLinecap="round"
                  strokeDasharray="34 26"
                  strokeDashoffset={-flow - i * 18}
                  fill="none"
                  opacity={0.5}
                />
              );
            })
          : null}
      </g>
    </g>
  );
}

/**
 * 지금의 대운: 머리글 아래 풀이 글판("10년마다 바뀌는 큰 운의 흐름")과 세 칸 — 지나온 대운(흐리게, 연도 없음) · 지금(캐릭터가 서 있음,
 * "2024~2033년") · 다음(시작 연도 "2034년부터", 더 편안해질 때만). 지형은 흐름 무리로만 정하고 숫자 높이·막대·나이는 그리지 않는다.
 */
export function DecadeScene({ video, scene, frame, sceneFrames, intro, fps }: SceneProps) {
  const t = frame + intro;
  const palette = SEASON_PALETTES[video.season];
  const { decade } = video;
  const cells = decade.cells;
  const boxes = decadeCellBoxes(cells.length);
  const nowIndex = Math.max(
    0,
    cells.findIndex((c) => c.role === "now"),
  );
  const nowBox = boxes[nowIndex] ?? { left: TEXT_COLUMN.left, width: TEXT_COLUMN.width };
  const nowCell = cells[nowIndex];
  const cx = nowBox.left + nowBox.width / 2;
  const cy = nowCell ? terrainY(nowCell.terrain, nowBox.left, nowBox.width, cx) : DECADE_CELL.ground;
  const years = decadeYearsLabel(decade);
  const shownAt = (index: number) => ease(t, 8 + index * 8, 14);
  const label = (cell: StoryDecadeCell) =>
    cell.role === "past"
      ? DECADE_LABELS.past
      : cell.role === "next"
        ? DECADE_LABELS.next
        : decade.title === "곧 시작될 첫 대운"
          ? DECADE_LABELS.first
          : DECADE_LABELS.now;
  return (
    <SceneLayout
      season={video.season}
      mood={scene.mood}
      frame={t}
      art={
        <>
          <Backdrop
            season={video.season}
            frame={t}
            mood={scene.mood}
            ground="none"
            particles={8}
            orb={false}
          />
          {cells.map((cell, index) => {
            const box = boxes[index];
            if (!box) return null;
            return (
              <g key={cell.role} opacity={(cell.role === "past" ? 0.45 : 1) * shownAt(index)}>
                <Terrain cell={cell} box={box} index={index} palette={palette} t={t} />
              </g>
            );
          })}
          {boxes.slice(1).map((box) => {
            // 칸 사이 작은 화살표(앞 → 지금 → 다음)
            const x = box.left - DECADE_CELL.gap / 2;
            const y = (DECADE_CELL.top + DECADE_CELL.bottom) / 2;
            return (
              <path
                key={`arrow${box.left}`}
                d={`M ${x - 7} ${y - 14} L ${x + 7} ${y} L ${x - 7} ${y + 14}`}
                stroke={COLORS.muted}
                strokeWidth={4}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
                opacity={0.7}
              />
            );
          })}
          <Character
            stemKo={video.character.stemKo}
            element={video.character.element}
            frame={t}
            x={cx}
            y={cy + 6}
            scale={cells.length >= 3 ? 1.2 : 1.4}
            look={wave(t, 120) * 0.5}
          />
          <BottomFade />
        </>
      }
    >
      <SceneHeader title={scene.name} frame={t} />
      <DecadePanel gloss={DECADE_LABELS.gloss} frame={t} />
      {cells.map((cell, index) => {
        const box = boxes[index];
        if (!box) return null;
        const center = box.left + box.width / 2;
        const opacity = shownAt(index);
        const yearText =
          cell.role === "now"
            ? years
            : cell.role === "next" && cell.startYear
              ? nextDecadeLabel(cell.startYear)
              : null;
        const yearSize = yearText ? fitFontSize(yearText, box.width - 56, 36, 28) : 36;
        return (
          <Fragment key={`label${cell.role}`}>
            {cell.role !== "now" || years ? (
              <SmallLabel
                text={label(cell)}
                x={center}
                y={DECADE_CELL.label}
                color={cell.role === "now" ? COLORS.text : COLORS.muted}
                size={32}
                weight={700}
                opacity={opacity * (cell.role === "past" ? 0.7 : 1)}
              />
            ) : null}
            {yearText ? (
              <Tag
                text={yearText}
                x={center}
                y={DECADE_CELL.years}
                size={yearSize}
                weight={700}
                color={cell.role === "next" ? tones("목").light : COLORS.text}
                opacity={opacity}
              />
            ) : null}
          </Fragment>
        );
      })}
      <Caption
        lines={scene.lines}
        frame={frame}
        sceneFrames={sceneFrames}
        fps={fps}
        element={video.character.element}
        keywords={["대운", "다음 대운", "흐름"]}
      />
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
      season={video.season}
      mood={scene.mood}
      frame={t}
      art={
        <>
          {/* 배경 달은 셋째 문 위 날짜와 겹쳐 그리지 않는다(P20) */}
          <Backdrop season={video.season} frame={t} mood={scene.mood} particles={8} orb={false} />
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
      <Caption
        lines={scene.lines}
        frame={frame}
        sceneFrames={sceneFrames}
        fps={fps}
        element={video.meeting}
        keywords={["이번 달", "다음 달", "새해 첫 달"]}
      />
    </SceneLayout>
  );
}
