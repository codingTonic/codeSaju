// ① 카드 5장: AI 없이 계산값과 고정 문장만으로 만든다. docs/content/design.md 2장.
// 문장은 해요체, 한자 0자, 점수·등급·확신하는 말 없음. test/cards.test.ts가 정답 입력 전체로 검사한다.
import { attachParticle, type ForceVerdict } from "@paseo/saju-core";
import { CONCERN_LABELS, type Concern } from "./concern";
import { type GoodElement, goodElement, nowDecade, surfaceElements, windowFacts } from "./facts";
import type { FullReading } from "./sample-reading";
import { DIRECTIONS, temperamentLine } from "./temperament";
import {
  andWords,
  elementWord,
  isIt,
  joinWords,
  monthDay,
  TONE_BADGES,
  TONE_WORDS,
  yearMonth,
} from "./words";

export type CardKey = "character" | "elements" | "balance" | "direction" | "decade" | "months";

export interface CardView {
  key: CardKey;
  title: string;
  /** 큰 글씨(명사형 허용) */
  headline: string;
  /** 본문 문장(해요체, '요.'로 끝남) */
  body: string[];
  /** 카드 5의 절기 배지(명사형) */
  badges: { label: string; text: string }[];
  /** 작은 글씨 안내(시간 모름·절입일 등) */
  notes: string[];
  /** 근거 줄(쉬운 말, 명사형) */
  evidence: string;
}

export const CARD_COUNT = 5;

const COUNT_WORDS: Record<number, string> = { 1: "한", 2: "두", 3: "세" };

const BALANCE_HEADLINES: Record<ForceVerdict, string> = {
  "매우 강한 신강": "스스로 서는 힘이 아주 큰 편이에요",
  신강: "스스로 서는 힘이 큰 편이에요",
  "중화에 가까운 신강": "안팎의 힘이 비교적 고른 편이에요",
  "중화에 가까운 신약": "안팎의 힘이 비교적 고른 편이에요",
  신약: "곁의 힘을 받아 크는 편이에요",
  "매우 약한 신약": "곁의 힘을 많이 받아 크는 편이에요",
};

const GOOD_BASIS: Record<GoodElement["basis"], string> = {
  three: "세 가지 보는 법이 함께 가리킨 기운",
  two: "두 가지 보는 법이 함께 가리킨 기운",
  balance: "힘의 균형으로 고른 기운",
};

/** 카드 3 아래쪽: 좋은 기운 + (렌즈가 엇갈리면) 보조 기운 한 줄. 숏폼 만나는 기운과 같은 값. */
function goodLines(good: GoodElement): string[] {
  const lines = [`보태면 좋은 기운은 ${isIt(elementWord(good.primary))}.`];
  if (good.secondary) lines.push(`상황에 따라 ${elementWord(good.secondary)} 기운도 도움이 돼요.`);
  return lines;
}

function characterCard(reading: FullReading): CardView {
  const { chart, story, luck, cast } = reading;
  const dm = story.dayMaster;
  const temperament = temperamentLine(dm.stemKo, luck.summaryPick.strong);
  return {
    key: "character",
    title: "나의 캐릭터",
    headline: cast?.character ?? dm.label,
    body: [
      `${story.season.label}에 태어난 ${isIt(dm.stemKo + dm.element)}.`,
      ...(temperament ? [temperament] : []),
    ],
    badges: [],
    notes: chart.timeKnown ? [] : ["태어난 시각을 몰라 시주를 빼고 계산했어요."],
    evidence: `타고난 날 ${dm.stemKo}${dm.element} · 태어난 달 ${chart.pillars.month.ganzhiKo}`,
  };
}

function elementsCard(reading: FullReading): CardView {
  const surface = surfaceElements(reading);
  const words = (list: readonly (keyof typeof surface.counts)[]) => list.map(elementWord);
  let headline: string;
  if (surface.allEqual) headline = "다섯 기운이 고르게 있어요";
  else if (surface.tops.length === 1)
    headline = `${attachParticle(words(surface.tops)[0] ?? "", "이", "가")} 가장 많아요`;
  else if (surface.tops.length === 2)
    headline = `${attachParticle(andWords(words(surface.tops)), "이", "가")} 많아요`;
  else headline = `${joinWords(words(surface.tops))} 기운이 비슷하게 많아요`;

  const body: string[] = [];
  if (surface.absent.length === 0 && surface.hiddenOnly.length === 0)
    body.push("다섯 기운이 모두 겉에 있어요.");
  if (surface.absent.length > 0) body.push(`${joinWords(words(surface.absent))} 기운은 비어 있어요.`);
  if (surface.hiddenOnly.length > 0) {
    body.push(`${joinWords(words(surface.hiddenOnly))} 기운은 겉엔 없지만 속(지장간)에 있어요.`);
  }
  return {
    key: "elements",
    title: "오행 지도",
    headline,
    body,
    badges: [],
    notes: surface.estimated ? ["절기가 바뀌는 날에 태어나 해·달 기운은 달라질 수 있어요."] : [],
    evidence: `${reading.story.scope} · 겉으로 드러난 글자 수`,
  };
}

function balanceCard(reading: FullReading): CardView {
  const { force } = reading.story;
  const good = goodElement(reading);
  return {
    key: "balance",
    title: "힘의 균형",
    headline: BALANCE_HEADLINES[force.verdict],
    body: goodLines(good),
    badges: [],
    notes: [],
    evidence: [
      force.deukryeong ? "계절의 힘 얻음" : "계절의 힘 약함",
      force.deukji ? "내 자리의 뿌리 있음" : "내 자리의 뿌리 약함",
      force.deukse ? "주변의 힘 얻음" : "주변의 힘 약함",
    ].join(" · "),
  };
}

function directionCard(reading: FullReading, kind: NonNullable<Concern>["kind"]): CardView {
  const direction = DIRECTIONS[kind][reading.luck.summaryPick.toneGroup];
  const good = goodElement(reading);
  return {
    key: "direction",
    title: `${CONCERN_LABELS[kind]} 고민의 방향`,
    headline: direction.headline,
    body: [direction.line, ...goodLines(good)],
    badges: [],
    notes: [],
    evidence: `지금 열 해의 흐름 · ${GOOD_BASIS[good.basis]}`,
  };
}

function decadeCard(reading: FullReading): CardView {
  const now = nowDecade(reading);
  const base = { key: "decade" as const, badges: [], notes: [] };
  if (now.kind === "now") {
    const { decade, next } = now;
    return {
      ...base,
      title: "지금의 열 해",
      headline: `${decade.ganZhiKo} 대운`,
      body: [
        `${decade.startYear}년부터 ${decade.endYear}년까지, ${isIt(TONE_WORDS[decade.toneKey])}.`,
        next
          ? `${yearMonth(next.transitionDate)}에 다음 열 해로 바뀌어요.`
          : "이번 열 해가 계산된 마지막 큰 흐름이에요.",
      ],
      evidence: `대운 ${decade.ganZhiKo} · ${decade.startYear}~${decade.endYear}년`,
    };
  }
  if (now.kind === "first") {
    const { decade } = now;
    return {
      ...base,
      title: "첫 열 해",
      headline: `${decade.ganZhiKo} 대운`,
      body: [
        `첫 큰 흐름은 ${yearMonth(decade.transitionDate)}에 시작해요.`,
        `시작하는 열 해는 ${isIt(TONE_WORDS[decade.toneKey])}.`,
      ],
      evidence: `첫 대운 ${decade.ganZhiKo} · ${decade.startYear}~${decade.endYear}년`,
    };
  }
  return {
    ...base,
    title: "지금의 열 해",
    headline: "긴 흐름의 뒤편",
    body: ["열한 번의 큰 흐름을 모두 지나온 시기예요.", "지금은 해마다 바뀌는 흐름을 함께 살펴봐요."],
    evidence: "대운 계산 범위를 지난 시기",
  };
}

function monthsCard(reading: FullReading): CardView {
  const windows = windowFacts(reading);
  const first = windows[0];
  return {
    key: "months",
    title: "이번 절기부터 세 달",
    headline: first ? `${first.name}부터 ${COUNT_WORDS[windows.length] ?? "세"} 절기` : "다가오는 절기",
    body: first
      ? [`${monthDay(first.startDate)} ${first.name}부터 이어지는 흐름이에요.`]
      : ["다가오는 절기를 계산하지 못했어요."],
    badges: windows.map((w) => ({
      label: `${w.name} ${monthDay(w.startDate)}~`,
      text: TONE_BADGES[w.toneKey],
    })),
    notes: [],
    evidence: `달마다 바뀌는 기운 ${windows.map((w) => w.ganZhiKo).join(" · ")}`,
  };
}

/** 언제나 5장. 카드 3은 고민 종류가 있으면 '고민의 방향', 없으면 '힘의 균형'. */
export function buildCards(reading: FullReading, concern: Concern = null): CardView[] {
  return [
    characterCard(reading),
    elementsCard(reading),
    concern ? directionCard(reading, concern.kind) : balanceCard(reading),
    decadeCard(reading),
    monthsCard(reading),
  ];
}
