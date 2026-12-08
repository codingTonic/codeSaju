// 첫 장면(훅) · 타고난 모습 · 무거운 짐.
// P20(숏폼 기획 회의): 첫 장면 큰 글은 '날씨+계절+캐릭터'(0프레임부터), 고민 종류는 작은 칩. 타고난 모습은 다섯 기운을 개수만큼
// 줄 세운다(없는 기운은 점선 빈 자리, 가장 많은 기운·없는 기운에만 생활의 뜻). 무거운 짐은 보따리 크기 = 개수, 글판 한 줄.
import type { StoryElementRow } from "@paseo/content";
import type { Element } from "@paseo/saju-core";
import { interpolate } from "remotion";
import { Character } from "../characters/index.tsx";
import { burdenPlateLabel, natureRowNote } from "../labels.ts";
import { clampCenterX, fitFontSize, HEADER_TOP, splitTitle, TEXT_COLUMN } from "../layout.ts";
import { ease, pop, wave } from "../motion.ts";
import { ElementSprite } from "../sprites.tsx";
import { Backdrop, BottomFade, Glow, GROUND_Y } from "../stage.tsx";
import { Caption, HookTitle, SceneHeader, SmallLabel, Tag, TITLE_COLUMN, TITLE_SIZE } from "../text.tsx";
import { COLORS, ELEMENT_WORDS, FONT_FAMILY, mix, SEASON_PALETTES, tones } from "../theme.ts";
import { SceneLayout, type SceneProps } from "./common.tsx";

/** 첫 장면이 다 보이기까지의 프레임(약 0.3초). 0프레임부터 큰 글·캐릭터가 보이고 크기만 살짝 자리 잡는다(6단계 리뷰 V1·V2 —
 * MP4 첫 프레임이 썸네일로 쓰이는데 어두웠다). */
export const HOOK_SETTLE_FRAMES = 9;
/** 첫 장면 큰 글의 위쪽 끝 */
export const HOOK_TITLE_TOP = 250;

/** 첫 장면 큰 글(두 줄까지)과 밑줄이 끝나는 y — 고민 칩을 그 아래에 둔다. */
export function hookTitleBottom(text: string): number {
  const rows = splitTitle(text, TITLE_COLUMN.width, TITLE_SIZE);
  const size = Math.min(...rows.map((row) => fitFontSize(row, TITLE_COLUMN.width, TITLE_SIZE)));
  return HOOK_TITLE_TOP + rows.length * size * 1.18 + 26 + 8;
}

export function HookScene({ video, scene, frame, sceneFrames, intro, fps }: SceneProps) {
  const t = frame + intro;
  const enter = ease(t, 0, HOOK_SETTLE_FRAMES);
  const { character } = video;
  const mine = tones(character.element);
  const glow = 0.6 + 0.4 * ease(t, 0, 30);
  // 첫 1.5초 오행 오라 링이 캐릭터 뒤에서 은은하게 퍼지며 개봉감을 준다(0프레임 썸네일 가시성 유지)
  const pulse = ease(t, 0, 48);
  const ringR = 190 + pulse * 230;
  const ringOpacity = (1 - pulse * 0.72) * 0.42;
  const chipY = hookTitleBottom(video.plateName) + 52;
  return (
    <SceneLayout
      season={video.season}
      mood={scene.mood}
      frame={t}
      art={
        <>
          <Backdrop season={video.season} frame={t} mood={scene.mood} particles={12} orb={false} />
          <Glow cx={540} cy={GROUND_Y - 250} r={420} color={mine.base} opacity={0.35 * glow} />
          <circle
            cx={540}
            cy={GROUND_Y - 230}
            r={ringR}
            fill="none"
            stroke={mine.light}
            strokeWidth={3}
            opacity={ringOpacity}
          />
          <circle
            cx={540}
            cy={GROUND_Y - 230}
            r={ringR * 0.76}
            fill="none"
            stroke={mine.base}
            strokeWidth={2}
            strokeDasharray="6 14"
            opacity={ringOpacity * 0.7}
          />
          <Character
            stemKo={character.stemKo}
            element={character.element}
            frame={t}
            x={540}
            y={GROUND_Y + 40 + (1 - enter) * 24}
            scale={2.4 * interpolate(enter, [0, 1], [0.94, 1])}
          />
          <BottomFade />
        </>
      }
    >
      {/* 큰 글 = 날씨 + 계절 + 캐릭터(P20) — 같은 일간이라도 첫 화면에서 갈린다. 0프레임부터 보인다(썸네일). */}
      <HookTitle text={video.plateName} frame={t} top={HOOK_TITLE_TOP} />
      {video.concernLabel ? (
        <Tag text={video.concernLabel} x={540} y={chipY} size={34} weight={700} color={COLORS.muted} />
      ) : null}
      <Caption
        lines={scene.lines}
        frame={frame}
        sceneFrames={sceneFrames}
        fps={fps}
        element={character.element}
        keywords={[
          character.name,
          video.concernLabel?.replace(/ 고민$/u, "") ?? "",
          ELEMENT_WORDS[character.element],
        ]}
      />
    </SceneLayout>
  );
}

/** 타고난 모습 장면 기운 줄의 배치: 첫 줄 가운데 y, 줄 간격, 이름 칸 오른쪽 끝, 정령 간격(많으면 좁힘)과 크기. */
export const NATURE_ROWS = {
  top: HEADER_TOP + 250,
  gap: 92,
  nameRight: TEXT_COLUMN.left + 112,
  spriteLeft: TEXT_COLUMN.left + 168,
  step: 72,
  maxSpan: 470,
  spriteScale: 0.56,
} as const;

/** 정령 n개의 간격(px): 기본 72, 많으면 maxSpan 안으로 좁힌다. */
export function natureStep(count: number): number {
  return count <= 1 ? NATURE_ROWS.step : Math.min(NATURE_ROWS.step, NATURE_ROWS.maxSpan / (count - 1));
}

/** 줄 끝 작은 글(생활의 뜻)이 시작하는 x */
export function natureNoteLeft(count: number): number {
  const slots = Math.max(1, count);
  return NATURE_ROWS.spriteLeft + (slots - 1) * natureStep(slots) + 52;
}

/** 왼쪽 정렬 작은 글(타고난 모습 장면의 줄 끝 글). y = 글 가운데. */
function RowText({
  text,
  left,
  y,
  color,
  size,
  weight,
  opacity,
  align = "left",
}: {
  text: string;
  left: number;
  y: number;
  color: string;
  size: number;
  weight: 500 | 700;
  opacity: number;
  align?: "left" | "right";
}) {
  return (
    <div
      style={{
        position: "absolute",
        left,
        top: y,
        transform: `translate(${align === "right" ? "-100%" : "0"}, -50%)`,
        fontFamily: FONT_FAMILY,
        fontSize: size,
        fontWeight: weight,
        color,
        opacity,
        whiteSpace: "nowrap",
        textShadow: "0 2px 8px rgba(5, 6, 6, 0.85)",
      }}
    >
      {text}
    </div>
  );
}

function ElementRow({ row, index, t }: { row: StoryElementRow; index: number; t: number }) {
  const y = NATURE_ROWS.top + index * NATURE_ROWS.gap;
  const step = natureStep(row.count);
  const color = tones(row.element);
  if (row.count === 0) {
    // 겉에 없는 기운: 점선 빈 자리 하나
    const shown = ease(t, 10 + index * 5, 12);
    return (
      <circle
        cx={NATURE_ROWS.spriteLeft}
        cy={y}
        r={27}
        fill="none"
        stroke={mix(color.base, COLORS.bg, 0.25)}
        strokeWidth={3}
        strokeDasharray="7 8"
        opacity={shown}
      />
    );
  }
  return (
    <g>
      {Array.from({ length: row.count }, (_, i) => {
        const shown = pop(t, 8 + index * 5 + i * 3);
        const x = NATURE_ROWS.spriteLeft + i * step;
        return (
          <ElementSprite
            key={`${row.element}${x}`}
            element={row.element}
            frame={t}
            x={x}
            y={y + wave(t, 80, index * 20 + i * 9) * 3}
            scale={NATURE_ROWS.spriteScale * Math.min(1, shown)}
            glow={0.08}
            opacity={Math.min(1, shown)}
            seed={index * 7 + i}
          />
        );
      })}
    </g>
  );
}

export function NatureScene({ video, scene, frame, sceneFrames, intro, fps }: SceneProps) {
  const t = frame + intro;
  const { character, nature } = video;
  const useSize = fitFontSize(nature.useLine, TEXT_COLUMN.width - 60, 32, 26);
  return (
    <SceneLayout
      season={video.season}
      mood={scene.mood}
      frame={t}
      art={
        <>
          <Backdrop season={video.season} frame={t} mood={scene.mood} particles={12} orb={false} />
          {nature.rows.map((row, index) => (
            <ElementRow key={row.element} row={row} index={index} t={t} />
          ))}
          <Character
            stemKo={character.stemKo}
            element={character.element}
            frame={t}
            x={540}
            y={GROUND_Y + 14}
            scale={1.45}
            look={wave(t, 160) * 0.6}
          />
          <BottomFade />
        </>
      }
    >
      <SceneHeader title={scene.name} detail={video.seasonLabel} frame={t} />
      {/* 힘의 균형 판정과 사회에서 쓰이는 방식(타고난 틀 → 일상 주제, 격 이름 없음) */}
      <SmallLabel
        text={nature.verdict}
        x={TEXT_COLUMN.center}
        y={HEADER_TOP + 80}
        color={COLORS.text}
        size={36}
        weight={700}
        opacity={ease(t, 6, 12)}
      />
      <Tag
        text={nature.useLine}
        x={TEXT_COLUMN.center}
        y={HEADER_TOP + 146}
        size={useSize}
        weight={500}
        opacity={ease(t, 12, 12)}
      />
      {nature.rows.map((row, index) => {
        const y = NATURE_ROWS.top + index * NATURE_ROWS.gap;
        const color = tones(row.element).light;
        const opacity = ease(t, 8 + index * 5, 12);
        return (
          <div key={`label${row.element}`}>
            <RowText
              text={ELEMENT_WORDS[row.element]}
              left={NATURE_ROWS.nameRight}
              y={y}
              color={row.count === 0 ? COLORS.muted : color}
              size={36}
              weight={700}
              opacity={opacity}
              align="right"
            />
            {row.meaning ? (
              <RowText
                text={natureRowNote(row.count, row.meaning)}
                left={natureNoteLeft(row.count)}
                y={y}
                color={COLORS.text}
                size={30}
                weight={500}
                opacity={ease(t, 24 + index * 4, 12)}
              />
            ) : null}
          </div>
        );
      })}
      <Caption
        lines={scene.lines}
        frame={frame}
        sceneFrames={sceneFrames}
        fps={fps}
        element={character.element}
        keywords={[
          ELEMENT_WORDS[character.element],
          ...nature.rows.filter((r) => r.meaning).map((r) => ELEMENT_WORDS[r.element]),
        ]}
      />
    </SceneLayout>
  );
}

/**
 * 짐 자루(바닥 가운데가 (0,0), 높이 약 180). 무거운 짐 장면에서는 썰매에 실려 끌려가고, 짐 기운이 곧 나를 돕는 기운이면
 * 나를 돕는 기운 장면에서 캐릭터의 발판이 된다(6단계 리뷰 C3 — 같은 자루가 받침대로).
 */
export function Sack({ element, frame }: { element: Element; frame: number }) {
  const load = tones(element);
  return (
    <g>
      <path
        d="M -96 0 C -116 -60 -84 -130 -34 -142 L -20 -170 Q 0 -182 20 -170 L 34 -142 C 84 -130 116 -60 96 0 Z"
        fill={load.deep}
      />
      <path
        d="M -30 -146 Q 0 -134 30 -146"
        stroke={load.shade}
        strokeWidth={8}
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M -70 -40 C -60 -90 -30 -112 -6 -116"
        stroke={load.shade}
        strokeWidth={6}
        fill="none"
        opacity={0.6}
      />
      <ElementSprite element={element} frame={frame} x={4} y={-66} scale={0.82} glow={0} seed={5} />
    </g>
  );
}

/** 무거운 짐 장면 글판의 y: 머리글 아래, 가장 큰 캐릭터 머리(약 775)와 가장 큰 보따리(약 926)보다 위. */
export const BURDEN_PLATE_Y = 690;

/** 짐 기운 개수 → 보따리 배율(P20): 없음 0.75 · 하나 0.9 · 둘 1.05 · 셋 1.2 · 넷 이상 1.35. */
export function sackScale(count: number): number {
  return 0.75 + 0.15 * Math.min(4, Math.max(0, count));
}

/** 오르막 높이(완만한 S자). 짐 장면 땅과 캐릭터·썰매 위치가 같은 식을 쓴다. */
function slopeY(x: number): number {
  const u = Math.min(1, Math.max(0, x / 1080));
  const smooth = u * u * (3 - 2 * u);
  return 1330 - 250 * smooth;
}

function slopeAngle(x: number): number {
  return (Math.atan2(slopeY(x + 10) - slopeY(x - 10), 20) * 180) / Math.PI;
}

export function BurdenScene({ video, scene, frame, sceneFrames, intro, fps }: SceneProps) {
  const t = frame + intro;
  const { character, burden, season, meanings } = video;
  const palette = SEASON_PALETTES[season];
  const load = tones(burden);
  const advance = interpolate(t, [0, sceneFrames + intro], [0, 40]);
  const step = Math.abs(wave(t, 36));
  const cx = 680 + advance;
  const sx = 290 + advance;
  const cy = slopeY(cx) - step * 8;
  const sy = slopeY(sx);
  const size = sackScale(meanings.burdenCount);
  const ground: string[] = [];
  for (let x = -20; x <= 1100; x += 40) ground.push(`${x === -20 ? "M" : "L"} ${x} ${slopeY(x).toFixed(1)}`);
  const plate = burdenPlateLabel(ELEMENT_WORDS[burden], meanings.burdenCount, meanings.burden);
  const plateSize = fitFontSize(plate, TEXT_COLUMN.width - 60, 38, 30);
  return (
    <SceneLayout
      season={season}
      mood={scene.mood}
      frame={t}
      art={
        <>
          <Backdrop season={season} frame={t} mood={scene.mood} ground="none" particles={8} />
          <defs>
            <linearGradient id="burden-slope-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={palette.hills[1]} stopOpacity={0.76} />
              <stop offset="0.35" stopColor={palette.hills[2]} stopOpacity={0.9} />
              <stop offset="1" stopColor={COLORS.bg} stopOpacity={0.96} />
            </linearGradient>
          </defs>
          <path d={`${ground.join(" ")} L 1100 1940 L -20 1940 Z`} fill="url(#burden-slope-fill)" />
          <path
            d={ground.join(" ")}
            stroke={mix(palette.orb, palette.hills[1], 0.55)}
            strokeWidth={4}
            strokeLinecap="round"
            fill="none"
            opacity={0.42}
          />
          <path
            d={`M ${sx + 90} ${sy - 90} Q ${(sx + cx) / 2} ${(sy + cy) / 2 - 50} ${cx - 140} ${cy - 130}`}
            stroke={mix(COLORS.muted, COLORS.bg, 0.2)}
            strokeWidth={6}
            strokeLinecap="round"
            fill="none"
          />
          <g transform={`translate(${sx} ${sy}) rotate(${slopeAngle(sx)}) scale(1.3)`}>
            <rect
              x={-120}
              y={-30}
              width={240}
              height={22}
              rx={11}
              fill={mix(COLORS.line, COLORS.text, 0.12)}
            />
            <path
              d="M 120 -19 Q 150 -19 150 -50"
              stroke={mix(COLORS.line, COLORS.text, 0.12)}
              strokeWidth={10}
              fill="none"
              strokeLinecap="round"
            />
            {/* 보따리 크기 = 짐 기운의 겉 글자 수(P20) */}
            <g transform={`translate(0 ${-30 - Math.abs(wave(t, 36, 9)) * 4}) scale(${size})`}>
              <Sack element={burden} frame={t} />
            </g>
          </g>
          <Character
            stemKo={character.stemKo}
            element={character.element}
            frame={t}
            x={cx}
            y={cy + 10}
            scale={1.85}
            expression="strained"
            intensity={ease(t, 10, 26)}
            look={-0.4}
          />
          <BottomFade />
        </>
      }
    >
      <SceneHeader title={scene.name} frame={t} />
      {/* 글판 한 줄은 보따리 위, 캐릭터 머리보다 높게(큰 캐릭터와 겹치지 않게) */}
      <Tag
        text={plate}
        x={clampCenterX(sx + 60, plate, plateSize, 22)}
        y={BURDEN_PLATE_Y}
        color={load.light}
        size={plateSize}
        weight={700}
        opacity={ease(t, 18, 12)}
      />
      <Caption
        lines={scene.lines}
        frame={frame}
        sceneFrames={sceneFrames}
        fps={fps}
        element={burden}
        keywords={[ELEMENT_WORDS[burden], ...meanings.burden.split("·")]}
      />
    </SceneLayout>
  );
}
