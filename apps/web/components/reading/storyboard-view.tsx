import type { Storyboard } from "@/lib/storyboard";

/** ② 숏폼 장면 계획. 자막 재료(AI로 감)와 도움 카드(화면이 그림)를 나눠 보여 준다. */
export function StoryboardView({ board }: { board: Storyboard }) {
  return (
    <div className="space-y-5">
      <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {board.scenes.map((scene, index) => (
          <li key={scene.id} className="flex flex-col rounded-2xl border border-line bg-surface p-3">
            <p className="text-[11px] text-muted">
              {index + 1} · {scene.seconds}초 · 음악 {scene.mood}
            </p>
            <p className="mt-1 font-semibold">{scene.name}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">그림 · {scene.visual}</p>
            <div className="mt-2 rounded-xl bg-bg px-2.5 py-2 text-xs leading-relaxed">
              <p className="text-[11px] text-muted">자막 재료 (AI로 보냄)</p>
              <ul className="mt-1 list-inside list-disc">
                {scene.material.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
            {scene.id === "meeting" && board.helpCard && (
              <div className="mt-2 rounded-xl border border-dashed border-line px-2.5 py-2 text-xs leading-relaxed">
                <p className="text-[11px] text-muted">도움 카드 (화면이 겹쳐 그림 · AI로 보내지 않음)</p>
                <p className="mt-1">
                  {board.helpCard.word} 기운 · {board.helpCard.zodiac.join("·")}띠
                </p>
                <p>{board.helpCard.months}</p>
                <p>{board.helpCard.years.join(" · ")}년생</p>
              </div>
            )}
            <p className="mt-auto pt-2 text-[11px] text-muted">
              자막{" "}
              {scene.caption.lines[0] === scene.caption.lines[1]
                ? scene.caption.lines[0]
                : `${scene.caption.lines[0]}~${scene.caption.lines[1]}`}
              줄 · 장면 {scene.caption.maxChars}자 이하 · 줄당 {scene.caption.lineChars[0]}~
              {scene.caption.lineChars[1]}자
              {scene.caption.mustInclude.length > 0 && ` · 꼭 넣기: ${scene.caption.mustInclude.join("·")}`}
            </p>
          </li>
        ))}
      </ol>
      <dl className="grid gap-2 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs text-muted">자막에 써도 되는 연도</dt>
          <dd>{board.captionYears.join(" · ")}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">길이</dt>
          <dd>
            장면 {board.scenes.length}개 + 전환 {board.transitionSeconds}초 × {board.scenes.length - 1} ={" "}
            {board.totalSeconds}초 (상한 60초)
          </dd>
        </div>
        {board.concernRule && (
          <div className="sm:col-span-2">
            <dt className="text-xs text-muted">고민 장면 규칙</dt>
            <dd>{board.concernRule}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}
