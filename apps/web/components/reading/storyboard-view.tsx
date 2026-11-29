import { monthDay, type SceneId, type Storyboard } from "@paseo/content";

const ELEMENT_NAMES: Record<string, string> = { 목: "나무", 화: "불", 토: "흙", 금: "쇠", 수: "물" };

/** 장면 위에 화면이 그리는 고정 글(AI로 보내지 않음): 큰 글, 다섯 기운 줄, 짐 글판, 고민 배지, 대운 칸, 문마다 날짜·할 일. */
function drawnLines(board: Storyboard, id: SceneId): string[] {
  const { meanings, decade, nature } = board;
  switch (id) {
    case "hook":
      return [`큰 글: ${board.plateName}`, ...(board.concernLabel ? [`작은 칩: ${board.concernLabel}`] : [])];
    case "nature":
      return [
        nature.verdict,
        nature.useLine,
        nature.rows
          .map((r) => `${ELEMENT_NAMES[r.element]} ${r.count}${r.meaning ? `(${r.meaning})` : ""}`)
          .join(" · "),
      ];
    case "burden":
      return [`짐 기운 아래: ${meanings.burden} (겉 글자 ${meanings.burdenCount}개, 보따리 크기)`];
    case "concern":
      return board.concernBadge ? [`배지: ${board.concernBadge.label} · ${board.concernBadge.text}`] : [];
    case "meeting":
      return [`돕는 기운 아래: ${meanings.meeting}`];
    case "decade":
      return [
        "10년마다 바뀌는 큰 운의 흐름",
        decade.cells
          .map((cell) =>
            cell.role === "past"
              ? "지나온 대운(흐리게)"
              : cell.role === "next"
                ? `다음 대운 · ${cell.startYear}년부터`
                : `지금${decade.years ? ` · ${decade.years[0]}~${decade.years[1]}년` : ""}`,
          )
          .join(" → "),
      ];
    case "months":
      return board.doors.map((d) => `${monthDay(d.startDate)} · ${d.action} (${d.name})`);
    case "ritual":
      return [
        `이름표: ${board.plateName}`,
        ...(board.doors[0] ? [`${monthDay(board.doors[0].startDate)}부터 · ${board.doors[0].action}`] : []),
      ];
    default:
      return [];
  }
}

/** ② 숏폼 장면 계획. 자막 재료(AI로 감)와 화면 고정 글·도움 카드(화면이 그림)를 나눠 보여 준다. */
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
            {drawnLines(board, scene.id).length > 0 && (
              <div className="mt-2 rounded-xl border border-dashed border-line px-2.5 py-2 text-xs leading-relaxed">
                <p className="text-[11px] text-muted">화면 고정 글 (AI로 보내지 않음)</p>
                {drawnLines(board, scene.id).map((line) => (
                  <p key={line} className="mt-1">
                    {line}
                  </p>
                ))}
              </div>
            )}
            {scene.id === "meeting" && board.helpCard && (
              <div className="mt-2 rounded-xl border border-dashed border-line px-2.5 py-2 text-xs leading-relaxed">
                <p className="text-[11px] text-muted">도움 카드 (화면이 겹쳐 그림 · AI로 보내지 않음)</p>
                <p className="mt-1">{board.helpCard.word} 기운</p>
                <p>{board.helpCard.person}</p>
                <p>{board.helpCard.months}</p>
                {board.helpCard.zodiac.length > 0 && <p>{board.helpCard.zodiac.join("·")}띠</p>}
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
              {scene.caption.decade === "required" && " · 꼭 넣기: 대운"}
            </p>
          </li>
        ))}
      </ol>
      <dl className="grid gap-2 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs text-muted">자막 숫자</dt>
          <dd>쓰지 않음 (연도·날짜는 화면이 그림) · '대운'은 지금의 대운 장면에만</dd>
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
