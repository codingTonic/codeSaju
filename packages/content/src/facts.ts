// 세 층이 같은 말을 하도록 한곳에서 고르는 값. docs/content/design.md 1장 "층 공통 값".
// 카드·숏폼·책은 이 함수들만 거쳐 '좋은 기운', '지금의 10년', '오행 지도', '세 절기'를 읽는다.
import type { Element, ToneKey } from "@paseo/saju-core";
import type { FullReading } from "./reading";
import { ELEMENT_ORDER, ganzhiKo } from "./words";

// ── 좋은 기운 (H4) ──────────────────────────────────────────────

export type GoodBasis = "three" | "two" | "balance";

export interface GoodElement {
  /** 모든 층의 '좋은 기운'. cast.meeting과 같은 규칙: 렌즈 합의(crossing.agree[0]) 먼저, 없으면 억부 용신 */
  primary: Element;
  basis: GoodBasis;
  /** crossing.kind가 conflict·apart일 때만, 상황에 따라 도움이 되는 다른 기운 */
  secondary: Element | null;
}

export function goodElement({ story }: Pick<FullReading, "story">): GoodElement {
  const { crossing, force, season, synthesis } = story;
  const agreed = crossing.agree[0];
  const primary = agreed ?? force.useful.element;
  const basis: GoodBasis = agreed === undefined ? "balance" : synthesis.allThree.length > 0 ? "three" : "two";
  let candidates: (Element | undefined)[] = [];
  if (crossing.kind === "conflict") {
    candidates = [crossing.conflict?.element, force.useful.element, season.primaryElement];
  } else if (crossing.kind === "apart") {
    candidates = [season.primaryElement, ...synthesis.wanted["자평진전 격국"]];
  }
  const secondary = candidates.find((e): e is Element => e !== undefined && e !== primary) ?? null;
  return { primary, basis, secondary };
}

/** 세 렌즈(보는 법). 독자 말은 plain.ts LENS_WORDS. */
export type LensKey = "force" | "season" | "structure";

export const LENS_ORDER: readonly LensKey[] = ["force", "season", "structure"];

const WANTED_KEY: Record<LensKey, keyof FullReading["story"]["synthesis"]["wanted"]> = {
  force: "적천수 억부",
  season: "궁통보감 조후",
  structure: "자평진전 격국",
};

/** 오행 하나를 세 렌즈가 어떻게 보는가(계산값 그대로 — 글은 이 사실만 옮긴다). */
export interface ElementStance {
  element: Element;
  /** 이 오행을 찾는 렌즈(synthesis.wanted) */
  wantedBy: LensKey[];
  /** 힘의 균형(억부)이 덜어 낼 오행인가(기신·구신) */
  avoidedByForce: boolean;
}

export interface GoodFacts extends GoodElement {
  /** 좋은 기운 · 상황에 따라 돕는 기운 · 부딪히는 오행의 렌즈별 사실(겹치면 한 번, 이 순서) */
  stances: ElementStance[];
  /** 좋은 기운을 힘의 균형은 덜어 낼 쪽으로 보는가(정답 데이터 약 13%) — 이때 글은 조건으로만 말한다 */
  primaryAvoided: boolean;
}

/** 오행 하나의 렌즈별 사실. */
export function elementStance({ story }: Pick<FullReading, "story">, element: Element): ElementStance {
  const { synthesis, force } = story;
  return {
    element,
    wantedBy: LENS_ORDER.filter((lens) => synthesis.wanted[WANTED_KEY[lens]].includes(element)),
    avoidedByForce: force.roles.기신.element === element || force.roles.구신.element === element,
  };
}

/**
 * 좋은 기운(선정 규칙은 goodElement 그대로 — 02b 정답 대조)과, 그 기운을 두고 렌즈들이 실제로 무엇을 말하는지.
 * 글 재료는 이 사실만으로 "어느 보는 법이 어느 기운을 언제 찾는지"를 말한다(6단계 리뷰 C1 — 재료가 같은 기운을 두고
 * 서로 다른 말을 해서 AI가 귀속을 지어냈다).
 */
export function goodFacts(reading: Pick<FullReading, "story">): GoodFacts {
  const good = goodElement(reading);
  const conflict = reading.story.crossing.conflict?.element;
  const elements = [good.primary, good.secondary, conflict].filter(
    (e, i, all): e is Element => e !== null && e !== undefined && all.indexOf(e) === i,
  );
  const stances = elements.map((element) => elementStance(reading, element));
  return { ...good, stances, primaryAvoided: stances[0]?.avoidedByForce ?? false };
}

// ── 기준일(오늘) ────────────────────────────────────────────────

export interface ReferenceFacts {
  /** "YYYY-MM-DD" */
  date: string;
  /** 달력 연도(사주의 해는 입춘에 바뀌지만 독자는 달력 해로 읽는다) */
  year: number;
  month: number;
  day: number;
  /** 12월 31일까지 남은 날(오늘 포함) */
  daysLeftInYear: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function utcDay(iso: string): number {
  return Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
}

/** 두 날짜 사이 날 수(to - from). */
export function daysBetween(from: string, to: string): number {
  return Math.round((utcDay(to) - utcDay(from)) / DAY_MS);
}

export function referenceFacts({ story }: Pick<FullReading, "story">): ReferenceFacts {
  const date = story.referenceDate.slice(0, 10);
  const year = Number(date.slice(0, 4));
  return {
    date,
    year,
    month: Number(date.slice(5, 7)),
    day: Number(date.slice(8, 10)),
    daysLeftInYear: daysBetween(date, `${year + 1}-01-01`),
  };
}

/** 올해가 두 달 남짓보다 적게 남았나(11월 초부터). 이때 '올해와 다음 해'는 다음 해에 무게를 둔다. */
export const YEAR_END_DAYS = 62;

// ── 10년(대운)의 생애 단계 ──────────────────────────────────────────

/**
 * 10년(대운)이 시작하는 세는나이로 본 생애 단계(4단계 실측 뒤 추가).
 * - childhood(20세 전): 독자가 고르거나 버텨 낸 일이 아니라 '어린 시절의 환경·배경'으로만 말한다.
 * - elder(76세부터): 자막에서 연도를 빼고, 노년의 어려움을 예고하지 않는다(수명을 가정하지 않음 — W05 취지).
 */
export type LifeStage = "childhood" | "adult" | "elder";

export const CHILDHOOD_BEFORE_AGE = 20;
export const ELDER_FROM_AGE = 76;

export function lifeStage(startAge: number): LifeStage {
  if (startAge < CHILDHOOD_BEFORE_AGE) return "childhood";
  return startAge >= ELDER_FROM_AGE ? "elder" : "adult";
}

// ── 지금의 10년 (H1·H5) ────────────────────────────────────────

export interface DecadeFacts {
  ganZhiKo: string;
  startYear: number;
  /** 끝 날짜(다음 대운 전환일)의 연도. 독자에게 보이는 글에는 쓰지 않는다(decadeSpan) */
  endYear: number;
  startAge: number;
  lifeStage: LifeStage;
  transitionDate: string;
  toneKey: ToneKey;
}

/**
 * - now: 기준일이 든 대운(나이 제한 없음, luck.currentDecade). 지도(90세까지)의 cast.now보다 넓다.
 * - first: 첫 대운 전(어린이 — 성인 확인 때문에 실제 서비스에서는 나오지 않지만 계산은 대비한다).
 * - after: 열한 번째 대운이 끝난 뒤. 과거 연도를 '시작'처럼 말하지 않는다.
 */
export type NowDecade =
  | { kind: "now"; decade: DecadeFacts; next: DecadeFacts | null }
  | { kind: "first"; decade: DecadeFacts }
  | { kind: "after" };

export function decadeFacts(
  chart: FullReading["chart"],
  ref: { ganZhi: string; transitionDate: string; endDate: string; startAge: number; toneKey: ToneKey },
): DecadeFacts {
  // 한글 읽기는 차트의 같은 대운에서(DecadeRef에는 한자 ganZhi만 있다).
  const same = chart.luck.decades.find((d) => d.startDate === ref.transitionDate);
  return {
    ganZhiKo: same?.ganzhiKo ?? ganzhiKo(ref.ganZhi),
    startYear: Number(ref.transitionDate.slice(0, 4)),
    endYear: Number(ref.endDate.slice(0, 4)),
    startAge: ref.startAge,
    lifeStage: lifeStage(ref.startAge),
    transitionDate: ref.transitionDate,
    toneKey: ref.toneKey,
  };
}

export function nowDecade({ chart, luck }: Pick<FullReading, "chart" | "luck">): NowDecade {
  if (luck.currentDecade) {
    return {
      kind: "now",
      decade: decadeFacts(chart, luck.currentDecade),
      next: luck.nextDecade ? decadeFacts(chart, luck.nextDecade) : null,
    };
  }
  if (luck.nextDecade) return { kind: "first", decade: decadeFacts(chart, luck.nextDecade) };
  return { kind: "after" };
}

// ── 오행 지도 (H3) ──────────────────────────────────────────────

export interface SurfaceElements {
  /** 겉으로 드러난 글자 수(chart.elementCounts) — 그래프와 문장이 함께 쓴다 */
  counts: Record<Element, number>;
  /** 가장 많은 오행들(동률이면 모두, 목화토금수 순서). 모두 같으면 빈 목록 */
  tops: Element[];
  allEqual: boolean;
  /** 겉에도 속에도 없는 오행 */
  absent: Element[];
  /** 겉엔 없지만 지장간에 있는 오행 */
  hiddenOnly: Element[];
  /** 시간 모름 + 절입일 출생이라 해·달 기둥이 달라질 수 있음 */
  estimated: boolean;
}

export function surfaceElements({
  chart,
  story,
  luck,
}: Pick<FullReading, "chart" | "story" | "luck">): SurfaceElements {
  const counts = chart.elementCounts;
  const values = ELEMENT_ORDER.map((e) => counts[e]);
  const max = Math.max(...values);
  const allEqual = values.every((v) => v === max);
  const zero = ELEMENT_ORDER.filter((e) => counts[e] === 0);
  return {
    counts,
    tops: allEqual ? [] : ELEMENT_ORDER.filter((e) => counts[e] === max),
    allEqual,
    absent: zero.filter((e) => story.force.absentElements.includes(e)),
    hiddenOnly: zero.filter((e) => !story.force.absentElements.includes(e)),
    estimated: luck.elementCountsEstimated,
  };
}

// ── 세 절기 (H5) ────────────────────────────────────────────────

/** 숏폼 자막 재료가 절기 이름 대신 쓰는 상대 표현(design 3장). 일반 독자는 절기 이름을 몰랐다(5단계 피드백). */
export type WindowRelative = "이번 달" | "다음 달" | "그다음 달" | "새해 첫 달";

export interface WindowFacts {
  name: string;
  startDate: string;
  /** 다음 절기 시작일(차트 월운의 끝) */
  endDate: string;
  ganZhiKo: string;
  toneKey: ToneKey;
  /** 자막용 상대 표현: 첫 칸 '이번 달', 해가 바뀌는 칸 '새해 첫 달', 그 밖은 '다음 달'·'그다음 달' */
  relative: WindowRelative;
  /** luck.monthly / chart.monthly 안에서의 원본 인덱스 */
  monthlyIndex: number;
}

const RELATIVE_ORDER: readonly WindowRelative[] = ["이번 달", "다음 달", "그다음 달"];

/** 구간의 상대 표현. 앞 구간보다 시작 연도가 크면(해가 바뀌면) '새해 첫 달'. */
export function windowRelative(
  index: number,
  startDate: string,
  previousStart: string | null,
): WindowRelative {
  if (index === 0 || previousStart === null) return "이번 달";
  if (Number(startDate.slice(0, 4)) > Number(previousStart.slice(0, 4))) return "새해 첫 달";
  return RELATIVE_ORDER[Math.min(index, RELATIVE_ORDER.length - 1)] ?? "그다음 달";
}

/**
 * 지금부터 세 달(카드 5 · 숏폼 달마다 할 일 · 책 '지금부터 세 달').
 * 매달 1일~절입일(4~8일) 사이에는 luck.monthly[0]이 전달에 시작해 곧 끝나는 절기(예: 12월 7일에 11월 7일 입동)라
 * '저번 달·이번 달·다음 달'처럼 보인다. 전달에 시작한 절기면 이번 달 절기(offset=1)부터 세 달을 잡는다.
 */
export function windowFacts({
  chart,
  luck,
  story,
}: Pick<FullReading, "chart" | "luck" | "story">): WindowFacts[] {
  const todayMonth = story.referenceDate.slice(0, 7);
  const first = luck.monthly[0];
  const offset = first && first.startDate.slice(0, 7) < todayMonth && luck.monthly.length > 1 ? 1 : 0;
  const months = luck.monthly.slice(offset, offset + 3);
  return months.map((month, index) => {
    const monthlyIndex = offset + index;
    const flow = chart.monthly[monthlyIndex];
    return {
      name: month.start,
      startDate: month.startDate,
      endDate: flow?.end.datetime.slice(0, 10) ?? month.startDate,
      ganZhiKo: flow?.ganzhiKo ?? ganzhiKo(month.ganZhi),
      toneKey: month.toneKey,
      relative: windowRelative(index, month.startDate, months[index - 1]?.startDate ?? null),
      monthlyIndex,
    };
  });
}

/** 기준 연도(올해). */
export function referenceYear({ story }: Pick<FullReading, "story">): number {
  return Number(story.referenceDate.slice(0, 4));
}
