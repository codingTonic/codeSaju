// 오늘의 작은 의식: 맺음 카드(캐릭터 · 맺음 자막) + '카드 보기' 버튼. 강조색(라임)은 버튼에만.
import { Character } from "../characters/index.tsx";
import { STATIC_LABELS } from "../labels.ts";
import { CAPTION_BOX, fitFontSize, SAFE_AREA, TEXT_COLUMN } from "../layout.ts";
import { ease, pop, wave } from "../motion.ts";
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
  const button = pop(t, Math.round(fps * 1.1));
  const pulse = 1 + Math.max(0, wave(t, 50)) * 0.025;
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
          <div
            style={{
              marginTop: 72,
              padding: "26px 84px",
              borderRadius: 999,
              backgroundColor: COLORS.accent,
              color: COLORS.onAccent,
              fontSize: 46,
              fontWeight: 900,
              letterSpacing: "-0.01em",
              whiteSpace: "nowrap",
              opacity: Math.min(1, button),
              transform: `scale(${(0.8 + 0.2 * button) * pulse})`,
            }}
          >
            {STATIC_LABELS.cta}
          </div>
        </div>
      </div>
    </SceneLayout>
  );
}
