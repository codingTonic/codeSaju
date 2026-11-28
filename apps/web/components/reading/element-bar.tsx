import type { Element } from "@paseo/saju-core";

const ORDER: Element[] = ["목", "화", "토", "금", "수"];
const WORD: Record<Element, string> = { 목: "나무", 화: "불", 토: "흙", 금: "쇠", 수: "물" };
const COLOR: Record<Element, string> = {
  목: "bg-el-wood",
  화: "bg-el-fire",
  토: "bg-el-earth",
  금: "bg-el-metal",
  수: "bg-el-water",
};

export function ElementBar({ counts }: { counts: Record<Element, number> }) {
  const total = ORDER.reduce((sum, e) => sum + counts[e], 0);
  return (
    <div>
      <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full" aria-hidden>
        {ORDER.filter((e) => counts[e] > 0).map((e) => (
          <span key={e} className={COLOR[e]} style={{ width: `${(counts[e] / total) * 100}%` }} />
        ))}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
        {ORDER.map((e) => (
          <li key={e} className="flex items-center gap-1">
            <span className={`size-2 rounded-full ${COLOR[e]}`} aria-hidden />
            {WORD[e]} {counts[e]}
          </li>
        ))}
      </ul>
    </div>
  );
}
