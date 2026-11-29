import type { SampleReading } from "@/lib/sample-reading";
import { ElementBar } from "./element-bar";

/** ① 카드: AI 없이 계산값만으로 바로 보여 주고 공유하는 한 장. */
export function ReadingCard({ reading }: { reading: SampleReading }) {
  return (
    <article className="rounded-[28px] border border-line bg-surface p-5">
      <p className="text-xs text-muted">
        {reading.name} 님의 타고난 날 · {reading.dayMaster}
      </p>
      <h3 className="mt-1 text-[40px] leading-none font-bold tracking-tight">{reading.character}</h3>
      <p className="mt-2 text-sm text-muted">{reading.season}에 태어난 바탕이에요.</p>
      <div className="mt-5">
        <p className="mb-2 text-xs text-muted">보이는 오행</p>
        <ElementBar counts={reading.elementCounts} />
      </div>
      <div className="mt-5 flex items-end justify-between gap-3">
        <div>
          <p className="text-xs text-muted">보태면 좋은 기운</p>
          <p className="text-2xl font-semibold">{reading.usefulWord}</p>
          <p className="text-xs text-muted">근거 글자 · {reading.evidenceGlyph}</p>
        </div>
        <button
          type="button"
          className="shrink-0 rounded-full bg-accent px-5 py-3 text-sm font-semibold text-on-accent"
        >
          내 사주 보기
        </button>
      </div>
    </article>
  );
}
