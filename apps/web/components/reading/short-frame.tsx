/** ② 숏폼 한 장면의 색·자막 배치 시안. 실제 장면은 5단계(Remotion)에서 그린다. */
export function ShortFrame({ badge, caption }: { badge: string; caption: string }) {
  return (
    <div className="relative aspect-[9/16] overflow-hidden rounded-[28px] border border-line bg-surface">
      <div className="absolute inset-x-0 top-[18%] mx-auto size-36 rounded-full bg-el-wood opacity-25" />
      <div className="absolute inset-x-0 top-[30%] mx-auto h-24 w-2.5 rounded-full bg-el-wood" />
      <div className="absolute inset-x-0 top-[26%] mx-auto size-10 translate-x-6 rounded-full bg-el-fire opacity-80" />
      <span className="absolute top-4 left-4 rounded-full border border-line bg-bg px-3 py-1 text-[11px] font-semibold">
        {badge}
      </span>
      <p className="absolute right-3 bottom-8 left-3 rounded-2xl bg-bg/85 px-4 py-3 text-center text-[15px] leading-6 backdrop-blur">
        {caption}
      </p>
    </div>
  );
}
