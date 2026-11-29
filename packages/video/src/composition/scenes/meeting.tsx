// 나를 돕는 기운: 좋은 기운이 날아와 캐릭터 곁에 머물고, 그 아래 기운 이름과 생활의 뜻을 작게 그린다(P15).
// 도움 카드(띠·달·해)는 있으면 늘 자막과 따로 화면이 그린다.
// 짐 기운이 곧 나를 돕는 기운이면(6단계 리뷰 C3) 앞 장면의 짐 자루가 캐릭터의 발판이 된다 — '그 무게가 힘이 될 때'.
import type { HelpCard as HelpCardData } from "@paseo/content";
import type { ReactNode } from "react";
import { interpolate } from "remotion";
import { Character } from "../characters/index.tsx";
import { helpCardTitle, STATIC_LABELS } from "../labels.ts";
import { HEADER_TOP, TEXT_COLUMN } from "../layout.ts";
import { ease, settle, wave } from "../motion.ts";
import { ElementSprite } from "../sprites.tsx";
import { Backdrop, BottomFade, Glow, GROUND_Y } from "../stage.tsx";
import { Caption, ElementLabel, SceneHeader } from "../text.tsx";
import { COLORS, ELEMENT_WORDS, FONT_FAMILY, tones } from "../theme.ts";
import { SceneLayout, type SceneProps } from "./common.tsx";
import { Sack } from "./opening.tsx";

/** 발판 자루의 가로·세로 배율, 캐릭터를 올리는 높이, 도움 카드와 겹치지 않게 줄이는 캐릭터 배율 */
export const PEDESTAL = { width: 1, height: 0.65, lift: 110, shrink: 0.82 } as const;

export const HELP_CARD_TOP = HEADER_TOP + 72;

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    // 라벨을 위에, 값을 아래에 둔다: 라벨이 "이런 해에 태어난 사람"처럼 길어도 뜻이 바로 읽히게(쉬운 말 원칙).
    <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <span style={{ fontSize: 26, fontWeight: 500, color: COLORS.muted }}>{label}</span>
      <div
        style={{ display: "flex", flexWrap: "wrap", columnGap: 18, rowGap: 4, fontSize: 36, fontWeight: 700 }}
      >
        {children}
      </div>
    </div>
  );
}

export function HelpCard({ card, frame }: { card: HelpCardData; frame: number }) {
  const shown = settle(frame, 18);
  const t = tones(card.element);
  return (
    <div
      style={{
        position: "absolute",
        left: TEXT_COLUMN.left,
        width: TEXT_COLUMN.width,
        top: HELP_CARD_TOP,
        boxSizing: "border-box",
        padding: "28px 40px 30px",
        borderRadius: 34,
        backgroundColor: COLORS.surface,
        border: `2px solid ${COLORS.line}`,
        borderTop: `6px solid ${t.base}`,
        fontFamily: FONT_FAMILY,
        color: COLORS.text,
        wordBreak: "keep-all",
        opacity: Math.min(1, shown * 1.2),
        transform: `translateY(${(1 - shown) * -30}px)`,
        display: "flex",
        flexDirection: "column",
        gap: 12,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 20, marginBottom: 4 }}>
        <svg width={64} height={64} viewBox="-60 -60 120 120" role="img" aria-label={card.word}>
          <ElementSprite element={card.element} frame={frame} x={0} y={0} scale={1} glow={0.2} seed={9} />
        </svg>
        <span style={{ fontSize: 42, fontWeight: 700, color: t.light }}>{helpCardTitle(card.word)}</span>
      </div>
      {/* '이런 사람' 줄은 늘, 띠·달·해는 도우미 계산이 있을 때만(이전에 저장된 영상 재료에는 person이 없을 수 있다) */}
      {card.person ? (
        <Row label={STATIC_LABELS.person}>
          <span>{card.person}</span>
        </Row>
      ) : null}
      {card.zodiac.length > 0 ? (
        <Row label={STATIC_LABELS.zodiac}>
          <span>{card.zodiac.join(" · ")}</span>
        </Row>
      ) : null}
      {card.months ? (
        <Row label={STATIC_LABELS.months}>
          <span>{card.months}</span>
        </Row>
      ) : null}
      {card.years.length > 0 ? (
        <Row label={STATIC_LABELS.years}>
          {card.years.map((year, index) => (
            <span key={year} style={{ fontVariantNumeric: "tabular-nums" }}>
              {year}
              {index < card.years.length - 1 ? (
                <span style={{ color: COLORS.muted, marginLeft: 18 }}>·</span>
              ) : null}
            </span>
          ))}
        </Row>
      ) : null}
    </div>
  );
}

export function MeetingScene({ video, scene, frame, sceneFrames, intro, fps }: SceneProps) {
  const t = frame + intro;
  const { character, meeting, helpCard } = video;
  const hasCard = helpCard !== null;
  const pedestal = video.meanings.burdenIsMeeting;
  // 도움 카드가 다섯 줄(이런 사람·띠·달·해)까지 늘어나 캐릭터·기운 그림을 조금 작게, 아래로 둔다.
  const scale = (hasCard ? 1.5 : 2.2) * (pedestal ? PEDESTAL.shrink : 1);
  const lift = pedestal ? PEDESTAL.lift : 0;
  const cx = hasCard ? 500 : 480;
  const arrive = settle(t, 6, fps);
  const glowing = ease(t, 30, 40);
  const startX = 1180;
  const startY = hasCard ? 880 : 520;
  const restX = hasCard ? 820 : 820;
  const restY = hasCard ? 1010 : 720;
  const sx = interpolate(arrive, [0, 1], [startX, restX]) + wave(t, 70) * 10 * arrive;
  const sy = interpolate(arrive, [0, 1], [startY, restY]) + wave(t, 56, 10) * 14 * arrive;
  const glow = tones(meeting);
  return (
    <SceneLayout
      art={
        <>
          <Backdrop season={video.season} frame={t} mood={scene.mood} particles={12} orb={!hasCard} />
          <Glow
            cx={cx}
            cy={GROUND_Y - lift - 100 * scale}
            r={170 * scale}
            color={glow.base}
            opacity={0.4 * glowing}
          />
          <circle
            cx={cx}
            cy={GROUND_Y - lift - 100 * scale}
            r={125 * scale + wave(t, 50) * 6}
            fill="none"
            stroke={glow.light}
            strokeWidth={3}
            strokeDasharray="2 16"
            strokeLinecap="round"
            opacity={0.55 * glowing}
          />
          {[0.25, 0.5, 0.75].map((lag) => (
            <circle
              key={lag}
              cx={interpolate(Math.max(0, arrive - lag * 0.3), [0, 1], [startX, restX])}
              cy={interpolate(Math.max(0, arrive - lag * 0.3), [0, 1], [startY, restY])}
              r={10 * (1 - lag)}
              fill={glow.light}
              opacity={(1 - arrive) * 0.8}
            />
          ))}
          {pedestal ? (
            <g transform={`translate(${cx} ${GROUND_Y + 18}) scale(${PEDESTAL.width} ${PEDESTAL.height})`}>
              <Sack element={video.burden} frame={t} />
            </g>
          ) : null}
          <Character
            stemKo={character.stemKo}
            element={character.element}
            frame={t}
            x={cx}
            y={GROUND_Y + 10 - lift}
            scale={scale}
            look={0.7 * arrive}
          />
          <ElementSprite element={meeting} frame={t} x={sx} y={sy} scale={1.6} glow={0.22} seed={7} />
          <BottomFade />
        </>
      }
    >
      <SceneHeader title={scene.name} frame={t} />
      {helpCard ? <HelpCard card={helpCard} frame={t} /> : null}
      <ElementLabel
        name={ELEMENT_WORDS[meeting]}
        meaning={video.meanings.meeting}
        x={restX}
        y={restY + 130}
        color={glow.light}
        opacity={ease(t, 28, 12)}
      />
      <Caption lines={scene.lines} frame={frame} sceneFrames={sceneFrames} fps={fps} />
    </SceneLayout>
  );
}
