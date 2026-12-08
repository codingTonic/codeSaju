// ② 숏폼 장면 계획. 장면·배역·그림은 계산이 정하고, AI는 장면마다 자막만 쓴다. docs/content/design.md 4장.
// AI에 주는 재료(material)는 쉬운 말 · 한자 0자 · 숫자 0자. 연도·날짜·도움 카드(띠·달)는 화면이 그린다.
// 2026-11-29 장면 재구성(결정 P15, 사용자 피드백):
// - 대운은 '지금의 대운' 장면 하나에서만, 늘 '대운'이라고 부른다('십 년'·'열 해'·'10년'은 자막에 없음 — 세 장면에 흩어져
//   '십 년'·'대운'·'십 년 대운'으로 말이 갈렸다). 연도("2025~2034년")와 대운 풀이는 그 장면 그림이 그린다(Storyboard.decade).
// - 기운 장면(타고난 모습·무거운 짐·나를 돕는 기운)은 그 기운이 생활에서 무엇인지(elementMeaning)를 재료로 주고, 화면도
//   기운 이름 옆에 작게 그린다(Storyboard.meanings · Storyboard.nature).
// - '갈림길'(무엇을 고르는지 몰랐다)은 '지금의 대운'으로, '다가오는 문'(왜 나오는지 몰랐다)은 '앞으로 석 달, 달마다 할 일'로
//   바꾸고 문마다 날짜 + 할 일 낱말을 그린다. 평안한 들판 장면은 뺐다.
// 6단계 리뷰 뒤(2026-11-29):
// - 짐 기운 = 나를 돕는 기운인 경우(정답 데이터 약 34%, C3)는 두 장면을 한 이야기로 묶는다: '아직 무거운 짐' → '그 무게가 힘이 될 때'.
// - 좋은 기운을 힘의 균형은 덜어 낼 쪽으로 보면(C1) 영상 재료도 '알맞게'로만 말한다.
// - 이웃한 문의 할 일 낱말이 같으면 둘째 문에는 흐름 말을 쓴다(Grok). 자막 재료의 예시 문장은 뺐다(C9 — 그대로 굳었다).
// 숏폼 기획 회의 뒤(2026-11-29, 결정 P20 — claudedocs/meeting-video/summary.md): 장면 수·길이는 그대로(짐 6초·맺음 6초),
// 장면마다 "이 사람만의 사실 하나"를 큰 그림·자막으로 올린다.
// - 첫 장면 큰 글 = 날씨 + 계절 + 캐릭터(plateName), 고민 종류는 작게. 자막은 고민 낱말 + 이름, 없으면 이 사람만의 사실 하나.
// - 타고난 모습 = 다섯 기운을 개수만큼 줄 세움(nature), 사회에서 쓰이는 방식 한 줄(격 이름 없이). 기질 문장은 뺐다(양면 문장).
// - 고민 장면 = 태어난 달의 힘(월지 십신 축) × 고민 종류의 모양 배지 + 돕는 기운 쪽의 '남겨 둘 것'.
// - 도움 카드에서 태어난 해를 없애고, 연애 고민이면 띠를 숨긴다(궁합으로 읽힌다). 자막 재료는 '이럴 때'(lensWhen).
// - 지금의 대운 = 앞·지금·다음 세 칸(다음 칸은 더 편안해질 때만), 둘째 줄은 코드가 고른 대비 한 가지.
// - 맺음 = 캡처용 정지 카드, 오늘 행동은 이번 달 할 일과 같은 방향의 하나.
import {
  attachParticle,
  type Category,
  categoryOfElement,
  type Element,
  type ForceVerdict,
  type RoleName,
  type StructureRule,
  type ToneKey,
  toneGroupOfKey,
} from "@paseo/saju-core";
import { CONCERN_LABELS, type Concern, type ConcernKind } from "./concern";
import {
  type DecadeFacts,
  ELDER_FROM_AGE,
  goodFacts,
  type NowDecade,
  nowDecade,
  surfaceElements,
  type WindowFacts,
  windowFacts,
} from "./facts";
import { lensWhen, ROLE_WORDS } from "./plain";
import type { FullReading } from "./reading";
import { DIRECTIONS } from "./temperament";
import {
  AXIS_TOPICS,
  type Axis,
  axisOf,
  CONCERN_SHAPES,
  countWord,
  ELEMENT_ORDER,
  ELEMENT_PERSON,
  elementMeaning,
  elementWord,
  monthDay,
  TONE_ACTIONS,
  TONE_BADGES,
  TONE_MONTH_WORDS,
  TONE_WORDS,
} from "./words";

export type SceneId = "hook" | "nature" | "burden" | "concern" | "meeting" | "decade" | "months" | "ritual";

export type Mood = "시작" | "고비" | "평안";

export interface CaptionRule {
  /** 자막 줄 수 [최소, 최대] */
  lines: [number, number];
  /** 장면 자막 전체 글자 수 상한(공백 포함, 코드포인트) */
  maxChars: number;
  /** 한 줄 글자 수 [최소, 최대] */
  lineChars: [number, number];
  /** 자막에 꼭 들어갈 낱말(나를 돕는 기운의 낱말, 달마다 할 일 장면의 '이번 달' 등) */
  mustInclude: string[];
  /** '대운'(W21 decade-scene): 지금의 대운 장면은 required(꼭 넣음), 다른 장면은 forbidden(쓰지 않음) */
  decade: "required" | "forbidden";
}

export interface ScenePlan {
  id: SceneId;
  name: string;
  seconds: number;
  mood: Mood;
  /** 계산이 정한 그림·배역(화면 설명용, AI에 보내지 않음) */
  visual: string;
  /** AI 자막 호출에 주는 쉬운 말 재료 */
  material: string[];
  caption: CaptionRule;
}

/**
 * 나를 돕는 기운 장면 위에 화면이 겹쳐 그리는 도움 카드. AI 자막 재료에는 넣지 않는다(W07).
 * 태어난 해는 싣지 않는다(P20 — 해 경계가 양력이라 띠와 어긋날 수 있고, 연애 영상에서 궁합처럼 읽혔다).
 */
export interface HelpCard {
  element: Element;
  word: string;
  /** 그 기운을 가진 사람이 어떤 사람인지(ELEMENT_PERSON). 늘 있다. */
  person: string;
  /** 띠·달은 배역 계산에 도우미가 있을 때만(없으면 빈 값). 띠는 연애 고민이면 늘 빈 목록(궁합으로 읽힌다) */
  zodiac: string[];
  months: string;
}

/** 달마다 할 일 장면이 그리는 문 하나(화면 고정 글 — AI 재료가 아님): 날짜를 크게, 할 일 낱말과 절기 이름을 작게. */
export interface StoryDoor {
  name: string;
  startDate: string;
  /**
   * 그 달에 할 일 낱말(TONE_ACTIONS, 카드 5 배지와 같은 뜻), 예: "넓혀 보기". 바로 앞 문과 같은 낱말이 되면 흐름 말
   * (TONE_MONTH_WORDS, 예: "엇갈리는 달")을 쓴다(doorActions).
   */
  action: string;
}

/** 대운 칸의 지형(흐름 무리만으로 정한다 — 숫자·높이·막대는 그리지 않는다). 오르막 = 짐 쪽, 평지 = 고름·엇갈림, 바람길 = 보탬 쪽. */
export type DecadeTerrain = "uphill" | "flat" | "breeze";

export const TONE_TERRAIN: Record<ToneKey, DecadeTerrain> = {
  support: "breeze",
  lean_support: "breeze",
  even: "flat",
  mixed: "flat",
  lean_burden: "uphill",
  burden: "uphill",
};

/** 지금의 대운 장면의 칸 하나(앞·지금·다음). 나이는 싣지 않는다. */
export interface StoryDecadeCell {
  role: "past" | "now" | "next";
  terrain: DecadeTerrain;
  /** 다음 칸의 시작 연도(지금 칸의 연도는 StoryDecade.years, 지나온 칸은 연도 없이 흐리게) */
  startYear: number | null;
}

/** 지금의 대운 장면이 그리는 글과 칸(화면 고정 글 — 숫자를 쓴다). */
export interface StoryDecade {
  /** "지금의 대운" · "곧 시작될 첫 대운" · "지나온 대운"(열한 번째 대운이 끝난 뒤) */
  title: string;
  /** [시작 연도, 시작 연도 + 9] — 끝 연도(다음 대운 전환일의 연도)를 쓰면 열한 해로 읽힌다. 지나온 뒤면 null */
  years: [number, number] | null;
  /** 다음 대운이 지금보다 편안하면(지금은 보탬 쪽이 아니고 다음은 보탬 쪽) 그 시작 연도. 아니거나 다음이 노년이면 null */
  calmerNextYear: number | null;
  /**
   * 앞·지금·다음 칸(왼쪽부터). 지나온 칸은 바로 앞 대운이 있고 노년(76세~)에 시작하지 않을 때만, 다음 칸은 더 편안해질 때만
   * (calmerNextYear와 같은 조건). 지금 칸은 늘 있다.
   */
  cells: StoryDecadeCell[];
}

/** 타고난 모습 장면의 다섯 기운 줄 하나: 겉 글자 수만큼 작은 정령, 없으면 빈 자리. */
export interface StoryElementRow {
  element: Element;
  /** 겉으로 드러난 글자 수(카드 2 오행 지도와 같은 값) */
  count: number;
  /** 생활의 뜻(elementMeaning().short) — 가장 많은 기운과 겉에 없는 기운에만, 나머지는 null */
  meaning: string | null;
}

/** 타고난 모습 장면 그림 글. */
export interface StoryNature {
  /** 목화토금수 순서의 다섯 줄 */
  rows: StoryElementRow[];
  /** 힘의 균형 판정의 짧은 말(여섯 단계) */
  verdict: string;
  /** "사회에서 쓰이는 방식 · 일에서 맡는 역할과 책임"(타고난 틀의 규칙 → 십신 축의 일상 주제, 격 이름 없음) */
  useLine: string;
}

/** 무거운 짐·나를 돕는 기운 장면이 기운 이름 옆에 작게 그리는 생활의 뜻과 이 사주만의 사실(화면 고정 글). */
export interface StoryMeanings {
  burden: string;
  meeting: string;
  /** 짐 기운의 겉 글자 수(보따리 크기와 글판 "물 2 · 책임·남의 기대") */
  burdenCount: number;
  /** 짐 기운이 곧 나를 돕는 기운인가(두 장면을 한 이야기로 그린다) */
  burdenIsMeeting: boolean;
}

/** 고민 장면 배지(화면 고정 글): "태어난 달의 힘" + 그 고민에서 드러나기 쉬운 모양. '그 밖'은 카드 3 방향. */
export interface ConcernBadge {
  label: string;
  text: string;
}

export interface Storyboard {
  scenes: ScenePlan[];
  /** 첫 장면 큰 글: 날씨 + 계절 + 캐릭터, 예: "얼어붙은 늦겨울의 등불"(맺음 카드 이름표도 같은 말) */
  plateName: string;
  /** 첫 장면의 작은 고민 칩: "돈 고민". 고민이 없으면 null */
  concernLabel: string | null;
  /** 고민 장면 배지(고민 종류가 있을 때만) */
  concernBadge: ConcernBadge | null;
  /** 타고난 모습 장면의 다섯 기운 줄과 글판 */
  nature: StoryNature;
  /** 달마다 할 일 장면의 문들(0~3개, windowFacts 순서). 그 장면이 없으면 빈 목록 */
  doors: StoryDoor[];
  /** 지금의 대운 장면 그림 글 */
  decade: StoryDecade;
  meanings: StoryMeanings;
  /** 장면 사이 전환 하나의 길이(초) */
  transitionSeconds: number;
  /** 장면 + 전환 합계(초). 상한 60, 목표 58 이하 */
  totalSeconds: number;
  helpCard: HelpCard | null;
  /** 고민 장면 자막 규칙(고민 종류가 있을 때만) */
  concernRule: string | null;
}

export const VIDEO_MAX_SECONDS = 60;
export const VIDEO_TARGET_SECONDS = 58;
export const TRANSITION_SECONDS = 0.5;
export const CAPTION_LINE_CHARS: [number, number] = [12, 22];
export const CAPTION_SCENE_MAX_CHARS = 44;

/** 장면 길이(초, P20). 달마다 할 일은 문 수에 따라 7·6·5초(monthsSeconds). */
export const SCENE_SECONDS = {
  hook: 3,
  nature: 7,
  // 6초면 자막 합계 상한이 37자라 실측에서 모델이 한두 자씩 자주 넘겼다(2026-11-29) → 7초(44자). 전체는 56.5초로 상한 안.
  burden: 7,
  concern: 7,
  meeting: 7,
  decade: 8,
  ritual: 7,
} as const satisfies Partial<Record<SceneId, number>>;

/** 맺음 장면 끝에서 움직임을 멈추는 길이(초) — 캡처용 정지 화면(P20). */
export const RITUAL_FREEZE_SECONDS = 3;

/** 문 수 → 달마다 할 일 장면 길이(초). */
export function monthsSeconds(count: number): number {
  return count >= 3 ? 7 : count === 2 ? 6 : 5;
}

/** 대운을 자막에서 부르는 말. 지금의 대운 장면에만 쓰고(꼭 넣음), 다른 장면에는 쓰지 않는다(W21 decade-scene). */
export const DECADE_TERM = "대운";

const CONCERN_SCENES: Record<ConcernKind, { name: string; visual: string }> = {
  love: { name: "마주 보는 두 마음", visual: "마주 선 두 그림자와 그 사이의 거리" },
  work: { name: "나의 작업대", visual: "캐릭터의 작업대와 손에 든 도구 하나" },
  money: { name: "주머니와 저울", visual: "새는 곳을 막은 주머니와 기울기를 고르는 저울" },
  people: { name: "길동무와 짐", visual: "함께 걷는 길동무와 나눠 든 짐" },
  other: { name: "거울 연못", visual: "캐릭터가 비친 잔잔한 연못" },
};

const SUPPORT_TONES: readonly ToneKey[] = ["support", "lean_support"];

/** 힘의 균형 판정의 짧은 말(타고난 모습 장면의 그림 글 — 카드 3 큰 글씨와 같은 뜻). */
export const VERDICT_SHORT: Record<ForceVerdict, string> = {
  "매우 강한 신강": "스스로 서는 힘이 아주 큰 편",
  신강: "스스로 서는 힘이 큰 편",
  "중화에 가까운 신강": "안팎의 힘이 고른 편",
  "중화에 가까운 신약": "안팎의 힘이 고른 편",
  신약: "곁의 힘을 받아 크는 편",
  "매우 약한 신약": "곁의 힘을 많이 받아 크는 편",
};

/** 짐 기운이 힘의 균형으로도 무겁고, 돕는 기운도 아닐 때만 쓰는 말(그 밖에는 '무겁기만 하다'는 말을 재료에 두지 않는다). */
export const BURDEN_HEAVY = "이 사주에서는 실제로 무겁게 느껴지기 쉬워요. 혼자 다 지지 않는 쪽으로 말해요";

/** 짐 기운이 곧 나를 돕는 기운일 때의 장면 이름과 그림 글(C3). */
export const SAME_BURDEN_MEETING = {
  burdenName: "아직 무거운 짐",
  meetingName: "그 무게가 힘이 될 때",
  meetingMeaning: "알맞으면 나를 세우는 힘",
} as const;

/** 타고난 틀(격국)의 규칙 → 십신 축. 격 이름은 화면·자막에 쓰지 않고 축의 일상 주제(AXIS_TOPICS)만 쓴다. */
export const STRUCTURE_AXIS: Record<StructureRule, Axis> = {
  정관: "관성",
  칠살: "관성",
  재: "재성",
  인수: "인성",
  식신: "식상",
  상관: "식상",
  양인: "비겁",
  록겁: "비겁",
};

/** 타고난 모습 장면 글판의 머리말. */
export const NATURE_USE_PREFIX = "사회에서 쓰이는 방식";

/** 고민 장면 배지 머리말: 월지 십신(태어난 달이 주는 힘)의 축으로 고른 모양. */
export const CONCERN_BADGE_LABEL = "태어난 달의 힘";
/** '그 밖' 고민은 모양 표가 없어 카드 3의 방향 큰 글씨를 배지로 그린다. */
export const CONCERN_DIRECTION_LABEL = "고민의 방향";

/** 이웃한 문의 할 일 낱말이 같으면 둘째 문은 흐름 말(TONE_MONTH_WORDS). 셋째도 같으면 다시 할 일 낱말. */
export function doorActions(toneKeys: readonly ToneKey[]): string[] {
  const out: string[] = [];
  toneKeys.forEach((key, i) => {
    const previous = toneKeys[i - 1];
    const repeated = previous === key && out[i - 1] === TONE_ACTIONS[key];
    out.push(repeated ? TONE_MONTH_WORDS[key] : TONE_ACTIONS[key]);
  });
  return out;
}

/** 기운 장면 재료 끝에 붙이는 주의: 기운 이름만 말하지 말고 생활의 뜻으로. */
export const MEANING_NOTE =
  "주의: '물 기운'처럼 기운 이름에서 멈추지 말고, 위의 '생활에서는' 뜻으로 독자의 일상에 닿게 풀어 말해요.";
/** 대운 장면 밖 재료의 주의(연도·대운은 그 장면 그림이 맡는다). */
const NO_DECADE_NOTE = "연도나 시절, 큰 운의 흐름 이야기는 이 장면에서 빼요.";
/** 지금 사정을 맞히는 척하는 문장(바넘·W15 취지)을 막는 주의. */
const NO_DIAGNOSIS = "독자의 지금 사정이나 마음은 짐작으로 단정 짓지 않아요(독자가 알려 주지 않은 일이에요).";
/** 위로 문장은 무거운 짐 장면에서만(P20). */
const COMFORT_ONLY_HERE =
  "위로하는 말('괜찮아요'·'~지 않아도 돼요' 같은 말)은 영상 전체에서 이 장면에만 한 번 써요.";

function rule(
  seconds: number,
  lines: [number, number],
  mustInclude: string[] = [],
  decade: CaptionRule["decade"] = "forbidden",
): CaptionRule {
  // 모바일 읽기 속도(초당 여섯 자 안팎)에 맞춰 장면 길이로 상한을 줄인다.
  const maxChars = Math.min(CAPTION_SCENE_MAX_CHARS, Math.floor(seconds * 6.3));
  return { lines, maxChars, lineChars: CAPTION_LINE_CHARS, mustInclude, decade };
}

/** 힘의 균형(억부)에서 이 오행의 자리. 다섯 자리가 다섯 오행을 하나씩 맡는다. */
function roleOf(reading: FullReading, element: Element): RoleName {
  const roles = reading.story.force.roles;
  return (Object.keys(roles) as RoleName[]).find((name) => roles[name].element === element) ?? "한신";
}

/** 겉 글자 수 → 자막 재료 말(숫자 없음): "이 사주에 셋(많은 편)". */
function presence(count: number): string {
  if (count === 0) return "이 사주 겉에는 없어요(적은 편)";
  return `이 사주에 ${countWord(count)}${count >= 3 ? "(많은 편)" : count === 1 ? "(적은 편)" : ""}`;
}

// ── 첫 장면 ───────────────────────────────────────────────────

/**
 * 첫 장면 큰 글: 날씨 말(관형형 "얼어붙은") + 계절 이름 + '의' + 캐릭터 → "얼어붙은 늦겨울의 등불".
 * 날씨 말은 saju-core 조후 표(SEASONS)의 열두 가지가 모두 'ㄴ' 받침 관형형이라 그대로 이어 쓴다(정답 입력 전체를 테스트로 확인).
 */
export function characterPlate(season: { weather: string; label: string }, character: string): string {
  return `${season.weather} ${season.label}의 ${character}`;
}

/** 첫 장면 재료. 고민이 있으면 고민 낱말 + 이름, 없으면 이 사람만의 사실 하나(가장 많은 기운 하나, 아니면 힘의 균형). */
function hookMaterial(reading: FullReading, plate: string, concern: Concern): string[] {
  const name = `캐릭터 이름(화면이 크게 그려요): ${plate}`;
  if (concern) {
    const word = CONCERN_LABELS[concern.kind];
    return [
      `고민 종류: ${word}`,
      name,
      `주의: 고민 낱말과 캐릭터 이름을 한 줄에 담아요. 줄이 넘치면 날씨 말이나 계절 말을 덜어요. ${NO_DIAGNOSIS}`,
    ];
  }
  const surface = surfaceElements(reading);
  const me = reading.story.dayMaster.element;
  const [top] = surface.tops;
  const fact =
    surface.tops.length === 1 && top
      ? `가장 많은 기운: ${elementWord(top)} ${countWord(surface.counts[top])} — 생활에서는 ${elementMeaning(me, top).long}`
      : `힘의 균형: ${VERDICT_SHORT[reading.story.force.verdict]}`;
  return [
    name,
    `이 사람만의 사실: ${fact}`,
    `주의: 캐릭터 이름을 그대로 다시 읽지 말고(화면이 그려요) 위 사실 하나를 한 줄로 말해요. 캐릭터를 부르는 말은 짧게 붙여도 돼요. ${NO_DIAGNOSIS}`,
  ];
}

// ── 타고난 모습 ─────────────────────────────────────────────────

/** 타고난 모습 장면 그림 글: 다섯 기운 줄(가장 많은 기운·겉에 없는 기운에만 생활의 뜻), 판정, 사회에서 쓰이는 방식. */
export function storyNature(reading: Pick<FullReading, "chart" | "story" | "luck">): StoryNature {
  const surface = surfaceElements(reading);
  const me = reading.story.dayMaster.element;
  // 가장 많은 기운이 셋 이상 겹치면 '가장 많다'를 짚지 않는다(카드 2의 '비슷하게 많아요'와 같은 경우).
  const tops = surface.tops.length <= 2 ? surface.tops : [];
  const rows = ELEMENT_ORDER.map((element) => {
    const count = surface.counts[element];
    const labelled = count === 0 || tops.includes(element);
    return { element, count, meaning: labelled ? elementMeaning(me, element).short : null };
  });
  const axis = STRUCTURE_AXIS[reading.story.structure.rule];
  return {
    rows,
    verdict: VERDICT_SHORT[reading.story.force.verdict],
    useLine: `${NATURE_USE_PREFIX} · ${AXIS_TOPICS[axis]}`,
  };
}

function natureMaterial(reading: FullReading, goodPrimary: Element): string[] {
  const surface = surfaceElements(reading);
  const me = reading.story.dayMaster.element;
  const strong = reading.story.force.side === "신강";
  const tops = surface.tops.length <= 2 ? surface.tops : [];
  const zero = ELEMENT_ORDER.filter((e) => surface.counts[e] === 0);
  const lines: string[] = [];
  if (tops.length > 0) {
    const each = tops.map(
      (e) => `${elementWord(e)} ${countWord(surface.counts[e])}(생활에서는 ${elementMeaning(me, e).long})`,
    );
    lines.push(`이 사주에서 가장 많이 드러난 기운: ${each.join(" · ")}`);
  } else if (surface.tops.length > 0) {
    // 셋 이상이 같은 수로 가장 많으면 한 기운을 짚지 않고 개수만 함께 말한다.
    const [first] = surface.tops;
    lines.push(
      `이 사주에서 가장 많이 드러난 기운: ${attachParticle(surface.tops.map(elementWord).join("·"), "이", "가")} ${countWord(first ? surface.counts[first] : 0)}씩 비슷해요(한 기운이 두드러지지 않아요)`,
    );
  } else {
    lines.push("이 사주에서 가장 많이 드러난 기운: 다섯 기운이 고르게 있어요");
  }
  for (const element of zero) {
    const helping = element === goodPrimary;
    lines.push(
      `이 사주 겉에 없는 기운: ${elementWord(element)}(생활에서는 ${elementMeaning(me, element).long})${
        helping ? " — 뒤 장면의 '나를 돕는 기운'이라, 모자람으로 나무라지 말고 담담히 짚기만 해요" : ""
      }`,
    );
  }
  lines.push(
    `힘의 균형: ${VERDICT_SHORT[reading.story.force.verdict]} — ${
      strong
        ? "혼자서도 버티는 쪽이라, 곁의 힘은 많을수록 좋기보다 알맞을 때 좋아요"
        : "곁의 힘을 받을 때 크는 쪽이라, 곁의 사람·배움이 실제로 힘이 돼요"
    }`,
  );
  lines.push(
    "주의: 첫 줄은 위 기운의 개수를 한글 수 낱말(하나·둘·셋…, 없으면 '없어요')로 생활에서 드러나는 힘과 함께 말하고, 둘째 줄은 힘의 균형이 일상에서 어떻게 쓰이는지 한 방향으로 자신 있게 말해요. 단순 개수 보고서처럼 쓰지 말고 '~하면서도 ~해요'처럼 반대 성격을 한 문장에 나란히 놓지 않고, 성격·기질 묘사는 빼요.",
    MEANING_NOTE,
  );
  return lines;
}

// ── 고민 장면 ─────────────────────────────────────────────────

/** 고민 종류 × 축 → 드러나는 모양. '그 밖'은 표가 없다(null). */
function shapeOf(kind: ConcernKind, axis: Axis): string | null {
  return kind === "other" ? null : CONCERN_SHAPES[kind][axis];
}

/** 고민 장면 배지: 태어난 달의 힘(월지 십신의 축) × 고민 종류의 모양. '그 밖'은 카드 3 방향 큰 글씨. */
export function concernBadge(reading: Pick<FullReading, "story" | "luck">, kind: ConcernKind): ConcernBadge {
  const shape = shapeOf(kind, axisOf(reading.story.skeleton.monthTenGod));
  if (shape) return { label: CONCERN_BADGE_LABEL, text: shape };
  return {
    label: CONCERN_DIRECTION_LABEL,
    text: DIRECTIONS[kind][reading.luck.summaryPick.toneGroup].headline,
  };
}

function concernMaterial(reading: FullReading, kind: ConcernKind, goodPrimary: Element): string[] {
  const direction = DIRECTIONS[kind][reading.luck.summaryPick.toneGroup].headline;
  const monthAxis = axisOf(reading.story.skeleton.monthTenGod);
  const goodAxis: Category = categoryOfElement(reading.story.dayMaster.element, goodPrimary);
  const shown = shapeOf(kind, monthAxis);
  const keep = shapeOf(kind, goodAxis);
  const guard = `고민 종류만 보고 누구에게나 할 수 있는 일반 조언은 쓰지 않고, 위 재료에서 나온 말만 써요. ${NO_DIAGNOSIS}`;
  if (!shown || !keep) {
    return [
      `고민 종류: ${CONCERN_LABELS[kind]}`,
      `이 고민을 볼 방향: ${direction}`,
      `주의: 위 방향을 생활에서 해 볼 수 있는 말로 풀어요. ${guard}`,
    ];
  }
  return [
    `고민 종류: ${CONCERN_LABELS[kind]}`,
    `태어난 달의 힘으로 본, 이 고민에서 드러나기 쉬운 모양: ${shown}`,
    goodAxis === monthAxis ? `남겨 둘 방향: ${direction}` : `남겨 둘 것(나를 돕는 기운 쪽의 모양): ${keep}`,
    `주의: 첫 줄은 위 모양이 드러나기 쉽다는 말('~하기 쉬워요', '~할 때 힘이 나요')로, 둘째 줄은 남겨 둘 것으로 써요. 독자에게 지금 그런 일이 있다고 쓰지 않아요. ${guard}`,
  ];
}

// ── 지금의 대운 ─────────────────────────────────────────────────

/** 다음 대운이 지금보다 편안한가: 지금은 보탬 쪽이 아니고 다음은 보탬 쪽, 다음이 노년(수명을 가정하지 않음)이 아님. */
function calmerNext(now: NowDecade): DecadeFacts | null {
  if (now.kind !== "now" || !now.next) return null;
  const { decade, next } = now;
  if (SUPPORT_TONES.includes(decade.toneKey) || !SUPPORT_TONES.includes(next.toneKey)) return null;
  return next.lifeStage === "elder" ? null : next;
}

/** 바로 앞 대운(지나온 칸). 앞 대운이 없거나 노년(76세~)에 시작했으면 null. */
function previousDecade(
  reading: Pick<FullReading, "story">,
  now: NowDecade,
): { toneKey: ToneKey; startAge: number } | null {
  if (now.kind !== "now") return null;
  const decades = reading.story.decades;
  const index = decades.findIndex((d) => d.transitionDate === now.decade.transitionDate);
  const previous = index > 0 ? decades[index - 1] : undefined;
  if (!previous || previous.startAge >= ELDER_FROM_AGE) return null;
  return { toneKey: previous.toneKey, startAge: previous.startAge };
}

/** 지금의 대운 장면 그림 글과 칸. */
export function storyDecade(reading: Pick<FullReading, "chart" | "luck" | "story">): StoryDecade {
  const now = nowDecade(reading);
  if (now.kind === "after") {
    return {
      title: "지나온 대운",
      years: null,
      calmerNextYear: null,
      cells: [{ role: "now", terrain: "flat", startYear: null }],
    };
  }
  const { startYear, toneKey } = now.decade;
  const previous = previousDecade(reading, now);
  const next = calmerNext(now);
  const cells: StoryDecadeCell[] = [
    ...(previous
      ? [{ role: "past" as const, terrain: TONE_TERRAIN[previous.toneKey], startYear: null }]
      : []),
    { role: "now", terrain: TONE_TERRAIN[toneKey], startYear },
    ...(next
      ? [{ role: "next" as const, terrain: TONE_TERRAIN[next.toneKey], startYear: next.startYear }]
      : []),
  ];
  return {
    title: now.kind === "now" ? "지금의 대운" : "곧 시작될 첫 대운",
    years: [startYear, startYear + 9],
    calmerNextYear: next?.startYear ?? null,
    cells,
  };
}

/** 지금의 대운 자막 둘째 줄로 쓰는 대비(코드가 하나만 고른다). */
export type DecadeContrastKind =
  | "calmer-next"
  | "decade-up-months-down"
  | "decade-down-months-up"
  | "good-absent"
  | "burden-most";

export interface DecadeContrast {
  kind: DecadeContrastKind;
  /** 재료에 그대로 넣는 대비 한 절(숫자 없음) */
  clause: string;
}

/** 다가오는 달들의 무리(과반일 때만): 보탬 쪽·짐 쪽, 아니면 null. */
function monthsLean(windows: readonly WindowFacts[]): "support" | "burden" | null {
  const groups = windows.map((w) => toneGroupOfKey(w.toneKey));
  const count = (group: string) => groups.filter((g) => g === group).length;
  if (count("support") * 2 > groups.length) return "support";
  if (count("burden") * 2 > groups.length) return "burden";
  return null;
}

/**
 * 지금의 대운 장면 둘째 줄의 대비 한 가지(차례대로 처음 맞는 것): 더 편안한 다음 대운(화면의 다음 칸) → 대운과 다가오는 달들의
 * 무리가 반대 → 나를 돕는 기운이 사주 겉에 없음 → 가장 많은 기운이 짐 기운. 맞는 것이 없으면 null(둘째 줄은 힘을 쓰는 법).
 * 지나온 대운은 대비에 쓰지 않는다(지나온 고비를 세지 않는다).
 */
export function decadeContrast(reading: FullReading): DecadeContrast | null {
  const now = nowDecade(reading);
  if (now.kind === "after") return null;
  if (calmerNext(now)) {
    return { kind: "calmer-next", clause: "다음 대운은 지금보다 더 편안한 흐름이에요(화면의 다음 칸)" };
  }
  const decadeGroup = toneGroupOfKey(now.decade.toneKey);
  const months = monthsLean(windowFacts(reading));
  if (decadeGroup === "support" && months === "burden") {
    return {
      kind: "decade-up-months-down",
      clause: "대운은 보탬이 되는 쪽인데, 다가오는 달들은 속도를 줄이는 쪽이에요",
    };
  }
  if (decadeGroup === "burden" && months === "support") {
    return {
      kind: "decade-down-months-up",
      clause: "대운은 무거운 쪽인데, 다가오는 달들은 거들어 주는 쪽이에요",
    };
  }
  const cast = reading.cast;
  const surface = surfaceElements(reading);
  const good = goodFacts(reading);
  const me = reading.story.dayMaster.element;
  if (surface.counts[good.primary] === 0) {
    return {
      kind: "good-absent",
      clause: `나를 돕는 기운(${elementWord(good.primary)} — ${elementMeaning(me, good.primary).short})은 이 사주 겉에 없어요. 대운의 흐름과 따로, 그 기운은 생활에서 채워 가는 쪽이에요`,
    };
  }
  if (cast && surface.tops.length === 1 && surface.tops[0] === cast.burden) {
    return {
      kind: "burden-most",
      clause: `이 사주에서 가장 많은 기운이 짐 기운(${elementWord(cast.burden)} — ${elementMeaning(me, cast.burden).short})이에요. 이 대운에서는 맡을 일을 고르는 쪽으로 이어요`,
    };
  }
  return null;
}

/** 지금의 대운 장면 재료(숫자 없음). */
function decadeMaterial(reading: FullReading, now: NowDecade): string[] {
  const note = `주의: 자막에 '${DECADE_TERM}'을 꼭 넣고 늘 '${DECADE_TERM}'이라고 불러요. 연도·숫자·나이는 쓰지 않아요(연도와 대운의 뜻은 화면이 그려요). 지나온 대운 이야기는 빼고, 지나온 고비를 세지 않아요.`;
  if (now.kind === "after") {
    return ["열한 번의 대운을 모두 지나온 시기", "해마다 바뀌는 흐름을 살피는 때", note];
  }
  const { toneKey } = now.decade;
  const which = now.kind === "now" ? "지금 지나는 대운" : "곧 시작될 첫 대운";
  const contrast = decadeContrast(reading);
  return [
    `첫 줄 — ${which}의 흐름: ${TONE_WORDS[toneKey]}(이 흐름에서 힘을 쓰는 법: ${TONE_BADGES[toneKey]})`,
    contrast
      ? `둘째 줄 — 계산이 고른 대비 한 가지: ${contrast.clause}`
      : `둘째 줄 — 이 흐름에서 힘을 쓰는 법을 생활 말로: ${TONE_BADGES[toneKey]}`,
    note,
  ];
}

// ── 나를 돕는 기운 ───────────────────────────────────────────────

/** 좋은 기운을 찾는 첫 렌즈의 '때'(lensWhen). 렌즈 합의가 없으면 힘의 균형. */
function meetingWhen(reading: FullReading): string {
  const good = goodFacts(reading);
  const lens = good.stances[0]?.wantedBy[0] ?? "force";
  return lensWhen(reading.story, lens);
}

// ── 맺음 ─────────────────────────────────────────────────────

function ritualMaterial(
  reading: FullReading,
  goodPrimary: Element,
  first: WindowFacts | undefined,
): string[] {
  const me = reading.story.dayMaster.element;
  const goodWord = elementWord(goodPrimary);
  const verdict = VERDICT_SHORT[reading.story.force.verdict];
  return [
    `이 사주의 핵심 결: ${verdict}`,
    ...(first ? [`이번 달에 할 일: ${TONE_ACTIONS[first.toneKey]}(${TONE_WORDS[first.toneKey]})`] : []),
    `나를 돕는 기운: ${goodWord} — 생활에서는 ${elementMeaning(me, goodPrimary).long}`,
    `마무리 구성(두 줄 권장): 첫 줄은 위 핵심 결(${verdict})과 돕는 기운(${goodWord})의 생활 뜻이 어우러지는 한 줄 정리로 여운을 남기고, 둘째 줄은 ${
      first ? "이번 달 할 일과 같은 방향이면서 " : ""
    }오늘 바로 해 볼 수 있는 작은 행동 하나만 말해요.`,
    "주의: 습관이나 행동을 두 가지 늘어놓지 않아요(행동은 둘째 줄에 하나만). 물건 사기·의식·상담 이야기는 빼요.",
  ];
}

/** 영상을 만들 수 없으면(배역 계산 실패) null — 카드는 그대로 남는다(T15). */
export function buildStoryboard(reading: FullReading, concern: Concern = null): Storyboard | null {
  const { cast, story } = reading;
  if (!cast) return null;
  const character = cast.character;
  const me = cast.element;
  const good = goodFacts(reading);
  const now = nowDecade(reading);
  const windows = windowFacts(reading);
  const burdenMeaning = elementMeaning(me, cast.burden);
  const meetingMeaning = elementMeaning(me, good.primary);
  const counts = reading.chart.elementCounts;
  const burdenCount = counts[cast.burden];
  const burdenRole = roleOf(reading, cast.burden);
  const burdenIsMeeting = cast.burden === good.primary;
  const burdenIsSecondary = !burdenIsMeeting && cast.burden === good.secondary;
  const plateName = characterPlate(story.season, character);
  const nature = storyNature(reading);
  const love = concern?.kind === "love";

  const hook: ScenePlan = {
    id: "hook",
    name: "첫 장면",
    seconds: SCENE_SECONDS.hook,
    mood: "시작",
    visual: `0프레임부터 ${attachParticle(character, "이", "가")} 화면 가운데, 큰 글 '${plateName}'${concern ? ` + 작은 칩 '${CONCERN_LABELS[concern.kind]} 고민'` : ""}`,
    material: hookMaterial(reading, plateName, concern),
    caption: { ...rule(SCENE_SECONDS.hook, [1, 1]), maxChars: CAPTION_LINE_CHARS[1] },
  };
  const natureScene: ScenePlan = {
    id: "nature",
    name: "타고난 모습",
    seconds: SCENE_SECONDS.nature,
    mood: "시작",
    visual: `${story.season.label} 풍경 속 ${character} + 다섯 기운을 개수만큼 줄 세움(${nature.rows
      .map((r) => `${elementWord(r.element)} ${r.count}`)
      .join(" · ")}), 판정 '${nature.verdict}', 글판 '${nature.useLine}'`,
    material: natureMaterial(reading, good.primary),
    caption: rule(SCENE_SECONDS.nature, [1, 2]),
  };
  const burdenAvoided = burdenRole === "기신" || burdenRole === "구신";
  const burden: ScenePlan = {
    id: "burden",
    name: burdenIsMeeting ? SAME_BURDEN_MEETING.burdenName : "무거운 짐",
    seconds: SCENE_SECONDS.burden,
    mood: "고비",
    visual: `개수만큼 커지는 ${elementWord(cast.burden)} 보따리, 글판 '${elementWord(cast.burden)} ${burdenCount} · ${burdenMeaning.short}', 힘들어하는 표정`,
    material: [
      `짐처럼 느껴질 수 있는 기운: ${elementWord(cast.burden)} · ${presence(burdenCount)}`,
      `생활에서는: ${burdenMeaning.long}`,
      `힘의 균형으로 보면: ${ROLE_WORDS[burdenRole]} — ${
        burdenAvoided
          ? burdenIsMeeting || burdenIsSecondary
            ? "한꺼번에 많이 지면 무거워져요"
            : BURDEN_HEAVY
          : burdenRole === "한신"
            ? "무겁게 느껴져도 크게 흔들지는 않아요"
            : "무겁게 느껴져도 알맞게 받으면 나를 다잡아 주는 힘이에요"
      }`,
      ...(burdenIsMeeting
        ? [
            "주의: 이 기운은 뒤 '나를 돕는 기운' 장면의 기운과 같아요. '무겁기만 하다'는 말 대신 '아직은 무겁게 느껴지는' 쪽으로 말해요(다음 장면에서 그 무게가 나를 세우는 힘이 돼요).",
          ]
        : burdenIsSecondary
          ? ["주의: 이 기운은 상황에 따라 나를 돕는 기운이기도 해요. '무겁기만 하다'는 말은 쓰지 않아요."]
          : []),
      `주의: 첫 줄은 개수나 역할을 생활 말로, 둘째 줄은 짐을 덜어 내는 말로 써요. ${COMFORT_ONLY_HERE}`,
      `${MEANING_NOTE} ${NO_DECADE_NOTE}`,
    ],
    caption: rule(SCENE_SECONDS.burden, [1, 2]),
  };
  const meetingShort = burdenIsMeeting ? SAME_BURDEN_MEETING.meetingMeaning : meetingMeaning.short;
  const goodWord = elementWord(good.primary);
  const meeting: ScenePlan = {
    id: "meeting",
    name: burdenIsMeeting ? SAME_BURDEN_MEETING.meetingName : "나를 돕는 기운",
    seconds: SCENE_SECONDS.meeting,
    mood: "평안",
    visual: `${goodWord} 기운이 다가옴(아래 '${meetingShort}')${burdenIsMeeting ? " + 앞 장면의 짐이 발판이 됨" : ""} + 도움 카드(이런 사람 · 힘이 나는 달${love ? "" : " · 이런 띠"})`,
    material: [
      `나를 돕는 기운: ${goodWord}`,
      `생활에서는: ${meetingMeaning.long}`,
      `이럴 때 찾으면 좋아요: ${meetingWhen(reading)}`,
      ...(good.secondary
        ? [
            `상황에 따라 도움이 되는 기운: ${elementWord(good.secondary)}${burdenIsSecondary ? "(앞의 무거운 짐 장면과 같은 기운 — 알맞을 때 돕는다는 쪽으로만)" : ""}`,
          ]
        : []),
      `도와주는 사람: ${ELEMENT_PERSON[good.primary]}`,
      ...(burdenIsMeeting
        ? [
            `주의: 앞 장면 '${SAME_BURDEN_MEETING.burdenName}'과 같은 기운이에요. 부담처럼 느껴지던 ${attachParticle(burdenMeaning.short, "이", "가")} 알맞을 때 나를 세우는 힘이 된다는 쪽으로 말해요.`,
          ]
        : []),
      ...(good.primaryAvoided
        ? [
            "주의: 힘의 균형으로 보면 덜어 낼 쪽이기도 해요. '많을수록 좋다'는 말 대신 알맞게 채우는 쪽으로 말해요.",
          ]
        : []),
      `주의: 한 줄은 '이럴 때'와 기운 낱말(${goodWord})을 함께 말하고, 한 줄은 사람이나 습관 가운데 하나로 일상에 닿게 말해요. 화면의 도움 카드(사람·달·띠)를 그대로 읽지 않아요.`,
      MEANING_NOTE,
    ],
    caption: rule(SCENE_SECONDS.meeting, [1, 2], [goodWord]),
  };
  const decadeLabel = storyDecade(reading);
  const decade: ScenePlan = {
    id: "decade",
    name: decadeLabel.title,
    seconds: SCENE_SECONDS.decade,
    mood: "평안",
    visual: [
      decadeLabel.cells
        .map((cell) =>
          cell.role === "past"
            ? `지나온 대운(흐리게, ${cell.terrain})`
            : cell.role === "next"
              ? `다음 대운 · ${cell.startYear}년부터(${cell.terrain})`
              : `지금${decadeLabel.years ? ` · ${decadeLabel.years[0]}~${decadeLabel.years[1]}년` : ""}(캐릭터, ${cell.terrain})`,
        )
        .join(" | "),
      "10년마다 바뀌는 큰 운의 흐름",
    ].join(" / "),
    material: decadeMaterial(reading, now),
    caption: rule(SCENE_SECONDS.decade, [1, 2], [], "required"),
  };

  const scenes: ScenePlan[] = [hook, natureScene, burden];
  let concernBadgeValue: ConcernBadge | null = null;
  if (concern) {
    const scene = CONCERN_SCENES[concern.kind];
    concernBadgeValue = concernBadge(reading, concern.kind);
    scenes.push({
      id: "concern",
      name: scene.name,
      seconds: SCENE_SECONDS.concern,
      mood: "고비",
      visual: `${scene.visual} + 배지 '${concernBadgeValue.label} · ${concernBadgeValue.text}'`,
      material: concernMaterial(reading, concern.kind, good.primary),
      caption: rule(SCENE_SECONDS.concern, [1, 2]),
    });
  }
  scenes.push(meeting, decade);
  if (windows.length > 0) {
    const seconds = monthsSeconds(windows.length);
    // 자막은 절기 이름·날짜 없이 상대 표현만. 날짜·할 일 낱말·절기 이름은 화면이 문 위에 그린다.
    scenes.push({
      id: "months",
      name: monthsSceneName(windows.length),
      seconds,
      mood: "평안",
      visual: `문 위의 날짜와 할 일(아래 작은 글씨로 절기 이름): ${windows.map((w) => `${monthDay(w.startDate)} · ${TONE_ACTIONS[w.toneKey]}(${w.name})`).join(" / ")}`,
      material: [
        ...windows.map((w) => `${w.relative}에 할 일: ${TONE_ACTIONS[w.toneKey]}(${TONE_WORDS[w.toneKey]})`),
        "첫 줄부터 이번 달에 할 일을 생활 말로 말해요. 장면을 소개하는 문장('할 일을 골라 봤어요' 같은 말)은 쓰지 않아요.",
        "주의: 날짜나 계절 마디의 이름은 쓰지 않고, 위의 말('이번 달' 등)로만 가리켜요. 날짜와 할 일은 화면이 문 위에 그려요.",
      ],
      caption: rule(seconds, [1, 2], ["이번 달"]),
    });
  }
  const first = windows[0];
  scenes.push({
    id: "ritual",
    name: "오늘의 작은 의식",
    seconds: SCENE_SECONDS.ritual,
    mood: "평안",
    visual: `캡처용 정지 카드(끝 ${RITUAL_FREEZE_SECONDS}초 멈춤): 캐릭터 + '${plateName}'${first ? ` + '${monthDay(first.startDate)}부터 · ${TONE_ACTIONS[first.toneKey]}'` : ""} + 자막 + 서비스 이름 + AI 표시`,
    material: ritualMaterial(reading, good.primary, first),
    caption: rule(SCENE_SECONDS.ritual, [1, 2]),
  });

  const sceneSeconds = scenes.reduce((sum, s) => sum + s.seconds, 0);
  const actions = doorActions(windows.map((w) => w.toneKey));
  const helper = cast.helper;
  return {
    scenes,
    plateName,
    concernLabel: concern ? `${CONCERN_LABELS[concern.kind]} 고민` : null,
    concernBadge: concernBadgeValue,
    nature,
    doors: windows.map((w, i) => ({ name: w.name, startDate: w.startDate, action: actions[i] ?? "" })),
    decade: decadeLabel,
    meanings: {
      burden: burdenMeaning.short,
      meeting: meetingShort,
      burdenCount,
      burdenIsMeeting,
    },
    transitionSeconds: TRANSITION_SECONDS,
    totalSeconds: sceneSeconds + TRANSITION_SECONDS * (scenes.length - 1),
    // 도움 카드는 늘 그린다: '이런 사람' 줄은 좋은 기운만으로 정해지고, 띠·달은 도우미 계산이 있을 때만 채운다.
    // 태어난 해는 싣지 않고, 연애 고민이면 띠를 숨긴다(P20).
    helpCard: {
      element: helper?.element ?? good.primary,
      word: elementWord(helper?.element ?? good.primary),
      person: ELEMENT_PERSON[helper?.element ?? good.primary],
      zodiac: helper && !love ? [...helper.zodiac] : [],
      months: helper?.months ?? "",
    },
    concernRule: concern
      ? "고민 글 속 사람 이름·회사 이름·숫자는 자막에 옮기지 않아요. 고민 종류별 금지 표현(W14)을 자막에도 적용해요. 고민 종류만으로 쓸 수 있는 일반 조언은 쓰지 않아요."
      : null,
  };
}

/** 달마다 할 일 장면 이름(문 수에 따라). 영상 견본이 문을 줄일 때도 쓴다. */
export function monthsSceneName(count: number): string {
  if (count >= 3) return "앞으로 석 달, 달마다 할 일";
  return count === 2 ? "앞으로 두 달, 달마다 할 일" : "이번 달에 할 일";
}
