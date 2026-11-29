// 오늘의 작은 의식: 맺음 카드(캐릭터 · 맺음 자막) + 서비스 이름과 AI 자막 표시(6단계 리뷰 V1 — MP4 안의 '카드 보기' 버튼은
// 눌리지 않았다). 강조색(라임)은 서비스 이름에만.
import { Character } from "../characters/index.tsx";
import { SERVICE_LABELS } from "../labels.ts";
import { CAPTION_BOX, fitFontSize, SAFE_AREA, TEXT_COLUMN } from "../layout.ts";
import { ease, pop } from "../motion.ts";
import { Backdrop, Glow } from "../stage.tsx";
import { COLORS, FONT_FAMILY, tones } from "../theme.ts";
import { CAPTION_FADE_SECONDS, captionCues } from "../timeline.ts";
import { SceneLayout, type SceneProps } from "./common.tsx";

/** 맺음 카드가 세로 가운데에 놓이는 범위 */
export const RITUAL_CARD = { top: 300, bottom: SAFE_AREA.bottom - 40 } as const;

export function RitualScene({ video, scene, frame, sceneFrames, intro, fps }: SceneProps) {
  const t = frame + intro;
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
            padding: "48px 0 64px",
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
          <svg width={460} height={430} viewBox="0 0 460 430" role="img" aria-label={character.name}>
            <Glow cx={230} cy={230} r={230} color={glow.base} opacity={0.3} />
            <Character
              stemKo={character.stemKo}
              element={character.element}
              frame={t}
              x={230}
              y={400}
              scale={1.6}
              expression="soft"
            />
          </svg>
          <div style={{ marginTop: 18, fontSize: 34, fontWeight: 500, color: COLORS.muted }}>
            {`${video.seasonLabel}의 ${character.name}`}
          </div>
          <div
            style={{ marginTop: 36, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}
          >
            {cues.map((cue) => {
              const shown = Math.min(ease(frame, cue.enter, fade), 1);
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
          {/* 서비스 이름(라임) · 한 줄 소개 · AI 생성물 표시(P6 자리 표시 문구 — 공개 전 법률 확인). 공개 주소는 배포 뒤 소개 줄 아래에. */}
          <div
            style={{
              marginTop: 64,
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
                marginTop: 10,
                fontSize: 32,
                fontWeight: 500,
                color: COLORS.text,
                whiteSpace: "nowrap",
              }}
            >
              {SERVICE_LABELS.tagline}
            </span>
            <span style={{ fontSize: 26, fontWeight: 500, color: COLORS.muted, whiteSpace: "nowrap" }}>
              {SERVICE_LABELS.aiNote}
            </span>
          </div>
        </div>
      </div>
    </SceneLayout>
  );
}
