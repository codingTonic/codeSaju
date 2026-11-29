// 첫 장면(훅) · 타고난 모습 · 무거운 짐. 기운 이름 아래에는 그 기운이 생활에서 뜻하는 것을 작게 그린다(P15).
// 6단계 리뷰 뒤: 기운 이름 옆에 이 사주의 겉 글자 수, 타고난 모습에는 힘의 균형 판정, 무거운 짐에는 힘의 균형으로 본 그 기운(C2).
import type { Element } from "@paseo/saju-core";
import { interpolate } from "remotion";
import { Character } from "../characters/index.tsx";
import { elementCountLabel } from "../labels.ts";
import { HEADER_TOP } from "../layout.ts";
import { ease, pop, wave } from "../motion.ts";
import { ElementSprite } from "../sprites.tsx";
import { Backdrop, BottomFade, Glow, GROUND_Y } from "../stage.tsx";
import { Caption, ElementLabel, HookTitle, SceneHeader, SmallLabel, Tag } from "../text.tsx";
import { COLORS, ELEMENT_WORDS, mix, SEASON_PALETTES, tones } from "../theme.ts";
import { SceneLayout, type SceneProps } from "./common.tsx";

/** 첫 장면이 다 보이기까지의 프레임(약 0.3초). 0프레임부터 제목·캐릭터·이름표가 보이고 크기만 살짝 자리 잡는다(6단계 리뷰 V1·V2 —
 * MP4 첫 프레임이 썸네일로 쓰이는데 어두웠다). */
export const HOOK_SETTLE_FRAMES = 9;

export function HookScene({ video, scene, frame, intro }: SceneProps) {
  const t = frame + intro;
  const enter = ease(t, 0, HOOK_SETTLE_FRAMES);
  const { character } = video;
  const title = scene.lines.join(" ");
  const glow = 0.6 + 0.4 * ease(t, 0, 30);
  return (
    <SceneLayout
      art={
        <>
          <Backdrop season={video.season} frame={t} mood={scene.mood} particles={10} orb={false} />
          <Glow
            cx={540}
            cy={GROUND_Y - 290}
            r={420}
            color={tones(character.element).base}
            opacity={0.32 * glow}
          />
          <Character
            stemKo={character.stemKo}
            element={character.element}
            frame={t}
            x={540}
            y={GROUND_Y + 30 + (1 - enter) * 24}
            scale={2.75 * interpolate(enter, [0, 1], [0.94, 1])}
          />
          <BottomFade />
        </>
      }
    >
      <HookTitle text={title} frame={t} top={290} />
      <Tag
        text={`${video.seasonLabel}의 ${character.name}`}
        x={540}
        y={GROUND_Y + 120}
        size={40}
        weight={700}
      />
    </SceneLayout>
  );
}

export function NatureScene({ video, scene, frame, sceneFrames, intro, fps }: SceneProps) {
  const t = frame + intro;
  const { character, companions, meanings } = video;
  const spots: [number, number][] = [
    [205, 850],
    [868, 780],
  ];
  return (
    <SceneLayout
      art={
        <>
          <Backdrop season={video.season} frame={t} mood={scene.mood} particles={18} />
          <Character
            stemKo={character.stemKo}
            element={character.element}
            frame={t}
            x={540}
            y={GROUND_Y + 10}
            scale={2.3}
            look={wave(t, 160) * 0.6}
          />
          {companions.map((element, i) => {
            const [x, y] = spots[i] ?? [540, 800];
            const shown = pop(t, 14 + i * 10);
            return (
              <ElementSprite
                key={`${element}${x}`}
                element={element}
                frame={t}
                x={x}
                y={y + wave(t, 76, i * 30) * 14 + (1 - shown) * 60}
                scale={1.5 * shown}
                // 겉에 없는 곁의 기운은 흐리게(이 사주만의 사실 — 6단계 리뷰 C2)
                opacity={Math.min(1, shown) * ((meanings.counts.companions[i] ?? 1) > 0 ? 1 : 0.45)}
                seed={i + 3}
              />
            );
          })}
          <BottomFade />
        </>
      }
    >
      <SceneHeader title={scene.name} detail={video.seasonLabel} frame={t} />
      {/* 이 사주만의 사실(6단계 리뷰 C2): 힘의 균형 판정, 곁의 두 기운이 겉에 몇 개 있는지 */}
      <SmallLabel
        text={meanings.verdict}
        x={540}
        y={HEADER_TOP + 76}
        color={COLORS.text}
        size={34}
        weight={700}
        opacity={ease(t, 10, 12)}
      />
      {companions.map((element, i) => {
        const [x, y] = spots[i] ?? [540, 800];
        return (
          <ElementLabel
            key={`tag${element}${x}`}
            name={elementCountLabel(ELEMENT_WORDS[element], meanings.counts.companions[i] ?? 0)}
            meaning={meanings.companions[i] ?? ""}
            x={x}
            y={y + 124}
            color={tones(element).light}
            opacity={ease(t, 26 + i * 10, 12)}
          />
        );
      })}
      <Caption lines={scene.lines} frame={frame} sceneFrames={sceneFrames} fps={fps} />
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
  const { character, burden, season } = video;
  const palette = SEASON_PALETTES[season];
  const load = tones(burden);
  const advance = interpolate(t, [0, sceneFrames + intro], [0, 40]);
  const step = Math.abs(wave(t, 36));
  const cx = 680 + advance;
  const sx = 290 + advance;
  const cy = slopeY(cx) - step * 8;
  const sy = slopeY(sx);
  const ground: string[] = [];
  for (let x = -20; x <= 1100; x += 40) ground.push(`${x === -20 ? "M" : "L"} ${x} ${slopeY(x).toFixed(1)}`);
  return (
    <SceneLayout
      art={
        <>
          <Backdrop season={season} frame={t} mood={scene.mood} ground="none" particles={8} />
          <path
            d={`M -20 1060 C 300 1000 700 980 1100 1000 L 1100 1940 L -20 1940 Z`}
            fill={palette.hills[0]}
          />
          <path d={`${ground.join(" ")} L 1100 1940 L -20 1940 Z`} fill={palette.hills[2]} />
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
            <g transform={`translate(0 ${-30 - Math.abs(wave(t, 36, 9)) * 4})`}>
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
      <ElementLabel
        name={elementCountLabel(ELEMENT_WORDS[burden], video.meanings.counts.burden)}
        meaning={video.meanings.burden}
        note={video.meanings.burdenNote}
        x={sx}
        y={sy - 400}
        color={load.light}
        opacity={ease(t, 24, 12)}
      />
      <Caption lines={scene.lines} frame={frame} sceneFrames={sceneFrames} fps={fps} />
    </SceneLayout>
  );
}
