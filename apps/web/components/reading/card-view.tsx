import type { CardView as Card } from "@paseo/content";
import type { Element } from "@paseo/saju-core";
import { CharacterArt } from "@paseo/video/character";
import { ElementBar } from "./element-bar";

/** ① 카드 한 장 (4:5, 공유 이미지 비율). 본문(해요체)과 배지·용어 풀이·근거(명사형)를 칸으로 나눈다. */
export function CardView({
  card,
  index,
  elementCounts,
  primary,
}: {
  card: Card;
  index: number;
  elementCounts: Record<Element, number>;
  primary?: boolean;
}) {
  return (
    // 화면에서는 내용 길이만큼만(휴대폰에서 빈 공간이 생기지 않게), 넓은 화면에서는 공유 그림과 같은 4:5. 저장 그림은 따로 4:5로 그린다.
    <article className="flex min-h-[280px] flex-col rounded-[28px] border border-line bg-surface p-5 sm:aspect-[4/5]">
      <p className="text-xs text-muted">
        {index + 1} · {card.title}
      </p>
      <h3 className="mt-3 text-[26px] leading-tight font-bold tracking-tight">{card.headline}</h3>
      <div className="mt-3 space-y-1.5 text-[15px] leading-relaxed">
        {card.body.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
      {card.figure && (
        // 카드 1의 캐릭터(영상과 같은 그림의 정지 화면). 저장 그림에도 같은 그림이 들어간다.
        <div className="mx-auto mt-4 w-40 sm:w-48">
          <CharacterArt stemKo={card.figure.stemKo} element={card.figure.element} name={card.figure.name} />
        </div>
      )}
      {card.key === "elements" && (
        <div className="mt-4">
          <ElementBar counts={elementCounts} />
        </div>
      )}
      {card.badges.length > 0 && (
        <ul className="mt-4 space-y-1.5 text-sm">
          {card.badges.map((badge) => (
            <li key={badge.label} className="flex items-center justify-between gap-2">
              <span className="text-muted">{badge.label}</span>
              <span className="rounded-full border border-line px-2.5 py-0.5 text-xs font-semibold">
                {badge.text}
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-auto space-y-1 pt-4">
        {card.terms.map((term) => (
          <p key={term.term} className="text-[11px] text-muted">
            <span className="font-semibold text-fg">{term.term}</span>: {term.meaning}
          </p>
        ))}
        {card.notes.map((note) => (
          <p key={note} className="text-[11px] text-muted">
            ※ {note}
          </p>
        ))}
        <div className="flex items-end justify-between gap-3">
          <p className="text-xs text-muted">근거 · {card.evidence}</p>
          {primary && (
            <button
              type="button"
              className="shrink-0 rounded-full bg-accent px-4 py-2.5 text-sm font-semibold text-on-accent"
            >
              영상 만들기
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
