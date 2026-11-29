// 모든 캐릭터가 함께 쓰는 얼굴: 두 눈(깜빡임) · 입 · 볼. 표정은 넷:
// smile(기본) · calm · soft(감은 눈) · strained(무거운 짐 장면 — 처진 눈썹, 가늘어진 눈, 떨리는 작은 입, 땀방울).
// strained는 intensity(0~1)만큼 든다: 장면이 시작되고 천천히 표정이 들도록 장면이 값을 올린다. 깜빡임은 그대로다.
import { eyeOpen, wave } from "../motion.ts";
import { COLORS } from "../theme.ts";

export type Expression = "smile" | "calm" | "soft" | "strained";

export const EXPRESSIONS: readonly Expression[] = ["smile", "calm", "soft", "strained"];

export interface FaceProps {
  x?: number;
  y?: number;
  scale?: number;
  frame: number;
  seed?: number;
  expression?: Expression;
  /** 표정이 든 정도(0~1). strained에서만 쓴다(0이면 smile과 같다). 기본 1 */
  intensity?: number;
  /** 볼 색(바탕이 붉은 캐릭터는 조금 더 진하게) */
  blush?: string;
  /** 눈길 방향(-1 왼쪽 ~ 1 오른쪽) */
  look?: number;
}

const SMILE_MOUTH = "M -9 12 Q 0 21 9 12";
const SWEAT_FILL = "#D6EEFF";

/** 떨리는 작은 입: 짧은 물결선(프레임마다 조금씩 출렁인다). */
function wobblyMouth(frame: number, seed: number): string {
  const lift = wave(frame, 9, seed) * 1.6;
  return `M -10 ${16 + lift} q 2.5 -4 5 0 q 2.5 4 5 0 q 2.5 -4 5 0 q 2.5 4 5 0`;
}

/** 안쪽 끝이 올라간 눈썹(힘들어하는 얼굴). k = 표정이 든 정도. */
function StrainBrows({ k, frame, seed }: { k: number; frame: number; seed: number }) {
  const twitch = wave(frame, 14, seed) * 0.8;
  const inner = -19 - 6 * k + twitch;
  const outer = -15 + 2 * k;
  return (
    <g stroke={COLORS.ink} strokeWidth={4.2} strokeLinecap="round" fill="none" opacity={Math.min(1, k * 1.6)}>
      <path d={`M -25 ${outer} Q -18 ${(outer + inner) / 2 - 1} -9 ${inner}`} />
      <path d={`M 25 ${outer} Q 18 ${(outer + inner) / 2 - 1} 9 ${inner}`} />
    </g>
  );
}

/** 이마 옆 땀방울: 천천히 맺혔다 조금 흘러내린다. */
function SweatDrop({ k, frame, seed }: { k: number; frame: number; seed: number }) {
  const period = 72;
  const local = (((frame + seed * 11) % period) + period) % period;
  const slide = (local / period) * 7;
  const fade = local > period - 10 ? (period - local) / 10 : 1;
  return (
    <g transform={`translate(40 ${-24 + slide}) scale(${1.05 + 0.25 * k})`} opacity={k * fade}>
      <path
        d="M 0 -11 C 3 -5 7 0 7 4 C 7 8 4 11 0 11 C -4 11 -7 8 -7 4 C -7 0 -3 -5 0 -11 Z"
        fill={SWEAT_FILL}
        stroke={COLORS.ink}
        strokeWidth={2.6}
        strokeLinejoin="round"
      />
      <circle cx={-2.4} cy={3} r={1.6} fill={COLORS.text} />
    </g>
  );
}

export function Face({
  x = 0,
  y = 0,
  scale = 1,
  frame,
  seed = 0,
  expression = "smile",
  intensity = 1,
  blush = "#E08A70",
  look = 0,
}: FaceProps) {
  const open = eyeOpen(frame, seed);
  const shift = look * 4;
  const k = expression === "strained" ? Math.min(1, Math.max(0, intensity)) : 0;
  // 힘을 주면 눈이 조금 가늘어진다(깜빡임은 그 위에 그대로).
  const squint = 1 - 0.32 * k;
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <ellipse cx={-27} cy={11} rx={8} ry={5} fill={blush} opacity={0.42 + 0.12 * k} />
      <ellipse cx={27} cy={11} rx={8} ry={5} fill={blush} opacity={0.42 + 0.12 * k} />
      {expression === "soft" ? (
        <g stroke={COLORS.ink} strokeWidth={4} strokeLinecap="round" fill="none">
          <path d="M -22 1 Q -16 -6 -10 1" />
          <path d="M 10 1 Q 16 -6 22 1" />
        </g>
      ) : (
        <g>
          {[-16, 16].map((cx) => (
            <g key={cx}>
              <ellipse
                cx={cx + shift}
                cy={k * 1.5}
                rx={6.5}
                ry={Math.max(0.8, 8.5 * open * squint)}
                fill={COLORS.ink}
              />
              {open > 0.5 ? (
                <circle cx={cx + shift + 2.2} cy={-3 + k * 2.5} r={2.1 - 0.4 * k} fill={COLORS.text} />
              ) : null}
            </g>
          ))}
        </g>
      )}
      {k > 0 ? <StrainBrows k={k} frame={frame} seed={seed} /> : null}
      {expression === "calm" ? (
        <path
          d="M -7 15 Q 0 18 7 15"
          stroke={COLORS.ink}
          strokeWidth={3.6}
          strokeLinecap="round"
          fill="none"
        />
      ) : (
        <>
          {k < 1 ? (
            <path
              d={SMILE_MOUTH}
              stroke={COLORS.ink}
              strokeWidth={3.8}
              strokeLinecap="round"
              fill="none"
              opacity={1 - k}
            />
          ) : null}
          {k > 0 ? (
            <path
              d={wobblyMouth(frame, seed)}
              stroke={COLORS.ink}
              strokeWidth={3.6}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
              opacity={k}
            />
          ) : null}
        </>
      )}
      {k > 0 ? <SweatDrop k={k} frame={frame} seed={seed} /> : null}
    </g>
  );
}
