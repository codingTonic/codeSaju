// 오늘의 작은 의식: 캡처용 맺음 카드(P20 — 얇게). 카드에는 캐릭터 · 이름표(날씨+계절+캐릭터) · 이번 달 날짜와 할 일(달마다 할 일 장면의
// 첫 문) · 맺음 자막(오늘 행동 하나) · 서비스 이름 · AI 자막 표시만 둔다. 띠·대운 연도·돕는 기운 요약·공유 권유는 넣지 않는다.
// 마지막 RITUAL_FREEZE_SECONDS초는 움직이지 않는다(정지 화면을 캡처해 저장하기 좋게). 강조색(라임)은 서비스 이름에만.
import { Character } from "../characters/index.tsx";
import { ritualMonthLabel, SERVICE_LABELS } from "../labels.ts";
import { CAPTION_BOX, fitFontSize, SAFE_AREA, TEXT_COLUMN } from "../layout.ts";
import { ease, pop } from "../motion.ts";
import { Backdrop, Glow } from "../stage.tsx";
import { COLORS, FONT_FAMILY, tones } from "../theme.ts";
import { CAPTION_FADE_SECONDS, captionCues } from "../timeline.ts";
import { SceneLayout, type SceneProps } from "./common.tsx";

/** 맺음 카드가 세로 가운데에 놓이는 범위 */
export const RITUAL_CARD = { top: 260, bottom: SAFE_AREA.bottom - 30 } as const;

/** 맺음 장면 끝에서 멈추는 길이(초). @paseo/content RITUAL_FREEZE_SECONDS와 같은 값(테스트로 맞춘다 — 번들에 계산 엔진을 넣지 않으려고 따로 둔다). */
export const RITUAL_FREEZE_SECONDS = 3;

/** 맺음 장면 안에서 움직임이 멈추는 프레임(장면 본편 기준). 이 뒤로는 같은 그림이다. */
export function ritualFreezeFrame(sceneFrames: number, fps: number): number {
  return Math.max(0, sceneFrames - Math.round(RITUAL_FREEZE_SECONDS * fps));
}

export function RitualScene({ video, scene, frame, sceneFrames, intro, fps }: SceneProps) {
  // 끝 3초는 같은 프레임으로 그린다(캐릭터 눈 깜박임·배경 입자까지 멈춤).
  const still = Math.min(frame, ritualFreezeFrame(sceneFrames, fps));
  const t = still + intro;
  const { character } = video;
  const card = ease(t, 0, 18);
  const sign = pop(t, Math.round(fps * 1.1));
  const cues = captionCues(scene.lines, sceneFrames, fps);
  const fade = Math.round(CAPTION_FADE_SECONDS * fps);
  const inner = TEXT_COLUMN.width - 2 * 56;
  const fontSize = Math.min(
    ...scene.lines.map((line) => fitFontSize(line, inner, 50, CAPTION_BOX.minFontSize)),
    50,
  );
  const plateSize = fitFontSize(video.plateName, inner, 40, 30);
  const door = video.doors[0];
  const month = door ? ritualMonthLabel(door) : null;
  const glow = tones(character.element);
  return (
    <SceneLayout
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
            padding: "40px 0 52px",
            borderRadius: 44,
            backgroundColor: COLORS.surface,
            border: `2px solid ${COLORS.line}`,
            fontFamily: FONT_FAMILY,
            color: COLORS.text,
            opacity: card,
            transform: `translateY(${(1 - card) * 30}px)`,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
          }}
        >
          <svg width={420} height={380} viewBox="0 0 420 380" role="img" aria-label={character.name}>
            <Glow cx={210} cy={210} r={210} color={glow.base} opacity={0.3} />
            <Character
              stemKo={character.stemKo}
              element={character.element}
              frame={t}
              x={210}
              y={355}
              scale={1.45}
              expression="soft"
            />
          </svg>
          {/* 이름표: 첫 장면 큰 글과 같은 '날씨+계절+캐릭터' */}
          <div style={{ marginTop: 14, fontSize: plateSize, fontWeight: 700, whiteSpace: "nowrap" }}>
            {video.plateName}
          </div>
          {/* 이번 달 날짜와 할 일(달마다 할 일 장면의 첫 문) */}
          {month ? (
            <div
              style={{
                marginTop: 22,
                padding: "8px 28px",
                borderRadius: 999,
                border: `2px solid ${COLORS.line}`,
                fontSize: fitFontSize(month, inner - 60, 36, 28),
                fontWeight: 700,
                color: COLORS.muted,
                whiteSpace: "nowrap",
              }}
            >
              {month}
            </div>
          ) : null}
          <div
            style={{ marginTop: 34, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}
          >
            {cues.map((cue) => {
              const shown = Math.min(ease(still, cue.enter, fade), 1);
              return (
                <div
                  key={cue.line}
                  style={{
                    fontSize,
                    fontWeight: 700,
                    lineHeight: 1.4,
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
              marginTop: 52,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 10,
              opacity: Math.min(1, sign),
              transform: `translateY(${(1 - Math.min(1, sign)) * 16}px)`,
            }}
          >
            <span
              style={{
                fontSize: 64,
                fontWeight: 900,
                letterSpacing: "0.04em",
                color: COLORS.accent,
                whiteSpace: "nowrap",
              }}
            >
              {SERVICE_LABELS.name}
            </span>
            <span style={{ width: 96, height: 6, borderRadius: 3, backgroundColor: COLORS.accent }} />
            <span
              style={{
                marginTop: 8,
                fontSize: 28,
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
