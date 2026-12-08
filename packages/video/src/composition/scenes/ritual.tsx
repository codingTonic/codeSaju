// 오늘의 작은 의식: 캡처용 핵심 정리 맺음 카드. 캐릭터 · 이름표(날씨+계절+캐릭터) · 사주 핵심 3요약(나의 결 · 채울 기운 ·
// 이번 달) · 맺음 자막(핵심 정리 + 오늘 행동 하나) · 서비스 이름 · AI 자막 표시를 한 장에 담는다.
// 마지막 RITUAL_FREEZE_SECONDS초는 움직이지 않는다(정지 화면을 캡처해 저장하기 좋게). 강조색(라임)은 서비스 이름에만.
import { Character } from "../characters/index.tsx";
import { RITUAL_LABELS, ritualMonthLabel, SERVICE_LABELS } from "../labels.ts";
import { CAPTION_BOX, fitFontSize, SAFE_AREA, TEXT_COLUMN } from "../layout.ts";
import { ease, pop } from "../motion.ts";
import { Backdrop, Glow } from "../stage.tsx";
import { CAPTION_EMPHASIS_COLORS, COLORS, ELEMENT_WORDS, FONT_FAMILY, tones } from "../theme.ts";
import { CAPTION_FADE_SECONDS, captionCues } from "../timeline.ts";
import { SceneLayout, type SceneProps } from "./common.tsx";

/** 맺음 카드가 세로 가운데에 놓이는 범위 */
export const RITUAL_CARD = { top: 248, bottom: SAFE_AREA.bottom - 24 } as const;

/** 맺음 장면 끝에서 멈추는 길이(초). @paseo/content RITUAL_FREEZE_SECONDS와 같은 값(테스트로 맞춘다 — 번들에 계산 엔진을 넣지 않으려고 따로 둔다). */
export const RITUAL_FREEZE_SECONDS = 3;

/** 맺음 장면 안에서 움직임이 멈추는 프레임(장면 본편 기준). 이 뒤로는 같은 그림이다. */
export function ritualFreezeFrame(sceneFrames: number, fps: number): number {
  return Math.max(0, sceneFrames - Math.round(RITUAL_FREEZE_SECONDS * fps));
}

function SummaryRow({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 20 }}>
      <span style={{ fontSize: 25, fontWeight: 500, color: COLORS.muted, whiteSpace: "nowrap" }}>
        {label}
      </span>
      <span
        style={{
          fontSize: fitFontSize(value, TEXT_COLUMN.width - 280, 30, 24),
          fontWeight: 700,
          color: color ?? COLORS.text,
          whiteSpace: "nowrap",
        }}
      >
        {value}
      </span>
    </div>
  );
}

export function RitualScene({ video, scene, frame, sceneFrames, intro, fps }: SceneProps) {
  // 끝 3초는 같은 프레임으로 그린다(캐릭터 눈 깜박임·배경 입자까지 멈춤).
  const still = Math.min(frame, ritualFreezeFrame(sceneFrames, fps));
  const t = still + intro;
  const { character } = video;
  const card = ease(t, 0, 18);
  const summaryIn = ease(t, 10, 16);
  const sign = pop(t, Math.round(fps * 1.1));
  const cues = captionCues(scene.lines, sceneFrames, fps);
  const fade = Math.round(CAPTION_FADE_SECONDS * fps);
  const inner = TEXT_COLUMN.width - 2 * 56;
  const fontSize = Math.min(
    ...scene.lines.map((line) => fitFontSize(line, inner, 44, CAPTION_BOX.minFontSize)),
    44,
  );
  const plateSize = fitFontSize(video.plateName, inner, 38, 28);
  const door = video.doors[0];
  const month = door ? ritualMonthLabel(door) : null;
  const glow = tones(character.element);
  const helpingAccent = CAPTION_EMPHASIS_COLORS[video.meeting];
  const helpingText = `${ELEMENT_WORDS[video.meeting]} · ${video.meanings.meeting}`;
  return (
    <SceneLayout
      season={video.season}
      mood={scene.mood}
      frame={t}
      art={<Backdrop season={video.season} frame={t} mood={scene.mood} particles={12} orb={false} />}
    >
      <div
        style={{
          position: "absolute",
          left: TEXT_COLUMN.left,
          width: TEXT_COLUMN.width,
          top: RITUAL_CARD.top,
          height: RITUAL_CARD.bottom - RITUAL_CARD.top,
          display: "flex",
          alignItems: "center",
        }}
      >
        <div
          style={{
            width: "100%",
            boxSizing: "border-box",
            padding: "32px 0 38px",
            borderRadius: 44,
            backgroundColor: "rgba(18, 20, 21, 0.94)",
            border: `2px solid ${COLORS.line}`,
            borderTop: `5px solid ${tones(video.meeting).base}`,
            boxShadow: "0 24px 64px rgba(0, 0, 0, 0.48)",
            fontFamily: FONT_FAMILY,
            color: COLORS.text,
            opacity: card,
            transform: `translateY(${(1 - card) * 30}px)`,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
          }}
        >
          <div
            style={{
              fontSize: 26,
              fontWeight: 700,
              letterSpacing: "0.06em",
              color: helpingAccent,
              whiteSpace: "nowrap",
            }}
          >
            {RITUAL_LABELS.heading}
          </div>
          <svg
            width={340}
            height={285}
            viewBox="0 0 340 285"
            role="img"
            aria-label={character.name}
            style={{ marginTop: 4, overflow: "visible" }}
          >
            <Glow cx={170} cy={155} r={145} color={glow.base} opacity={0.3} />
            <Character
              stemKo={character.stemKo}
              element={character.element}
              frame={t}
              x={170}
              y={266}
              scale={1.18}
              expression="soft"
            />
          </svg>
          {/* 이름표: 첫 장면 큰 글과 같은 '날씨+계절+캐릭터' */}
          <div style={{ marginTop: 6, fontSize: plateSize, fontWeight: 900, whiteSpace: "nowrap" }}>
            {video.plateName}
          </div>
          {/* 핵심 3요약: 나의 결 · 채울 기운 · 이번 달(계산값 고정) */}
          <div
            style={{
              marginTop: 22,
              width: "calc(100% - 76px)",
              boxSizing: "border-box",
              padding: "20px 28px",
              borderRadius: 26,
              backgroundColor: "rgba(5, 6, 6, 0.56)",
              border: `1.5px solid ${COLORS.line}`,
              display: "flex",
              flexDirection: "column",
              gap: 12,
              opacity: summaryIn,
              transform: `translateY(${(1 - summaryIn) * 14}px)`,
            }}
          >
            <SummaryRow label={RITUAL_LABELS.balance} value={video.nature.verdict} />
            <SummaryRow label={RITUAL_LABELS.helping} value={helpingText} color={helpingAccent} />
            {month ? <SummaryRow label={RITUAL_LABELS.month} value={month} /> : null}
          </div>
          {/* 마무리 자막(첫 줄: 핵심 정리, 둘째 줄: 오늘 행동 하나) */}
          <div
            style={{ marginTop: 28, display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}
          >
            {cues.map((cue, index) => {
              const shown = Math.min(ease(still, cue.enter, fade), 1);
              return (
                <div
                  key={cue.line}
                  style={{
                    fontSize,
                    fontWeight: index === 0 ? 700 : 500,
                    color: index === 0 ? COLORS.text : COLORS.muted,
                    lineHeight: 1.38,
                    whiteSpace: "nowrap",
                    opacity: shown,
                    transform: `translateY(${(1 - shown) * 12}px)`,
                  }}
                >
                  {cue.line}
                </div>
              );
            })}
          </div>
          {/* 서비스 이름(라임) · AI 생성물 표시(P6 자리 표시 문구 — 공개 전 법률 확인). 공개 주소는 배포 뒤 이름 아래에. */}
          <div
            style={{
              marginTop: 34,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 8,
              opacity: Math.min(1, sign),
              transform: `translateY(${(1 - Math.min(1, sign)) * 16}px)`,
            }}
          >
            <span
              style={{
                fontSize: 54,
                fontWeight: 900,
                letterSpacing: "0.04em",
                color: COLORS.accent,
                whiteSpace: "nowrap",
              }}
            >
              {SERVICE_LABELS.name}
            </span>
            <span style={{ width: 88, height: 6, borderRadius: 3, backgroundColor: COLORS.accent }} />
            <span
              style={{
                marginTop: 6,
                fontSize: 25,
                fontWeight: 500,
                color: COLORS.muted,
                whiteSpace: "nowrap",
              }}
            >
              {SERVICE_LABELS.aiNote}
            </span>
          </div>
        </div>
      </div>
    </SceneLayout>
  );
}
