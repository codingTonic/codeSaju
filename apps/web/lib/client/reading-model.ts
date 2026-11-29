// 브라우저 계산(결정 P8): 저장한 입력으로 카드·안내·책 근거를 만든다. 서버로 보내지 않는다.
import {
  buildBookPlan,
  buildCards,
  buildNotices,
  type CardView,
  type Concern,
  type ConcernKind,
  computeReading,
  type FullReading,
  goodElement,
  type Notice,
} from "@paseo/content";
import { type ReadingRequestBody, validateReading } from "@paseo/contract";
import { type Element, elementWord } from "@paseo/saju-core";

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

function evidenceLines(reading: FullReading, cards: CardView[]): string[] {
  const { pillars, elementCounts } = reading.chart;
  const good = goodElement(reading);
  return [
    `네 기둥: 태어난 해 ${pillars.year.ganzhiKo} · 태어난 달 ${pillars.month.ganzhiKo} · 태어난 날 ${pillars.day.ganzhiKo} · 태어난 시각 ${pillars.hour?.ganzhiKo ?? "모름(빼고 계산)"}`,
    `겉으로 드러난 오행(다섯 가지 기운): ${ORDER.map((e) => `${elementWord(e)} ${elementCounts[e]}`).join(" · ")}`,
    `보태면 좋은 기운: ${elementWord(good.primary)}${good.secondary ? ` (상황에 따라 ${elementWord(good.secondary)})` : ""}`,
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
