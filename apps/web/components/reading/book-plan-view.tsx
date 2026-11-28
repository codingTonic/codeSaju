import { type BookPlan, totalLength } from "@/lib/book-plan";
import { SAFETY_NOTES } from "@/lib/concern";
import { AXIS_TOPICS } from "@/lib/words";

const range = ([min, max]: [number, number]) => `${min.toLocaleString()}~${max.toLocaleString()}`;

/** ③ 책형 계획: 장·분량·호출 묶음·JSON 칸·호출별 허용 숫자. */
export function BookPlanView({ plan }: { plan: BookPlan }) {
  let shown = 0;
  return (
    <div className="space-y-6">
      <p className="text-sm text-muted">
        기본편 약 {range(totalLength(plan.chapters, "basic"))}자 → "더 깊이 읽기" 심화편 약{" "}
        {range(totalLength(plan.chapters, "deep"))}자. 해요체, 명리 용어 첫 언급만 괄호 한자.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="text-muted">
            <tr>
              <th className="py-2 font-normal">편</th>
              <th className="py-2 font-normal">장</th>
              <th className="py-2 font-normal">분량(하한)</th>
              <th className="py-2 font-normal">호출</th>
              <th className="py-2 font-normal">JSON 칸(Q3·Q4)</th>
              <th className="py-2 font-normal">고정 안전 문장</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line align-top">
            {plan.chapters.map((chapter) => {
              const label = chapter.id === "intro" ? "서두" : `${++shown}장`;
              return (
                <tr key={chapter.id}>
                  <td className="py-2 text-muted">{chapter.part === "basic" ? "기본" : "심화"}</td>
                  <td className="py-2">
                    {label} · {chapter.title}
                    {chapter.guide.length > 0 && (
                      <ul className="mt-1 text-xs text-muted">
                        {chapter.guide.map((g) => (
                          <li key={g}>· {g}</li>
                        ))}
                      </ul>
                    )}
                  </td>
                  <td className="py-2">
                    {range(chapter.length)} ({chapter.floor.toLocaleString()})
                  </td>
                  <td className="py-2">{chapter.call}</td>
                  <td className="py-2 text-xs">{chapter.fields.join(" / ") || "—"}</td>
                  <td className="py-2 text-xs">
                    {chapter.safety.map((s) => SAFETY_NOTES[s]).join(" ") || "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="text-muted">
            <tr>
              <th className="py-2 font-normal">호출</th>
              <th className="py-2 font-normal">장</th>
              <th className="py-2 font-normal">분량</th>
              <th className="py-2 font-normal">고민 글</th>
              <th className="py-2 font-normal">허용 숫자(W07)</th>
              <th className="py-2 font-normal">넘겨받는 것</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line align-top">
            {plan.calls.map((call) => (
              <tr key={call.call}>
                <td className="py-2">
                  {call.call} · {call.part === "basic" ? "기본" : "심화"}
                </td>
                <td className="py-2">{call.chapters.join(", ")}</td>
                <td className="py-2">{range(call.length)}</td>
                <td className="py-2">{call.sendsConcernText ? "보냄(숫자도 허용)" : "—"}</td>
                <td className="py-2 text-xs">{call.allowedNumbers.join(" ")}</td>
                <td className="py-2 text-xs">{call.receives.join(" / ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs text-muted">6장 재료 · {plan.contrast.mode}</dt>
          <dd>
            {plan.contrast.hardship &&
              `고단: ${plan.contrast.hardship.ganZhiKo} ${plan.contrast.hardship.startYear}~${plan.contrast.hardship.endYear}년. `}
            {plan.contrast.peace &&
              `평안: ${plan.contrast.peace.ganZhiKo} ${plan.contrast.peace.startYear}~${plan.contrast.peace.endYear}년. `}
            {plan.contrast.missingLine}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted">7장 · {plan.newDecade.title}</dt>
          <dd>
            전환이 큰 해 {plan.newDecade.keyYears.join(" · ")} / 구간{" "}
            {plan.newDecade.segments.map((s) => `${s.from}~${s.to} ${s.toneGroup}`).join(", ")}
          </dd>
        </div>
        {plan.focusAxes.length > 0 && (
          <div>
            <dt className="text-xs text-muted">3장 초점(고민 종류 없음)</dt>
            <dd>{plan.focusAxes.map((a) => AXIS_TOPICS[a]).join(" · ")}</dd>
          </div>
        )}
        <div>
          <dt className="text-xs text-muted">근거 id (JSON enum)</dt>
          <dd className="text-xs">{plan.evidenceIds.join(" ")}</dd>
        </div>
      </dl>

      <div className="rounded-2xl border border-line bg-surface px-4 py-3 text-sm">
        {plan.offers.map((offer) => (
          <p key={offer} className="text-muted">
            {offer}
          </p>
        ))}
        <p className="mt-2">{plan.deepTeaser}</p>
        <button
          type="button"
          className="mt-3 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-on-accent"
        >
          더 깊이 읽기
        </button>
      </div>
    </div>
  );
}
