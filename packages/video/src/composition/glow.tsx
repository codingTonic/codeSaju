// 둥근 빛(Remotion 없이 그리는 SVG). 캐릭터 그림과 장면이 함께 쓴다. stage.tsx가 다시 내보낸다.
import { useId } from "react";

/** 가운데가 밝고 가장자리로 사라지는 둥근 빛(납작한 원판처럼 보이지 않게). */
export function Glow({
  cx,
  cy,
  r,
  color,
  opacity = 0.3,
}: {
  cx: number;
  cy: number;
  r: number;
  color: string;
  opacity?: number;
}) {
  const id = `glow${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <g>
      <defs>
        <radialGradient id={id} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={color} stopOpacity={opacity} />
          <stop offset="0.55" stopColor={color} stopOpacity={opacity * 0.45} />
          <stop offset="1" stopColor={color} stopOpacity={0} />
        </radialGradient>
      </defs>
      <circle cx={cx} cy={cy} r={r} fill={`url(#${id})`} />
    </g>
  );
}
