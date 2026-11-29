// ① 카드 5장: AI 없이 계산값과 고정 문장만으로 만든다. docs/content/design.md 2장.
// 문장은 해요체, 한자 0자, 점수·등급·확신하는 말 없음. test/cards.test.ts가 정답 입력 전체로 검사한다.
import { attachParticle, type Element, type ForceVerdict } from "@paseo/saju-core";
import { CONCERN_LABELS, type Concern } from "./concern";
import { type GoodElement, goodElement, nowDecade, surfaceElements, windowFacts } from "./facts";
import { TIME_UNKNOWN_NOTE, UNCERTAIN_SEASON_NOTE } from "./notices";
import type { FullReading } from "./reading";
import { DIRECTIONS, temperamentLine } from "./temperament";
import {
  andWords,
  DECADE_GLOSS,
  decadeSpan,
  elementMeaning,
  elementWord,
  isIt,
  joinWords,
  monthDay,
  SOLAR_TERM_GLOSS,
  TONE_BADGES,
  TONE_WORDS,
  windowLabel,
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
  /** 카드 5의 구간 줄: 날짜 먼저, 절기 이름은 괄호 속 보조("11월 7일부터 (입동)") + 행동 배지(명사형) */
  badges: { label: string; text: string }[];
  /** 작은 글씨 안내(시간 모름·절입일 등) */
  notes: string[];
  /** 용어 풀이(이 카드에 처음 나온 명리 낱말과 쉬운 뜻, 명사형). 화면은 "대운: 10년마다 바뀌는 큰 운의 흐름"처럼 그린다 */
  terms: { term: string; meaning: string }[];
  /** 근거 줄(쉬운 말, 명사형) */
  evidence: string;
  /**
   * 카드 1의 캐릭터 그림(6단계 리뷰 U2 — 영상에만 있던 캐릭터 열 종을 카드와 저장 그림에도). 그림은 @paseo/video의
   * 프레임 없는 캐릭터(CharacterArt)가 그린다. 다른 카드와 배역이 없을 때는 null.
   */
  figure: { stemKo: string; element: Element; name: string } | null;
}

export const CARD_COUNT = 5;

const COUNT_WORDS: Record<number, string> = { 1: "한", 2: "두", 3: "세" };

const SCOPE_WORDS: Record<FullReading["story"]["scope"], string> = {
  "여덟 글자 기준": "여덟 글자 기준",
  "시주를 뺀 여섯 글자 기준": "시각을 뺀 여섯 글자 기준",
};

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

/**
 * 카드 3 아래쪽: 좋은 기운 + 그 기운의 생활 뜻(6단계 리뷰 C10 — 영상에만 있던 elementMeaning) + (렌즈가 엇갈리면) 보조 기운 한 줄.
 * 숏폼 나를 돕는 기운과 같은 값.
 */
function goodLines(good: GoodElement, dayElement: Element): string[] {
  const word = elementWord(good.primary);
  const lines = [
    `보태면 좋은 기운은 ${isIt(word)}.`,
    `${word} 기운은 생활에서 ${isIt(elementMeaning(dayElement, good.primary).short)}.`,
  ];
  if (good.secondary) lines.push(`상황에 따라 ${elementWord(good.secondary)} 기운도 도움이 돼요.`);
  return lines;
}

function characterCard(reading: FullReading): CardView {
  const { chart, story, luck, cast } = reading;
  const dm = story.dayMaster;
  const temperament = temperamentLine(dm.stemKo, luck.summaryPick.strong);
  // 첫 문장은 캐릭터 이름을 먼저, 일간 이름은 괄호로(6단계 리뷰 C10 — '을목'이 풀이보다 먼저 나왔다).
  const who = cast ? `${cast.character}(${dm.stemKo}${dm.element})` : `${dm.stemKo}${dm.element}`;
  return {
    key: "character",
    title: "나의 캐릭터",
    headline: cast?.character ?? dm.label,
    body: [`${story.season.label}에 태어난 ${isIt(who)}.`, ...(temperament ? [temperament] : [])],
    badges: [],
    notes: chart.timeKnown ? [] : [TIME_UNKNOWN_NOTE],
    terms: [
      {
        term: `${dm.stemKo}${dm.element}`,
        meaning: `태어난 날을 나타내는 글자 '${dm.stemKo}', 그 기운은 ${elementWord(dm.element)}`,
      },
    ],
    evidence: `타고난 날 ${dm.stemKo}${dm.element} · 태어난 달 ${chart.pillars.month.ganzhiKo}`,
    figure: cast ? { stemKo: cast.stemKo, element: cast.element, name: cast.character } : null,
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
    body.push(`${joinWords(words(surface.hiddenOnly))} 기운은 겉엔 없지만 글자 속에 숨어 있어요.`);
  }
  return {
    key: "elements",
    title: "오행 지도",
    headline,
    body,
    badges: [],
    notes: surface.estimated ? [UNCERTAIN_SEASON_NOTE] : [],
    terms: [{ term: "오행", meaning: "나무·불·흙·쇠·물, 다섯 가지 기운" }],
    evidence: `${SCOPE_WORDS[reading.story.scope]} · 겉으로 드러난 글자 수`,
    figure: null,
  };
}

function balanceCard(reading: FullReading): CardView {
  const { force } = reading.story;
  const good = goodElement(reading);
  return {
    key: "balance",
    title: "힘의 균형",
    headline: BALANCE_HEADLINES[force.verdict],
    body: goodLines(good, reading.story.dayMaster.element),
    badges: [],
    notes: [],
    terms: [],
    figure: null,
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
    body: [direction.line, ...goodLines(good, reading.story.dayMaster.element)],
    badges: [],
    notes: [],
    terms: [],
    figure: null,
    evidence: `지금 10년 흐름 · ${GOOD_BASIS[good.basis]}`,
  };
}

function decadeCard(reading: FullReading): CardView {
  const now = nowDecade(reading);
  // '열 해'는 쓰지 않는다(일반 독자가 몰랐다 — 5단계 피드백). '10년'으로 쓰고 대운은 용어 칸에서 푼다.
  // 큰 글씨는 흐름 말, 간지 이름(임오 대운)은 근거 줄로(6단계 리뷰 C10 — 가장 큰 글씨가 뜻 없는 낱말이었다).
  const base = {
    key: "decade" as const,
    badges: [],
    notes: [],
    terms: [{ term: "대운", meaning: DECADE_GLOSS }],
    figure: null,
  };
  if (now.kind === "now") {
    const { decade, next } = now;
    return {
      ...base,
      title: "지금의 10년 흐름",
      headline: TONE_WORDS[decade.toneKey],
      body: [
        `${decade.startYear}년부터 이어지는 10년 흐름(대운)이에요.`,
        `이 10년은 ${isIt(TONE_BADGES[decade.toneKey])}.`,
        next
          ? `${yearMonth(next.transitionDate)}에 다음 10년 흐름으로 바뀌어요.`
          : "이번 10년이 계산된 마지막 큰 흐름이에요.",
      ],
      evidence: `대운 ${decade.ganZhiKo} · ${decadeSpan(decade.startYear)}`,
    };
  }
  if (now.kind === "first") {
    const { decade } = now;
    return {
      ...base,
      title: "첫 10년 흐름",
      headline: TONE_WORDS[decade.toneKey],
      body: [
        `첫 큰 흐름(대운)은 ${yearMonth(decade.transitionDate)}에 시작해요.`,
        `시작하는 10년은 ${isIt(TONE_BADGES[decade.toneKey])}.`,
      ],
      evidence: `첫 대운 ${decade.ganZhiKo} · ${decadeSpan(decade.startYear)}`,
    };
  }
  return {
    ...base,
    title: "지금의 10년 흐름",
    headline: "긴 흐름의 뒤편",
    body: [
      "10년마다 바뀌는 큰 흐름(대운)을 열한 번 모두 지나온 시기예요.",
      "지금은 해마다 바뀌는 흐름을 함께 살펴봐요.",
    ],
    evidence: "대운 계산 범위를 지난 시기",
  };
}

function monthsCard(reading: FullReading): CardView {
  const windows = windowFacts(reading);
  const first = windows[0];
  const count = COUNT_WORDS[windows.length] ?? "세";
  // 날짜를 먼저, 절기 이름은 괄호 속 보조로(일반 독자는 절기 이름을 몰랐다 — 5단계 피드백).
  return {
    key: "months",
    title: `다가오는 ${count} 달`,
    headline: first ? `${monthDay(first.startDate)}부터 ${count} 달` : "다가오는 달",
    body: first ? ["날짜마다 한 달씩 흐름이 바뀌어요."] : ["다가오는 달의 흐름을 계산하지 못했어요."],
    badges: windows.map((w) => ({ label: windowLabel(w), text: TONE_BADGES[w.toneKey] })),
    notes: [],
    terms: first ? [{ term: "절기", meaning: `${SOLAR_TERM_GLOSS}(날짜 옆 괄호 속 이름)` }] : [],
    evidence: `달마다 바뀌는 기운 ${windows.map((w) => w.ganZhiKo).join(" · ")}`,
    figure: null,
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
