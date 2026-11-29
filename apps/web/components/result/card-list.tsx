"use client";

import type { CardView as Card } from "@paseo/content";
import type { Element } from "@paseo/saju-core";
import { useId, useState } from "react";
import { CardView } from "@/components/reading/card-view";
import { cardImageText, drawCardImage, shareOrDownload } from "@/lib/client/card-image";

function CardShareButton({
  card,
  index,
  nickname,
  elementCounts,
}: {
  card: Card;
  index: number;
  nickname: string | null;
  elementCounts: Record<Element, number>;
}) {
  const [status, setStatus] = useState<"idle" | "busy" | "saved" | "shared" | "failed">("idle");

  async function save() {
    setStatus("busy");
    try {
      const blob = await drawCardImage(
        cardImageText(card, index, nickname),
        card.key === "elements" ? elementCounts : null,
      );
      setStatus(await shareOrDownload(blob, `saju-card-${index + 1}.png`, card.title));
    } catch {
      setStatus("failed");
    }
  }

  const message = {
    idle: "",
    busy: "그림을 만드는 중이에요.",
    saved: "그림 파일로 저장했어요.",
    shared: "",
    failed: "그림을 만들지 못했어요. 다시 눌러 주세요.",
  }[status];

  return (
    <div className="mt-2 flex items-center justify-between gap-3 px-1">
      <p className="text-sm text-muted" aria-live="polite">
        {message}
      </p>
      <button
        type="button"
        onClick={save}
        disabled={status === "busy"}
        className="min-h-11 shrink-0 rounded-full border border-line px-4 text-sm font-semibold disabled:opacity-60"
      >
        <span className="sr-only">{index + 1}번 카드 </span>그림으로 저장
      </button>
    </div>
  );
}

/** 카드 5장과 카드마다 '그림으로 저장'. 그림에는 생년월일·시각·고민 글이 들어가지 않는다. */
export function CardList({
  cards,
  name,
  elementCounts,
}: {
  cards: Card[];
  name: string;
  elementCounts: Record<Element, number>;
}) {
  const [withName, setWithName] = useState(false);
  const optionId = useId();
  return (
    <section aria-labelledby="cards-title">
      <h2 id="cards-title" className="text-xl font-semibold">
        카드 5장
      </h2>
      <p className="mt-1 text-sm text-muted">
        카드마다 그림으로 저장할 수 있어요. 그림에는 생년월일과 태어난 시각, 고민 글이 들어가지 않아요.
      </p>
      <label htmlFor={optionId} className="mt-2 flex min-h-11 cursor-pointer items-center gap-2 text-sm">
        <input
          id={optionId}
          type="checkbox"
          className="size-5 accent-current"
          checked={withName}
          onChange={(e) => setWithName(e.target.checked)}
        />
        저장하는 그림에 별명 넣기
      </label>
      {/* 카드는 공유 그림 비율(4:5)이라 넓은 화면에서는 두 장씩, 한 장 폭은 휴대폰 크기 안팎으로 둔다. */}
      <ol className="mt-5 grid gap-6 sm:grid-cols-2">
        {cards.map((card, index) => (
          <li key={card.key}>
            <CardView card={card} index={index} elementCounts={elementCounts} />
            <CardShareButton
              card={card}
              index={index}
              nickname={withName ? name : null}
              elementCounts={elementCounts}
            />
          </li>
        ))}
      </ol>
    </section>
  );
}
