// ③ 책형 목차·분량·AI 호출 묶음·호출별 허용 숫자. docs/content/design.md 4장. 4단계(AI 생성)가 이 계획대로 쓴다.
import {
  attachParticle,
  type StoryDecade,
  type ToneGroup,
  type ToneKey,
  toneGroupOfKey,
} from "@paseo/saju-core";
import { type Concern, type ConcernKind, type SafetyNote, safetyNotesFor } from "./concern";
import {
  type DecadeFacts,
  decadeFacts,
  type LifeStage,
  lifeStage,
  referenceFacts,
  windowFacts,
  YEAR_END_DAYS,
} from "./facts";
import type { FullReading } from "./reading";
import { AXIS_TOPICS, type Axis, axisOf, windowSpan } from "./words";

export type ChapterId =
  | "intro"
  | "question"
  | "months"
  | "years"
  | "theme"
  | "contrast-life"
  | "contrast-times"
  | "new-decade"
  | "classics"
  | "ritual";

export type Part = "basic" | "deep";

export interface ChapterPlan {
  id: ChapterId;
  /** 설계상 장 번호(서두 0, 1~9). 화면 번호는 실제로 나오는 장만 차례로 매긴다 */
  number: number;
  part: Part;
  title: string;
  /** 권장 글자 수 [최소, 최대] */
  length: [number, number];
  /** 이보다 짧으면 다시 쓴다 */
  floor: number;
  /** AI 호출 번호(같은 번호는 한 번에 쓴다) */
  call: number;
  /** JSON 응답에서 문단과 따로 받는 칸(Q3·Q4 요소). 모든 장 공통 칸 id·title·paragraphs·evidenceIds는 생략 */
  fields: string[];
  /** 주는 재료(쉬운 말로 바꿔 준다, W10) */
  materials: string[];
  /** 장 아래 서버가 고정으로 그리는 안전 문장 */
  safety: SafetyNote[];
  /** 장별 금지·주의(프롬프트) */
  guide: string[];
  /**
   * 같은 10년(대운)을 여러 장이 받을 때(예: 평안한 시절 = 지금 = 막 시작된 10년) 이 장이 맡는 초점(프롬프트).
   * 겹치지 않으면 null. 장마다 다른 초점을 줘서 같은 해석이 장마다 되풀이되지 않게 한다(4단계 실측 뒤 추가).
   */
  focus: string | null;
}

export interface CallPlan {
  call: number;
  part: Part;
  chapters: ChapterId[];
  length: [number, number];
  /** 고민 글을 보내는 호출(P02: 필요한 호출에만) */
  sendsConcernText: boolean;
  /** 본문 W07 허용 숫자(고민 글의 숫자는 sendsConcernText일 때 따로 더한다) */
  allowedNumbers: number[];
  /** 앞 호출에서 넘겨받는 것 */
  receives: string[];
}

export type ContrastMode = "both" | "hardship-only" | "peace-only" | "neither";

/** 렌즈 값 전체 + 시작 세는나이로 본 생애 단계(facts.lifeStage). */
export type StagedDecade = StoryDecade & { lifeStage: LifeStage };

export interface ContrastTimes {
  mode: ContrastMode;
  /** cast.hardship·peace로 고른 대운의 렌즈 값 전체(StoryDecade) */
  hardship: StagedDecade | null;
  peace: StagedDecade | null;
  /** 한쪽만 있을 때 대비할 지금 대운(지도 기준, 없을 수 있음) */
  current: StagedDecade | null;
  title: string;
  /** 비는 쪽을 말할 때 쓰는 문장(‘지금까지’라고 하지 않는다) */
  missingLine: string | null;
}

export type NewDecadeMode = "fresh" | "next" | "remaining";

export interface NewDecadePlan {
  /** fresh: 시작한 지 두 해가 안 된 지금 대운 · next: 다음 대운 · remaining: 대운이 끝나 올해부터 10년 */
  mode: NewDecadeMode;
  decade: DecadeFacts | null;
  years: number[];
  /** 전환이 큰 해 3~4개(흐름 무리가 바뀌거나 관계가 몰린 해) */
  keyYears: number[];
  /** 초반·중반·후반 구간과 그 구간의 흐름 무리 */
  segments: { from: number; to: number; toneGroup: ToneGroup }[];
  title: string;
}

export interface BookPlan {
  concern: Concern;
  chapters: ChapterPlan[];
  calls: CallPlan[];
  contrast: ContrastTimes;
  newDecade: NewDecadePlan;
  /** 3장 초점(고민 종류가 없거나 그 밖일 때 서버가 고른 십신 축 1~2개) */
  focusAxes: Axis[];
  /** 근거 id 목록(JSON 스키마의 enum) */
  evidenceIds: string[];
  /** 기본편 끝의 권유 */
  offers: string[];
  /** "더 깊이 읽기" 위의 개인화 한 줄(L3) */
  deepTeaser: string;
}

const THEME: Record<Exclude<ConcernKind, "other">, { title: string; guide: string[] }> = {
  love: {
    title: "연애: 되풀이되는 모양과 속도",
    guide: [
      "상대의 속마음을 짐작하거나 재회·결혼을 단정하지 않기(W14)",
      "배우자 별을 사실처럼 쓰지 않기(T9)",
      "통제·모욕·폭력은 흔한 다툼과 구분해 쓰기(W17-12)",
    ],
  },
  work: {
    title: "일: 맡을 역할과 움직일 때",
    guide: ["퇴사·이직·승진·합격이 '될' 것처럼 쓰지 않기(W14)"],
  },
  money: {
    title: "돈: 새는 곳과 쓰는 기준",
    guide: [
      "금액·비율·개월 수를 숫자로 쓰지 않기(T12 — 예시 기준 예외 없음)",
      "수익률·종목·복권, 부자가 될 것 같은 말 쓰지 않기(W14)",
    ],
  },
  people: {
    title: "사람: 거리와 경계",
    guide: ["배신·등 돌림·갈등을 가정하지 않기(W14)", "통제·모욕·폭력은 흔한 다툼과 구분해 쓰기(W17-12)"],
  },
};

const LENGTH = {
  intro: [350, 500, 250],
  question: [1200, 1600, 1000],
  months: [900, 1200, 700],
  years: [700, 1000, 600],
  theme: [800, 1100, 600],
  "contrast-life": [1000, 1300, 800],
  "contrast-times": [1000, 1300, 800],
  "contrast-times-short": [800, 1100, 600],
  "new-decade": [800, 1100, 600],
  classics: [800, 1100, 600],
  ritual: [400, 600, 300],
} as const satisfies Record<string, readonly [number, number, number]>;

function size(key: keyof typeof LENGTH): Pick<ChapterPlan, "length" | "floor"> {
  const [min, max, floor] = LENGTH[key];
  return { length: [min, max], floor };
}

/** 서두 주의(프롬프트): 독자 자신으로 열고, 해석법·양면 문장으로 시작하지 않는다(6단계 리뷰 C11·Grok). */
export const INTRO_GUIDE: readonly string[] = [
  "첫 문장은 독자 자신(태어난 계절과 캐릭터, 타고난 날의 기운)으로 열어요. 보는 법·기준 같은 해석 방법 이야기로 시작하지 않아요.",
  "한 문장에 반대 성격을 나란히 넣지 않아요(예: '유연하게 적응하면서도 내면에는 주관을 지켜요'). 성향은 근거와 함께 한쪽으로 말해요.",
  "좋은 기운·보는 법끼리의 차이·시기 이야기는 뒤 장 몫이라 이 장에서는 쓰지 않아요.",
  // P21(외부 편집 평가): "나무와 흙이 풍성"이라고 썼는데 근거 칸은 흙 1이었다.
  "다섯 기운의 많고 적음은 자료의 '겉으로 보이는 글자 수' 그대로 말해요. 가장 많은 것이 아닌 기운을 '풍성하다'·'많다'고 쓰지 않아요.",
];

/**
 * 3장 예정 제목: 올해가 두 달 남짓보다 적게 남았으면 다음 해를 앞에 둔다(6단계 리뷰 C4 — 한 달 남은 해를 '다가오는 해'로 썼다).
 * 사주의 해가 아직 바뀌지 않은 1월(입춘 전)에는 연도를 밝힌다.
 */
export function yearsTitle(reading: Pick<FullReading, "story" | "luck">, hasTheme: boolean): string {
  const ref = referenceFacts(reading);
  const year = reading.luck.annualYear;
  const base =
    year < ref.year
      ? `${year}년과 ${year + 1}년`
      : ref.daysLeftInYear <= YEAR_END_DAYS
        ? `${year + 1}년, 그리고 남은 올해`
        : "올해와 내년";
  return hasTheme ? base : `${base}: 내게 크게 걸리는 일`;
}

// ── 6장: 고단할 수 있는 시절 ↔ 평안한 시절 ─────────────────────────

function staged(d: StoryDecade | null | undefined): StagedDecade | null {
  return d ? { ...d, lifeStage: lifeStage(d.startAge) } : null;
}

export function contrastTimes({ story, cast }: Pick<FullReading, "story" | "cast">): ContrastTimes {
  const find = (pick: { ganZhiKo: string; startYear: number } | null | undefined) =>
    pick
      ? staged(story.decades.find((d) => d.ganZhiKo === pick.ganZhiKo && d.startYear === pick.startYear))
      : null;
  const hardship = find(cast?.hardship);
  const peace = find(cast?.peace);
  const current = staged(story.decades.find((d) => d.when === "now"));
  const mode: ContrastMode =
    hardship && peace ? "both" : hardship ? "hardship-only" : peace ? "peace-only" : "neither";
  const titles: Record<ContrastMode, string> = {
    both: "고단할 수 있는 시절 ↔ 평안한 시절",
    "hardship-only": "고단할 수 있는 시절과 지금의 흐름",
    "peace-only": "평안한 시절과 지금의 흐름",
    neither: "큰 기복이 적은 흐름",
  };
  const missing: Record<ContrastMode, string | null> = {
    both: null,
    "hardship-only": "계산된 큰 흐름(대운) 가운데 크게 평안한 시절은 뚜렷하지 않아요.",
    "peace-only": "계산된 큰 흐름(대운) 가운데 크게 무거운 시절은 뚜렷하지 않아요.",
    neither: "계산된 큰 흐름(대운) 가운데 크게 치우친 시절은 뚜렷하지 않아요.",
  };
  return { mode, hardship, peace, current, title: titles[mode], missingLine: missing[mode] };
}

/**
 * 6장 대운의 생애 단계 안내(프롬프트 '주의'). 지나간 어린 시절은 독자가 겪어 낸 일이 아니라 환경·배경으로,
 * 노년(76세부터)은 어려움을 예고하지 않고 부드럽게(수명을 가정하지 않음 — W05 취지). 지금 지나는 대운은 그대로.
 */
export function lifeStageGuide(contrast: ContrastTimes): string[] {
  const lines: string[] = [];
  const pairs = [
    ["고단할 수 있는 시절", contrast.hardship, "hardship"],
    ["평안할 수 있는 시절", contrast.peace, "peace"],
  ] as const;
  for (const [label, decade, field] of pairs) {
    if (!decade || decade.when === "now") continue;
    if (decade.lifeStage === "childhood") {
      lines.push(
        // P21(외부 편집 평가·회의): "환경이 어땠을지 가정으로 쓰라"는 지침이 입력하지 않은 가정사(어른들 눈치·외로움)를 지어내게 했다.
        `${label}은 스무 살 전에 시작한 어린 시절이에요. 독자가 고르거나 버텨 낸 일('버텼어요'·'견뎠어요'·'이겨 냈어요')처럼 쓰지 않고, 그때의 가정·어른·마음이 어땠는지 짐작해서 쓰지 않아요('눈치'·'외로움'·'위축'·'무력감'·'가정환경' 같은 말도 쓰지 않아요). 계산에서 그 10년의 흐름이 무거웠는지 가벼웠는지(세 가지로 읽기)만 두세 문장으로 말하고, 돈·일·책임 같은 어른의 생활 영역으로 풀지 않아요. 그 시절이 지금의 성격·마음에 남긴 영향도 짐작하지 않아요('밑거름이 됐어요'·'단단해졌어요' 같은 말). 그리고 "실제 기억과는 다를 수 있어요"를 한 번 붙여요. 나머지 분량은 다른 시절이나 지금의 10년과 견주는 데 써요. ${field} 칸은 어린 시절 이야기가 아니라, 그 10년처럼 무거운 흐름이 앞으로 올 때 해 볼 일로 써요('되살아나는 마음' 같은 말은 쓰지 않아요).`,
      );
    } else if (decade.lifeStage === "elder") {
      lines.push(
        `${label}은 노년의 시절이에요. 수명을 가정하지 않고, 그때의 어려움을 예고하거나 키우지 말고, 속도를 고르며 쉬어 가는 때처럼 부드럽게 써요.`,
      );
    }
  }
  return lines;
}

/** 같은 10년(대운)을 받는 장마다 맡길 초점(겹칠 때만 쓴다). */
export const CHAPTER_FOCUS: Partial<Record<ChapterId, string>> = {
  question:
    "이 장의 초점은 지금 고민에서 내릴 결정 하나예요. 같은 10년 흐름을 다른 장도 다루니 그 10년의 성격은 한두 문장으로만 짚고, 결정의 근거와 조건에 분량을 써요.",
  theme:
    "이 장의 초점은 고민 종류에서 되풀이되는 모양과 쓰는 기준이에요. 10년 흐름의 성격은 한 문장으로만 짚고, 앞 장에서 다룬 결정·해석을 되풀이하지 않아요.",
  "contrast-times":
    "이 장의 초점은 이 10년 흐름이 타고난 사주(태어날 때 받은 기운)와 왜 다르게 느껴지는지예요. 타고난 기운과 그 10년의 기운을 맞대어 비교하고, 해마다의 흐름·전환이 큰 해·초반·중반·후반 구간은 새 10년 장 몫으로 남겨요.",
  "new-decade":
    "이 장의 초점은 전환이 큰 해와 초반·중반·후반 구간이에요. 10년 전체의 성격(무엇이 받쳐 주고 무엇이 짐인지)은 앞 장에서 다뤘으니 한 문장으로만 짚어요.",
};

/** 장마다 재료로 받는 대운(전환일로 구분). 1·4장은 지금 대운, 6장은 대조 대운, 7장은 새 대운. */
function decadeKeys(
  id: ChapterId,
  reading: Pick<FullReading, "luck">,
  contrast: ContrastTimes,
  fresh: NewDecadePlan,
): string[] {
  const now = reading.luck.currentDecade?.transitionDate;
  switch (id) {
    case "question":
    case "theme":
      return now ? [now] : [];
    case "contrast-times":
      return [
        contrast.hardship?.transitionDate,
        contrast.peace?.transitionDate,
        contrast.mode !== "both" ? contrast.current?.transitionDate : undefined,
      ].filter((key): key is string => key !== undefined);
    case "new-decade":
      return fresh.decade ? [fresh.decade.transitionDate] : [];
    default:
      return [];
  }
}

/** 다른 장과 같은 대운을 받는 장에 초점을 준다. */
function assignFocus(
  chapters: ChapterPlan[],
  reading: Pick<FullReading, "luck">,
  contrast: ContrastTimes,
  fresh: NewDecadePlan,
): void {
  const keys = new Map(chapters.map((c) => [c.id, decadeKeys(c.id, reading, contrast, fresh)]));
  for (const chapter of chapters) {
    const mine = keys.get(chapter.id) ?? [];
    const shared = chapters.some(
      (other) => other.id !== chapter.id && (keys.get(other.id) ?? []).some((key) => mine.includes(key)),
    );
    chapter.focus = shared ? (CHAPTER_FOCUS[chapter.id] ?? null) : null;
  }
}

// ── 7장: 새 10년(대운) ─────────────────────────────────────────

function majority(groups: ToneGroup[]): ToneGroup {
  const count = (g: ToneGroup) => groups.filter((x) => x === g).length;
  const support = count("support");
  const burden = count("burden");
  if (support > burden && support > count("mixed")) return "support";
  if (burden > support && burden > count("mixed")) return "burden";
  return "mixed";
}

export function newDecadePlan(reading: Pick<FullReading, "chart" | "luck">): NewDecadePlan {
  const { chart, luck } = reading;
  let mode: NewDecadeMode;
  let decade: DecadeFacts | null = null;
  let years: number[];
  if (luck.newDecade) {
    mode = luck.currentDecade?.transitionDate === luck.newDecade.transitionDate ? "fresh" : "next";
    decade = decadeFacts(chart, luck.newDecade);
    years = luck.newDecadeYears;
  } else {
    mode = "remaining";
    years = Array.from({ length: 10 }, (_, i) => luck.annualYear + i);
  }
  const rows = years.map((year) => luck.annualOutlook.find((r) => r.year === year));
  const groupOf = (toneKey: ToneKey | undefined) => toneGroupOfKey(toneKey ?? null);
  const base = groupOf(decade?.toneKey ?? rows[0]?.toneKey);
  const scored = rows.map((row, i) => {
    const previous = i === 0 ? base : groupOf(rows[i - 1]?.toneKey);
    const changed = groupOf(row?.toneKey) !== previous;
    return { year: years[i] ?? 0, changed, score: (changed ? 10 : 0) + (row?.relations.length ?? 0) };
  });
  const changedCount = scored.filter((s) => s.changed).length;
  const keyYears = [...scored]
    .sort((a, b) => b.score - a.score || a.year - b.year)
    .slice(0, changedCount >= 4 ? 4 : 3)
    .map((s) => s.year)
    .sort((a, b) => a - b);
  const bounds: [number, number][] = [
    [0, 3],
    [3, 7],
    [7, 10],
  ];
  const segments = bounds.map(([from, to]) => ({
    from: years[from] ?? 0,
    to: years[to - 1] ?? 0,
    toneGroup: majority(rows.slice(from, to).map((r) => groupOf(r?.toneKey))),
  }));
  const titles: Record<NewDecadeMode, string> = {
    fresh: "막 시작된 10년",
    next: "다가올 새 10년 흐름",
    remaining: "앞으로의 10년",
  };
  return { mode, decade, years, keyYears, segments, title: titles[mode] };
}

// ── 3장 초점: 고민 종류가 없을 때 ─────────────────────────────────

/** 올해 세운의 두 십신이 속한 축을, 원국에서 그 축의 힘이 큰 순서로 1~2개. */
export function focusAxes({ chart, story }: Pick<FullReading, "chart" | "story">): Axis[] {
  const year = chart.annual[0];
  if (!year) return [];
  const axes = [...new Set([axisOf(year.ganTenGod), axisOf(year.zhiTenGod)])];
  return axes.sort((a, b) => story.force.byCategory[b] - story.force.byCategory[a]).slice(0, 2);
}

// ── 호출별 허용 숫자 (W07 본문 모드) ───────────────────────────────

function baseNumbers(reading: FullReading): Set<number> {
  const { chart, luck } = reading;
  // 기준일의 달(재료 맨 앞 "오늘: 2026년 11월 말") — 대개 첫 구간의 달과 같다.
  const set = new Set<number>([10, luck.annualYear, luck.annualYear + 1, referenceFacts(reading).month]);
  const current = luck.currentDecade;
  if (current) {
    const decade = chart.luck.decades.find((d) => d.startDate === current.transitionDate);
    set.add(Number(current.transitionDate.slice(0, 4))).add(Number(current.endDate.slice(0, 4)));
    set.add(current.startAge);
    if (decade) set.add(decade.endAge);
  }
  for (const w of windowFacts(reading)) {
    for (const date of [w.startDate, w.endDate]) {
      set
        .add(Number(date.slice(0, 4)))
        .add(Number(date.slice(5, 7)))
        .add(Number(date.slice(8, 10)));
    }
  }
  return set;
}

function addDecade(set: Set<number>, d: StoryDecade | null): void {
  if (d) set.add(d.startYear).add(d.endYear).add(d.startAge).add(d.endAge);
}

function sorted(set: Set<number>): number[] {
  return [...set].sort((a, b) => a - b);
}

// ── 근거 id ───────────────────────────────────────────────────

export function evidenceIds(reading: FullReading, contrast: ContrastTimes, fresh: NewDecadePlan): string[] {
  const ids = [
    "day-master",
    "month-branch",
    "force",
    "useful",
    "season",
    "structure",
    "crossing",
    "relations",
  ];
  if (reading.luck.currentDecade) ids.push("decade-now");
  ids.push(...windowFacts(reading).map((_, i) => `month-${i + 1}`));
  ids.push(`year-${reading.luck.annualYear}`, `year-${reading.luck.annualYear + 1}`);
  if (contrast.hardship) ids.push("decade-hardship");
  if (contrast.peace) ids.push("decade-peace");
  if (fresh.decade) ids.push("decade-new");
  ids.push(...fresh.keyYears.map((y) => `year-${y}`).filter((id) => !ids.includes(id)));
  return ids;
}

// ── 책 전체 계획 ───────────────────────────────────────────────

export function buildBookPlan(reading: FullReading, concern: Concern = null): BookPlan {
  const kind = concern?.kind ?? null;
  const hasQuestion = concern?.hasText === true;
  const hasTheme = kind !== null && kind !== "other";
  const contrast = contrastTimes(reading);
  const fresh = newDecadePlan(reading);
  const axes = hasTheme ? [] : focusAxes(reading);
  const windows = windowFacts(reading);

  // 기본편 호출: 1장이 있으면 (서두·1)/(2·3·4), 종류만이면 (서두·2)/(3·4), 4장도 없으면 한 번.
  const basicCalls = hasQuestion || hasTheme ? 2 : 1;
  const callOf = (id: ChapterId): number => {
    if (basicCalls === 1) return 1;
    if (hasQuestion) return id === "intro" || id === "question" ? 1 : 2;
    return id === "intro" || id === "months" ? 1 : 2;
  };
  const deep1 = basicCalls + 1;
  const deep2 = basicCalls + 2;

  const chapters: ChapterPlan[] = [];
  const add = (
    chapter: Omit<ChapterPlan, "safety" | "guide" | "focus"> &
      Partial<Pick<ChapterPlan, "safety" | "guide" | "focus">>,
  ) => chapters.push({ safety: [], guide: [], focus: null, ...chapter });

  add({
    id: "intro",
    number: 0,
    part: "basic",
    // 6단계 리뷰(Fable C11·Grok): 첫 장 제목이 내부 분류어("조건에 따라 달라지는 기질")였고, 첫 300자가 해석법 이야기·양면 문장이었다.
    title: "타고난 모습",
    ...size("intro"),
    call: callOf("intro"),
    fields: [],
    materials: [
      "타고난 날의 기운",
      "태어난 계절",
      "힘의 균형(판정 여섯 단계)",
      "카드 1의 기질 한 줄(되풀이 금지 목록)",
    ],
    guide: [...INTRO_GUIDE],
  });
  if (hasQuestion && kind) {
    add({
      id: "question",
      number: 1,
      part: "basic",
      title: "마음에 걸린 질문",
      ...size("question"),
      call: callOf("question"),
      fields: ["choice", "doOne", "stopCondition", "flipCondition", "doNot"],
      materials: ["고민 글과 종류(분석할 데이터 표시)", "좋은 기운과 렌즈 합의 정도", "지금 10년 흐름"],
      safety: safetyNotesFor(kind),
      guide: hasTheme ? THEME[kind as Exclude<ConcernKind, "other">].guide : [],
    });
  }
  add({
    id: "months",
    number: 2,
    part: "basic",
    title: "지금부터 세 달",
    ...size("months"),
    call: callOf("months"),
    fields: [`windows[${windows.length}]: term · doOne · stopCondition`],
    materials: windows.map((w) => `${windowSpan(w)} 구간의 흐름과 세 렌즈 읽기`),
  });
  add({
    id: "years",
    number: 3,
    part: "basic",
    title: yearsTitle(reading, hasTheme),
    ...size("years"),
    call: callOf("years"),
    fields: ["years[2]: year · doOne · stopCondition"],
    materials: [
      "올해·다음 해 세운의 흐름과 관계(쉬운 말)",
      ...(hasTheme ? ["고민과 겹치는 흐름만"] : axes.map((a) => `초점: ${AXIS_TOPICS[a]}`)),
    ],
  });
  if (hasTheme && kind) {
    const theme = THEME[kind as Exclude<ConcernKind, "other">];
    add({
      id: "theme",
      number: 4,
      part: "basic",
      title: theme.title,
      ...size("theme"),
      call: callOf("theme"),
      fields: ["doOne", "doNot", "flipCondition"],
      materials: ["고민 종류", "타고난 힘의 짜임(무리별 크기와 이 고민에서 드러나는 모양)", "좋은 기운"],
      safety: safetyNotesFor(kind),
      guide: theme.guide,
    });
  }
  add({
    id: "contrast-life",
    number: 5,
    part: "deep",
    title: "타고난 대로 살 때 ↔ 돌아보고 자랄 때",
    ...size("contrast-life"),
    call: deep1,
    fields: ["asIs", "growing", "doOne"],
    materials: [
      "격의 쓰임과 돕는·깨는 글자(쉬운 말)",
      "뼈대(겉·속 십신, 없는 십신)",
      ...(reading.story.force.review.length > 0 ? ["특수 구조 살펴볼 점(force.review)"] : []),
    ],
  });
  add({
    id: "contrast-times",
    number: 6,
    part: "deep",
    title: contrast.title,
    ...size(contrast.mode === "both" ? "contrast-times" : "contrast-times-short"),
    call: deep1,
    fields:
      contrast.mode === "neither"
        ? ["steady: doOne · stopCondition"]
        : [
            ...(contrast.hardship ? ["hardship: doOne · stopCondition"] : []),
            ...(contrast.peace ? ["peace: doOne · stopCondition"] : []),
            ...(contrast.mode !== "both" ? ["now: doOne"] : []),
          ],
    materials: [
      ...(contrast.hardship ? ["고단할 수 있는 대운 전체(읽기·역할·온도·관계)"] : []),
      ...(contrast.peace ? ["평안한 대운 전체(읽기·역할·온도·관계)"] : []),
      ...(contrast.mode !== "both" && contrast.current ? ["지금 대운 전체(대비용)"] : []),
      ...(contrast.missingLine ? [`비는 쪽 문장: ${contrast.missingLine}`] : []),
    ],
    guide: [
      ...lifeStageGuide(contrast),
      // P22 재견본: 비교한 두 시절만 보고 "인생 후반으로 갈수록 점차 평안해져요"라고 넘겨짚었다(사이의 무거운 10년을 건너뜀)
      "자료에 있는 시절만 말해요. 그 사이 시절을 묶어 '점점 ~해져요'·'후반으로 갈수록 ~해요'처럼 흐름을 이어 말하지 않아요.",
    ],
  });
  add({
    id: "new-decade",
    number: 7,
    part: "deep",
    title: fresh.title,
    ...size("new-decade"),
    call: deep2,
    fields: ["stance", `keyYears[${fresh.keyYears.length}]: year · doOne`, "segments[3]: keep"],
    materials: [
      fresh.decade ? "대운의 흐름과 렌즈 읽기" : "대운이 끝나 해마다의 흐름만",
      `전환이 큰 해: ${fresh.keyYears.join("·")}`,
      "구간(초반·중반·후반)별 흐름 무리",
    ],
  });
  add({
    id: "classics",
    number: 8,
    part: "deep",
    // P21: 고전 책 이름·별 이름은 본문에서 빼고 근거 칸으로(겹쳐 읽기 개념은 유지).
    title: "세 가지 보는 법으로 겹쳐 읽기",
    ...size("classics"),
    call: deep2,
    fields:
      reading.story.crossing.conflict || reading.story.crossing.kind === "conflict" ? ["flipCondition"] : [],
    materials: [
      "세 렌즈가 찾는 기운(synthesis)과 합의 정도(crossing.kind)",
      ...(reading.story.crossing.conflict ? ["부딪히는 렌즈(crossing.conflict)"] : []),
      "신살·공망(보조 근거, 단독 결론 금지)",
      ...(reading.story.force.review.length > 0 ? ["특수 구조 살펴볼 점(force.review)"] : []),
    ],
    guide: [
      "고전 책 이름(연해자평·적천수·궁통보감·자평진전·삼명통회)과 별 이름(문창귀인·역마·화개 같은 말)은 본문에 쓰지 않아요. 이름과 풀이는 근거 칸에 따로 실려요.",
      "문단마다 첫 문장은 결과(무엇을 하면 좋은지·언제 답이 갈리는지)로 열고, 이유는 그 뒤에 써요.",
      "세 가지 보는 법이 같은 쪽을 가리키는 곳과 갈리는 곳을 나눠 말해요. 좋은 기운이 좋다는 말은 앞 장에서 했으니 한 문장으로만 짚어요.",
    ],
  });
  add({
    id: "ritual",
    number: 9,
    part: "deep",
    title: "일상의 작은 의식",
    ...size("ritual"),
    call: deep2,
    fields: ["rituals[3]: when · doOne"],
    materials: ["세 가지 보는 법마다 '언제' + 그때 맞는 기운 + 이 사주에서 그 기운의 생활 뜻"],
    guide: [
      "물건 구매·의식·상담 권유 금지(W06)",
      "의식 셋은 자료의 '언제' 줄마다 하나씩 쓰고, 문단에서 왜 이 사주에 그 습관이 맞는지(그 기운의 생활 뜻)를 이어요.",
      "지우기·버리기·해지·연락 끊기처럼 되돌릴 수 없는 행동은 권하지 않아요(문자·사진·기록 삭제 포함). 정리는 '한곳에 모으기'·'목록 적기'처럼 되돌릴 수 있는 일로 써요.",
      "앞 장에서 쓴 행동(지출 적기·영수증 정리 같은 것)과 같은 종류는 다시 쓰지 않아요. 의식으로 운이 바뀐다고 약속하지 않아요.",
    ],
  });

  assignFocus(chapters, reading, contrast, fresh);

  // 호출 계획
  const base = baseNumbers(reading);
  const deep1Numbers = new Set(base);
  addDecade(deep1Numbers, contrast.hardship);
  addDecade(deep1Numbers, contrast.peace);
  if (contrast.mode !== "both") addDecade(deep1Numbers, contrast.current);
  const deep2Numbers = new Set(base);
  for (const year of fresh.years) deep2Numbers.add(year);
  const freshRef = reading.luck.newDecade;
  if (freshRef) {
    // 끝 연도는 화면·재료가 쓰는 값(DecadeFacts.endYear = 끝 날짜의 연도)과 같게 — 차트의 endYear는 한 해 앞이다.
    deep2Numbers.add(freshRef.startAge).add(Number(freshRef.endDate.slice(0, 4)));
    const same = reading.chart.luck.decades.find((d) => d.startDate === freshRef.transitionDate);
    if (same) deep2Numbers.add(same.endAge);
  }

  const callNumbers = (call: number): number[] =>
    sorted(call === deep1 ? deep1Numbers : call === deep2 ? deep2Numbers : base);
  const callCount = deep2;
  const calls: CallPlan[] = Array.from({ length: callCount }, (_, i) => {
    const call = i + 1;
    const inCall = chapters.filter((c) => c.call === call);
    const part = inCall[0]?.part ?? "basic";
    return {
      call,
      part,
      chapters: inCall.map((c) => c.id),
      length: inCall.reduce<[number, number]>((s, c) => [s[0] + c.length[0], s[1] + c.length[1]], [0, 0]),
      sendsConcernText: part === "basic" && hasQuestion,
      allowedNumbers: callNumbers(call),
      receives:
        call === 1
          ? ["카드 문장(되풀이 금지 목록)"]
          : [
              "앞 호출에서 괄호 풀이를 붙인 용어(W03)",
              "앞 호출의 행동 칸(doOne·doNot·stopCondition — W11 이미 쓴 줄)",
              ...(part === "deep" ? ["기본편 장 제목과 요지 한 줄씩"] : []),
            ],
    };
  });

  const offers: string[] = [];
  if (!kind) offers.push("고민을 적으면 1장(고민 답)과 4장(종류별 맞춤)을 더해 다시 써요.");
  else if (!hasQuestion) offers.push("고민 글을 적으면 1장(고민 답)을 더해요.");

  return {
    concern,
    chapters,
    calls,
    contrast,
    newDecade: fresh,
    focusAxes: axes,
    evidenceIds: evidenceIds(reading, contrast, fresh),
    offers,
    deepTeaser: deepTeaser(contrast, fresh),
  };
}

function deepTeaser(contrast: ContrastTimes, fresh: NewDecadePlan): string {
  const parts: string[] = [];
  // 새 대운과 같은 대운이면 한 번만 말한다. 어린 시절·노년 대운은 권유 문장에 내세우지 않는다(생애 단계 규칙).
  const freshStart = fresh.decade?.startYear;
  const usable = (d: StagedDecade | null): d is StagedDecade =>
    d !== null && d.lifeStage === "adult" && d.startYear !== freshStart;
  // 10년은 끝 연도 없이 "1991년부터의 10년"(끝 연도를 붙이면 열한 해로 읽힌다). '열 해'는 쓰지 않는다(5단계 피드백).
  if (usable(contrast.hardship)) {
    parts.push(`가장 무거울 수 있는 ${contrast.hardship.startYear}년부터의 10년`);
  } else if (usable(contrast.peace)) {
    parts.push(`가장 평안할 수 있는 ${contrast.peace.startYear}년부터의 10년`);
  }
  parts.push(
    fresh.mode === "fresh"
      ? "막 시작된 10년"
      : fresh.mode === "next" && fresh.decade
        ? `${fresh.decade.startYear}년부터의 새 10년`
        : "앞으로의 10년",
  );
  const [first, second] = parts;
  const subject = second ? `${attachParticle(first ?? "", "과", "와")} ${second}` : (first ?? "");
  return `${attachParticle(subject, "을", "를")} 세 가지 보는 법으로 겹쳐 읽어 볼 수 있어요.`;
}

export function totalLength(chapters: ChapterPlan[], part: Part): [number, number] {
  return chapters
    .filter((c) => c.part === part)
    .reduce<[number, number]>((sum, c) => [sum[0] + c.length[0], sum[1] + c.length[1]], [0, 0]);
}
