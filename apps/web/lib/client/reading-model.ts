// 브라우저 계산(결정 P8): 저장한 입력으로 카드·안내·책 근거를 만든다. 서버로 보내지 않는다.
import {
  buildBookPlan,
  buildCards,
  buildNotices,
  type CardView,
  CLASSIC_WORDS,
  type Concern,
  type ConcernKind,
  computeReading,
  DAY_STEM_GLOSS,
  type FullReading,
  goodElement,
  type Notice,
  plainLuck,
  starGlosses,
  structureGloss,
} from "@paseo/content";
import { type ReadingRequestBody, validateReading } from "@paseo/contract";
import { type Element, elementWord, type WantedKey } from "@paseo/saju-core";

export interface BrowserReading {
  name: string;
  reading: FullReading;
  cards: CardView[];
  notices: Notice[];
  concern: { kind: ConcernKind; text: string | null } | null;
  /** "더 깊이 읽기" 위의 한 줄(design.md 5.9) */
  deepTeaser: string;
  /** 책 근거 칸 줄(쉬운 말) */
  evidence: string[];
  elementCounts: Record<Element, number>;
}

export type BrowserReadingResult = { ok: true; value: BrowserReading } | { ok: false; message: string };

const ORDER: Element[] = ["목", "화", "토", "금", "수"];

/**
 * 책 근거 칸 줄(쉬운 말, design.md 5.8). P21(외부 편집 평가·회의): 본문에서 뺀 고전 책 이름·별 이름과 풀이, 격 이름 풀이,
 * 본문이 말하는 10년 흐름(대운)의 시작 연도를 여기에 싣는다 — 어린 시절 10년처럼 본문이 짚는 시기를 독자가 계산에 이어 볼 수 있게.
 */
export function evidenceLines(reading: FullReading, cards: CardView[]): string[] {
  const { pillars, elementCounts } = reading.chart;
  const { dayMaster, synthesis, structure, encyclopedia, decades } = reading.story;
  const good = goodElement(reading);
  const lenses = (Object.keys(synthesis.wanted) as WantedKey[])
    .map(
      (key) => `${CLASSIC_WORDS[key]} ${synthesis.wanted[key].map(elementWord).join("·") || "뚜렷하지 않음"}`,
    )
    .join(" · ");
  const structureNote = structureGloss(structure.name);
  const stars = starGlosses(encyclopedia.stars.map((s) => s.name));
  const dayGloss = DAY_STEM_GLOSS[dayMaster.stemKo];
  return [
    `네 기둥: 태어난 해 ${pillars.year.ganzhiKo} · 태어난 달 ${pillars.month.ganzhiKo} · 태어난 날 ${pillars.day.ganzhiKo} · 태어난 시각 ${pillars.hour?.ganzhiKo ?? "모름(빼고 계산)"}`,
    `타고난 날: ${dayMaster.stemKo}${dayMaster.element}${dayGloss ? ` — ${dayGloss}` : ""}`,
    `겉으로 드러난 오행(다섯 가지 기운): ${ORDER.map((e) => `${elementWord(e)} ${elementCounts[e]}`).join(" · ")}`,
    `보태면 좋은 기운: ${elementWord(good.primary)}${good.secondary ? ` (상황에 따라 ${elementWord(good.secondary)})` : ""}`,
    "다섯 고전으로 보는 법: 연해자평(바탕 — 타고난 날을 중심으로 한 힘의 짜임) · 적천수(힘의 균형) · 궁통보감(계절의 온도) · 자평진전(타고난 틀) · 삼명통회(별, 보조 근거)",
    `세 가지 보는 법이 찾는 기운: ${lenses}`,
    `타고난 틀(자평진전): ${structure.name}${structureNote ? ` — ${structureNote}` : ""}`,
    ...(stars.length > 0
      ? [
          `별(삼명통회, 보조 근거 — 이것만으로 결론 내지 않아요): ${stars.map(([name, gloss]) => `${name}(${gloss})`).join(" · ")}`,
        ]
      : []),
    ...decades.map(
      (d) =>
        `10년 흐름(대운) ${d.startYear}년부터, 한국식 나이 ${d.startAge}세부터: ${plainLuck(reading, d.ganZhi).tone}${d.when === "now" ? " — 지금 지나는 10년" : ""}`,
    ),
    ...cards.map((card) => `${card.title}: ${card.evidence}`),
  ];
}

export function buildBrowserReading(input: ReadingRequestBody, today: string): BrowserReadingResult {
  const checked = validateReading(input, { today, requireConsent: false });
  if (!checked.ok) return { ok: false, message: checked.message };
  const { name, birth, concern: valid } = checked.value;
  const concern: Concern = valid ? { kind: valid.kind, hasText: valid.text !== null } : null;
  const reading = computeReading(birth, today);
  const cards = buildCards(reading, concern);
  return {
    ok: true,
    value: {
      name,
      reading,
      cards,
      notices: buildNotices(reading),
      concern: valid,
      deepTeaser: buildBookPlan(reading, concern).deepTeaser,
      evidence: evidenceLines(reading, cards),
      elementCounts: reading.chart.elementCounts,
    },
  };
}

/** 보관 끝 시각을 한국 시각으로("11월 30일 오후 3:20"). */
export function formatExpiry(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

/** 다시 보기 기한을 한국 시각으로 짧게: "오늘 15:20" · "내일 09:05"(그 밖의 날은 formatExpiry). */
export function formatRevisitUntil(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const kst = (d: Date) => new Date(d.getTime() + 9 * 3600_000);
  const day = (d: Date) => kst(d).toISOString().slice(0, 10);
  const time = kst(date).toISOString().slice(11, 16);
  const tomorrow = new Date(now.getTime() + 24 * 3600_000);
  if (day(date) === day(now)) return `오늘 ${time}`;
  if (day(date) === day(tomorrow)) return `내일 ${time}`;
  return formatExpiry(iso);
}
