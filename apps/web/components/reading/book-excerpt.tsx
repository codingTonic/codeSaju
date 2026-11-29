/** ③ 책형 본문 시안: 해요체, 명리 용어 첫 언급만 괄호 한자(결정 P1·P2). */
export function BookExcerpt() {
  return (
    <article className="rounded-[28px] border border-line bg-surface px-5 py-6">
      <p className="text-xs text-muted">1장</p>
      <h3 className="mt-1 font-serif text-xl font-semibold">마음에 걸린 질문</h3>
      <div className="mt-4 space-y-4 font-serif text-[16px] leading-[1.9]">
        <p>
          지금 고민은 "언제 움직일까"보다 "무엇을 지킬까"에 가까워 보여요. 타고난 바탕은 봄볕 아래 낮게 퍼지는
          풀꽃에 가깝고, 곁의 기운과 어울릴 때 힘이 나요.
        </p>
        <p>
          정관(正官), 곧 바른 규칙의 기운을 먼저 세워 두면 결정이 한결 가벼워져요. 이번 달에는 하나만 정해
          보세요. 마음이 급해질 때는 하루를 미루는 것을 멈출 조건으로 두세요.
        </p>
      </div>
      <aside className="mt-5 rounded-2xl border border-line px-4 py-3 text-sm">
        <p className="text-xs text-muted">근거</p>
        <p className="mt-1">태어난 달 묘 · 타고난 날 을목 · 보태면 좋은 기운 쇠</p>
      </aside>
    </article>
  );
}
