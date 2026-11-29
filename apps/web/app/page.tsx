import Link from "next/link";
import { RevisitLink } from "@/components/site/revisit-link";
import { SiteFooter, SiteHeader } from "@/components/site/site-header";

const LAYERS = [
  {
    step: "1",
    title: "카드 5장",
    text: "생년월일을 넣으면 바로 나와요. 타고난 성향, 다섯 가지 기운(오행)의 많고 적음, 지금 지나는 10년 흐름, 다가오는 세 달을 한 장씩 보여 드려요.",
    meta: "바로 · 무료 · 내 기기에서 계산",
  },
  {
    step: "2",
    title: "1분 안쪽의 짧은 영상",
    text: "카드의 내용을 캐릭터와 그림, 자막으로 엮은 세로 영상이에요. 휴대폰에 저장해 둘 수 있어요.",
    meta: "원할 때만 · 만드는 데 몇 분",
  },
  {
    step: "3",
    title: "책처럼 읽는 긴 풀이",
    text: "고민을 적으면 그 고민부터 답해요. 기본편을 읽고 더 궁금하면 '더 깊이 읽기'로 이어 읽을 수 있어요.",
    meta: "원할 때만 · 한 편에 1분쯤 · 다 쓴 장부터 나와요",
  },
];

const PROMISES = [
  "카드는 이 기기(휴대폰·컴퓨터) 안에서 계산해요. 카드만 볼 때는 생년월일이 어디로도 보내지지 않아요.",
  "영상이나 책을 만들겠다고 고를 때만, 동의를 받은 뒤 생년월일을 서버로 보내요.",
  "서버에 보낸 정보는 24시간 뒤 저절로 지워져요. 그 전에도 '내 정보 지우기'로 바로 지울 수 있어요.",
  "영상이나 책을 만들면 이 기기에 24시간 동안 다시 보기 정보(생년월일 아님)를 저장해요. 탭을 닫아도 다시 볼 수 있어요.",
  "AI에는 계산 결과와 별명, 적어 준 고민만 보내요. 생년월일과 태어난 시각은 AI에 보내지 않아요.",
];

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-5">
        <section className="pt-12 pb-10" aria-labelledby="hero-title">
          <p className="text-sm text-muted">생년월일로 계산하는 사주</p>
          <h1 id="hero-title" className="mt-2 text-[28px] leading-tight font-bold tracking-tight sm:text-4xl">
            타고난 바탕과 지금의 흐름을
            <br />
            쉬운 말로 읽어 드려요
          </h1>
          <p className="mt-4 text-base leading-relaxed text-muted">
            사주는 태어난 해·달·날·시각을 여덟 글자로 바꿔, 그 사람이 가진 기운과 때마다 바뀌는 흐름을 읽는
            방법이에요. 어려운 말은 처음 나올 때 풀어서 보여 드려요.
          </p>
          <Link
            href="/start"
            className="mt-7 inline-flex min-h-12 items-center rounded-full bg-accent px-7 text-base font-semibold text-on-accent"
          >
            내 사주 보기
          </Link>
          <p className="mt-3 text-sm text-muted">입력은 1분이면 끝나요. 가입하지 않아도 돼요.</p>
          <RevisitLink className="mt-6" />
        </section>

        <section className="py-8" aria-labelledby="layers-title">
          <h2 id="layers-title" className="text-xl font-semibold">
            이렇게 보여 드려요
          </h2>
          <ol className="mt-5 space-y-3">
            {LAYERS.map((layer) => (
              <li key={layer.step} className="rounded-3xl border border-line bg-surface p-5">
                <p className="text-sm text-muted">{layer.step}단계</p>
                <h3 className="mt-1 text-lg font-semibold">{layer.title}</h3>
                <p className="mt-2 leading-relaxed">{layer.text}</p>
                <p className="mt-3 text-sm text-muted">{layer.meta}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="py-8" aria-labelledby="privacy-title">
          <h2 id="privacy-title" className="text-xl font-semibold">
            내 정보는 이렇게 다뤄요
          </h2>
          <ul className="mt-4 space-y-3">
            {PROMISES.map((promise) => (
              <li key={promise} className="flex gap-3 leading-relaxed">
                <span aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-fg" />
                <span>{promise}</span>
              </li>
            ))}
          </ul>
          <Link href="/privacy" className="mt-5 inline-block text-sm underline underline-offset-4">
            개인정보 처리방침 자세히 보기
          </Link>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
