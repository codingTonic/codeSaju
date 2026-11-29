// 모든 캐릭터가 함께 쓰는 얼굴: 두 눈(깜빡임) · 입 · 볼. 표정은 셋만 둔다.
import { eyeOpen } from "../motion.ts";
import { COLORS } from "../theme.ts";

export type Expression = "smile" | "calm" | "soft";

export interface FaceProps {
  x?: number;
  y?: number;
  scale?: number;
  frame: number;
  seed?: number;
  expression?: Expression;
  /** 볼 색(바탕이 붉은 캐릭터는 조금 더 진하게) */
  blush?: string;
  /** 눈길 방향(-1 왼쪽 ~ 1 오른쪽) */
  look?: number;
}

export function Face({
  x = 0,
  y = 0,
  scale = 1,
  frame,
  seed = 0,
  expression = "smile",
  blush = "#E08A70",
  look = 0,
}: FaceProps) {
  const open = eyeOpen(frame, seed);
  const shift = look * 4;
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <ellipse cx={-27} cy={11} rx={8} ry={5} fill={blush} opacity={0.42} />
      <ellipse cx={27} cy={11} rx={8} ry={5} fill={blush} opacity={0.42} />
      {expression === "soft" ? (
        <g stroke={COLORS.ink} strokeWidth={4} strokeLinecap="round" fill="none">
          <path d="M -22 1 Q -16 -6 -10 1" />
          <path d="M 10 1 Q 16 -6 22 1" />
        </g>
      ) : (
        <g>
          {[-16, 16].map((cx) => (
            <g key={cx}>
              <ellipse cx={cx + shift} cy={0} rx={6.5} ry={Math.max(0.8, 8.5 * open)} fill={COLORS.ink} />
              {open > 0.5 ? <circle cx={cx + shift + 2.2} cy={-3} r={2.1} fill={COLORS.text} /> : null}
            </g>
          ))}
        </g>
      )}
      {expression === "calm" ? (
        <path
          d="M -7 15 Q 0 18 7 15"
          stroke={COLORS.ink}
          strokeWidth={3.6}
          strokeLinecap="round"
          fill="none"
        />
      ) : (
        <path
          d="M -9 12 Q 0 21 9 12"
          stroke={COLORS.ink}
          strokeWidth={3.8}
          strokeLinecap="round"
          fill="none"
        />
      )}
    </g>
  );
}
