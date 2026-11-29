import type { Notice } from "@paseo/content";

/** 결과 맨 위 계산 안내(시각 보정·시각 모름·절기 경계 등, design.md 1.4). */
export function NoticeList({ notices }: { notices: Notice[] }) {
  if (notices.length === 0) return null;
  return (
    <section aria-labelledby="notice-title" className="rounded-3xl border border-line bg-surface px-5 py-4">
      <h2 id="notice-title" className="text-sm font-semibold">
        계산할 때 이렇게 했어요
      </h2>
      <ul className="mt-2 space-y-1.5 text-[15px] leading-relaxed">
        {notices.map((notice) => (
          <li key={notice.id} className="flex gap-2">
            <span aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-muted" />
            <span>{notice.text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
