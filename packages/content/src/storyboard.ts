// ② 숏폼 장면 계획. 장면·배역·그림은 계산이 정하고, AI는 장면마다 자막만 쓴다. docs/content/design.md 4장.
// AI에 주는 재료(material)는 쉬운 말 · 한자 0자 · 숫자 0자. 연도·날짜·도움 카드(띠·달·해)는 화면이 그린다.
// 2026-11-29 장면 재구성(결정 P15, 사용자 피드백):
// - 대운은 '지금의 대운' 장면 하나에서만, 늘 '대운'이라고 부른다('십 년'·'열 해'·'10년'은 자막에 없음 — 세 장면에 흩어져
//   '십 년'·'대운'·'십 년 대운'으로 말이 갈렸다). 연도("2025~2034년")와 대운 풀이는 그 장면 그림이 그린다(Storyboard.decade).
// - 기운 장면(타고난 모습·무거운 짐·나를 돕는 기운)은 그 기운이 생활에서 무엇인지(elementMeaning)를 재료로 주고, 화면도
//   기운 이름 아래에 작게 그린다(Storyboard.meanings).
// - '갈림길'(무엇을 고르는지 몰랐다)은 '지금의 대운'으로, '다가오는 문'(왜 나오는지 몰랐다)은 '앞으로 석 달, 달마다 할 일'로
//   바꾸고 문마다 날짜 + 할 일 낱말을 그린다. 평안한 들판 장면은 뺐다.
// 6단계 리뷰 뒤(2026-11-29):
// - 타고난 모습·무거운 짐 장면은 배역(비겁·인성 / 관성)이 같아 모든 사람에게 뜻이 같았다(Fable C2) → 배역 규칙은 그대로 두고,
//   그 기운이 이 사주에 실제로 몇 개 있는지·힘의 균형 판정·힘의 균형으로 본 짐 기운의 쪽을 재료와 그림 글(StoryMeanings)에 더한다.
// - 짐 기운 = 나를 돕는 기운인 경우(정답 데이터 약 34%, C3)는 두 장면을 한 이야기로 묶는다: '아직 무거운 짐' → '그 무게가 힘이 될 때'.
// - 좋은 기운을 힘의 균형은 덜어 낼 쪽으로 보면(C1) 영상 재료도 '알맞게'로만 말한다.
// - 이웃한 문의 할 일 낱말이 같으면 둘째 문에는 흐름 말을 쓴다(Grok). 자막 재료의 예시 문장은 뺐다(C9 — 그대로 굳었다).
import {
  attachParticle,
  type Element,
  type ForceVerdict,
  type RoleName,
  type ToneKey,
} from "@paseo/saju-core";
import { CONCERN_LABELS, type Concern, type ConcernKind } from "./concern";
import { type DecadeFacts, goodFacts, type NowDecade, nowDecade, windowFacts } from "./facts";
import { ROLE_WORDS } from "./plain";
import type { FullReading } from "./reading";
import { temperamentLine } from "./temperament";
import {
  countWord,
  ELEMENT_PERSON,
  elementMeaning,
  elementWord,
  isIt,
  joinWords,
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

/** 나를 돕는 기운 장면 위에 화면이 겹쳐 그리는 도움 카드. AI 자막 재료에는 넣지 않는다(W07). */
export interface HelpCard {
  element: Element;
  word: string;
  /** 그 기운을 가진 사람이 어떤 사람인지(ELEMENT_PERSON). 늘 있다. */
  person: string;
  /** 띠·달·태어난 해는 배역 계산에 도우미가 있을 때만(없으면 빈 값) */
  zodiac: string[];
  months: string;
  years: number[];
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

/** 지금의 대운 장면이 그리는 글(화면 고정 글 — 숫자를 쓴다). */
export interface StoryDecade {
  /** "지금의 대운" · "곧 시작될 첫 대운" · "지나온 대운"(열한 번째 대운이 끝난 뒤) */
  title: string;
  /** [시작 연도, 시작 연도 + 9] — 끝 연도(다음 대운 전환일의 연도)를 쓰면 열한 해로 읽힌다. 지나온 뒤면 null */
  years: [number, number] | null;
  /** 다음 대운이 지금보다 편안하면(지금은 보탬 쪽이 아니고 다음은 보탬 쪽) 그 시작 연도. 아니거나 다음이 노년이면 null */
  calmerNextYear: number | null;
}

/** 기운 장면이 기운 이름 아래 작게 그리는 생활의 뜻(elementMeaning().short)과 이 사주만의 사실(화면 고정 글). */
export interface StoryMeanings {
  companions: [string, string];
  burden: string;
  meeting: string;
  /** 겉으로 드러난 글자 수(카드 2 오행 지도와 같은 값): 곁의 두 기운과 짐 기운 */
  counts: { companions: [number, number]; burden: number };
  /** 타고난 모습 장면 머리글 아래: 힘의 균형 판정의 짧은 말(여섯 단계) */
  verdict: string;
  /** 무거운 짐 장면 기운 이름 아래 둘째 줄: 힘의 균형으로 본 그 기운 */
  burdenNote: string;
  /** 짐 기운이 곧 나를 돕는 기운인가(두 장면을 한 이야기로 그린다) */
  burdenIsMeeting: boolean;
}

export interface Storyboard {
  scenes: ScenePlan[];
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

/** 대운을 자막에서 부르는 말. 지금의 대운 장면에만 쓰고(꼭 넣음), 다른 장면에는 쓰지 않는다(W21 decade-scene). */
export const DECADE_TERM = "대운";

const CONCERN_SCENES: Record<ConcernKind, { name: string; visual: string }> = {
  love: { name: "마주 보는 두 마음", visual: "마주 선 두 그림자와 그 사이의 거리" },
  work: { name: "나의 작업대", visual: "캐릭터의 작업대와 손에 든 도구 하나" },
  money: { name: "주머니와 저울", visual: "새는 곳을 막은 주머니와 기울기를 고르는 저울" },
  people: { name: "길동무와 짐", visual: "함께 걷는 길동무와 나눠 든 짐" },
  other: { name: "거울 연못", visual: "캐릭터가 비친 잔잔한 연못" },
};

const SEASON_OF_ELEMENT: Record<Element, string> = {
  목: "봄",
  화: "여름",
  토: "계절이 바뀌는 무렵",
  금: "가을",
  수: "겨울",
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

/** 힘의 균형으로 본 짐 기운(무거운 짐 장면의 그림 글 둘째 줄). */
export const BURDEN_ROLE_NOTES: Record<RoleName, string> = {
  용신: "힘의 균형으로는 나를 다잡아 주는 쪽",
  희신: "힘의 균형으로는 나를 다잡아 주는 쪽",
  기신: "힘의 균형으로도 무거운 쪽",
  구신: "힘의 균형으로도 무거운 쪽",
  한신: "힘의 균형으로는 크게 흔들지 않는 쪽",
};

/** 짐 기운이 힘의 균형으로도 무겁고, 돕는 기운도 아닐 때만 쓰는 말(그 밖에는 '무겁기만 하다'는 말을 재료에 두지 않는다). */
export const BURDEN_HEAVY = "이 사주에서는 실제로 무겁게 느껴지기 쉬워요. 혼자 다 지지 않는 쪽으로 말해요";

/** 짐 기운이 곧 나를 돕는 기운일 때의 장면 이름과 그림 글(C3). */
export const SAME_BURDEN_MEETING = {
  burdenName: "아직 무거운 짐",
  meetingName: "그 무게가 힘이 될 때",
  meetingMeaning: "알맞으면 나를 세우는 힘",
} as const;

/** 겉 글자 수 → 자막 재료 말(숫자 없음): "이 사주에 셋(많은 편)". */
function presence(count: number): string {
  if (count === 0) return "이 사주 겉에는 없어요(적은 편)";
  return `이 사주에 ${countWord(count)}${count >= 3 ? "(많은 편)" : count === 1 ? "(적은 편)" : ""}`;
}

/** 힘의 균형(억부)에서 이 오행의 자리. 다섯 자리가 다섯 오행을 하나씩 맡는다. */
function roleOf(reading: FullReading, element: Element): RoleName {
  const roles = reading.story.force.roles;
  return (Object.keys(roles) as RoleName[]).find((name) => roles[name].element === element) ?? "한신";
}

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

/** 다음 대운이 지금보다 편안한가: 지금은 보탬 쪽이 아니고 다음은 보탬 쪽, 다음이 노년(수명을 가정하지 않음)이 아님. */
function calmerNext(now: NowDecade): DecadeFacts | null {
  if (now.kind !== "now" || !now.next) return null;
  const { decade, next } = now;
  if (SUPPORT_TONES.includes(decade.toneKey) || !SUPPORT_TONES.includes(next.toneKey)) return null;
  return next.lifeStage === "elder" ? null : next;
}

/** 지금의 대운 장면 그림 글. */
export function storyDecade(reading: Pick<FullReading, "chart" | "luck">): StoryDecade {
  const now = nowDecade(reading);
  if (now.kind === "after") return { title: "지나온 대운", years: null, calmerNextYear: null };
  const { startYear } = now.decade;
  return {
    title: now.kind === "now" ? "지금의 대운" : "곧 시작될 첫 대운",
    years: [startYear, startYear + 9],
    calmerNextYear: calmerNext(now)?.startYear ?? null,
  };
}

/** 지금의 대운 장면 재료(숫자 없음). */
function decadeMaterial(now: NowDecade): string[] {
  const note = `주의: 자막에 '${DECADE_TERM}'을 꼭 넣고 늘 '${DECADE_TERM}'이라고 불러요. 연도·숫자는 쓰지 않아요(연도와 대운의 뜻은 화면이 그려요).`;
  if (now.kind === "after") {
    return ["열한 번의 대운을 모두 지나온 시기", "해마다 바뀌는 흐름을 살피는 때", note];
  }
  const { toneKey } = now.decade;
  const which = now.kind === "now" ? "지금 지나는 대운" : "곧 시작될 첫 대운";
  const next = calmerNext(now);
  return [
    `${which}의 흐름: ${TONE_WORDS[toneKey]}`,
    `이 흐름에서 힘을 쓰는 법: ${TONE_BADGES[toneKey]}`,
    ...(next ? ["다음 대운: 지금보다 더 편안한 흐름(시작 연도는 화면이 보여 줘요)"] : []),
    note,
  ];
}

/** 첫 장면 재료. 고민이 없으면 캐릭터 소개 한 줄("당신은 늦여름의 등불이에요"). */
function hookMaterial(reading: FullReading, character: string, concern: Concern): string[] {
  if (concern) return [`캐릭터: ${character}`, `${CONCERN_LABELS[concern.kind]} 고민을 안고 온 오늘`];
  const season = reading.story.season.label;
  return [
    `캐릭터: ${character}`,
    `태어난 계절: ${season}`,
    `예: '당신은 ${season}의 ${isIt(character)}'처럼 독자를 캐릭터로 소개해요.`,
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
  const [same, mother] = cast.companions;
  const companionMeanings = [elementMeaning(me, same), elementMeaning(me, mother)] as const;
  const burdenMeaning = elementMeaning(me, cast.burden);
  const meetingMeaning = elementMeaning(me, good.primary);
  const temperament = temperamentLine(cast.stemKo, reading.luck.summaryPick.strong);
  const counts = reading.chart.elementCounts;
  const companionCounts: [number, number] = [counts[same], counts[mother]];
  const burdenCount = counts[cast.burden];
  const burdenRole = roleOf(reading, cast.burden);
  const burdenIsMeeting = cast.burden === good.primary;
  const burdenIsSecondary = !burdenIsMeeting && cast.burden === good.secondary;
  const strong = story.force.side === "신강";
  const topElement = story.force.elementRank[0];

  const hook: ScenePlan = {
    id: "hook",
    name: "첫 장면",
    seconds: 3,
    mood: "시작",
    visual: `${attachParticle(character, "이", "가")} 화면 가운데 등장, 첫 자막 한 줄`,
    material: hookMaterial(reading, character, concern),
    caption: { ...rule(3, [1, 1]), maxChars: CAPTION_LINE_CHARS[1] },
  };
  const nature: ScenePlan = {
    id: "nature",
    name: "타고난 모습",
    seconds: 7,
    mood: "시작",
    visual: `${story.season.label} 풍경 속 ${character}, 곁의 ${joinWords(cast.companions.map(elementWord))}(기운 이름 아래 생활의 뜻)`,
    material: [
      ...cast.companions.map(
        (element, i) =>
          `곁에서 힘이 되는 기운: ${elementWord(element)} — 생활에서는 ${companionMeanings[i]?.long ?? ""} · ${presence(companionCounts[i] ?? 0)}`,
      ),
      `힘의 균형: ${VERDICT_SHORT[story.force.verdict]} — ${
        strong
          ? "혼자서도 버티는 쪽이라, 곁의 힘은 많을수록 좋기보다 알맞을 때 좋아요"
          : "곁의 힘을 받을 때 크는 쪽이라, 곁의 사람·배움이 실제로 힘이 돼요"
      }`,
      ...(topElement && !cast.companions.includes(topElement)
        ? [
            `이 사주에서 가장 많이 드러난 기운: ${elementWord(topElement)} — 생활에서는 ${elementMeaning(me, topElement).long}`,
          ]
        : []),
      ...(temperament ? [`타고난 기질(카드에서 이미 보여 줌, 짧게만): ${temperament}`] : []),
      `${MEANING_NOTE} 두 줄 가운데 한 줄은 이 사주에서 많은 것이나 적은 것('이 사주에' 뒤의 말)을 생활 말로 말해요. 누구에게나 맞는 말은 쓰지 않아요.`,
    ],
    caption: rule(7, [1, 2]),
  };
  const burdenAvoided = burdenRole === "기신" || burdenRole === "구신";
  const burden: ScenePlan = {
    id: "burden",
    name: burdenIsMeeting ? SAME_BURDEN_MEETING.burdenName : "무거운 짐",
    seconds: 7,
    mood: "고비",
    visual: `짐이 되는 ${elementWord(cast.burden)}(아래 '${burdenMeaning.short}' · '${BURDEN_ROLE_NOTES[burdenRole]}'), 힘들어하는 표정`,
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
      `${MEANING_NOTE} ${NO_DECADE_NOTE}`,
    ],
    caption: rule(7, [1, 2]),
  };
  const meetingShort = burdenIsMeeting ? SAME_BURDEN_MEETING.meetingMeaning : meetingMeaning.short;
  const meeting: ScenePlan = {
    id: "meeting",
    name: burdenIsMeeting ? SAME_BURDEN_MEETING.meetingName : "나를 돕는 기운",
    seconds: 7,
    mood: "평안",
    visual: `${elementWord(good.primary)} 기운이 다가옴(아래 '${meetingShort}')${burdenIsMeeting ? " + 앞 장면의 짐이 발판이 됨" : ""} + 도움 카드 겹침`,
    material: [
      `나를 돕는 기운: ${elementWord(good.primary)}`,
      `생활에서는: ${meetingMeaning.long}`,
      ...(good.secondary
        ? [
            `상황에 따라 도움이 되는 기운: ${elementWord(good.secondary)}${burdenIsSecondary ? "(앞의 무거운 짐 장면과 같은 기운 — 알맞을 때 돕는다는 쪽으로만)" : ""}`,
          ]
        : []),
      `도와주는 사람: ${ELEMENT_PERSON[good.primary]}`,
      ...(cast.helper ? [`도와주는 띠: ${joinWords(cast.helper.zodiac)}`] : []),
      `그 기운이 짙은 계절: ${SEASON_OF_ELEMENT[good.primary]}`,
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
      `${MEANING_NOTE} 사람·습관·환경 가운데 하나로 일상에 닿게 말해요.`,
    ],
    caption: rule(7, [1, 2], [elementWord(good.primary)]),
  };
  const decadeLabel = storyDecade(reading);
  const decade: ScenePlan = {
    id: "decade",
    name: decadeLabel.title,
    seconds: 8,
    mood: "평안",
    visual: [
      decadeLabel.years ? `${decadeLabel.title} · ${decadeLabel.years[0]}~${decadeLabel.years[1]}년` : "",
      "10년마다 바뀌는 큰 운의 흐름",
      decadeLabel.calmerNextYear ? `다음 대운 · ${decadeLabel.calmerNextYear}년부터 · 더 편안한 흐름` : "",
    ]
      .filter(Boolean)
      .join(" / "),
    material: decadeMaterial(now),
    caption: rule(8, [1, 2], [], "required"),
  };

  const scenes: ScenePlan[] = [hook, nature, burden];
  if (concern) {
    const scene = CONCERN_SCENES[concern.kind];
    scenes.push({
      id: "concern",
      name: scene.name,
      seconds: 7,
      mood: "고비",
      visual: scene.visual,
      material: [`고민 종류: ${CONCERN_LABELS[concern.kind]}`],
      caption: rule(7, [1, 2]),
    });
  }
  scenes.push(meeting, decade);
  if (windows.length > 0) {
    const seconds = windows.length === 3 ? 7 : windows.length === 2 ? 6 : 5;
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
  scenes.push({
    id: "ritual",
    name: "오늘의 작은 의식",
    seconds: 5,
    mood: "평안",
    visual: "맺음 카드 + 서비스 이름 + 'AI가 쓴 자막' 표시",
    material: [`오늘 해 볼 일 하나(${elementWord(good.primary)} 기운과 닿는 일상 습관)`],
    caption: rule(5, [1, 2]),
  });

  const sceneSeconds = scenes.reduce((sum, s) => sum + s.seconds, 0);
  const actions = doorActions(windows.map((w) => w.toneKey));
  return {
    scenes,
    doors: windows.map((w, i) => ({ name: w.name, startDate: w.startDate, action: actions[i] ?? "" })),
    decade: decadeLabel,
    meanings: {
      companions: [companionMeanings[0].short, companionMeanings[1].short],
      burden: burdenMeaning.short,
      meeting: meetingShort,
      counts: { companions: companionCounts, burden: burdenCount },
      verdict: VERDICT_SHORT[story.force.verdict],
      burdenNote: BURDEN_ROLE_NOTES[burdenRole],
      burdenIsMeeting,
    },
    transitionSeconds: TRANSITION_SECONDS,
    totalSeconds: sceneSeconds + TRANSITION_SECONDS * (scenes.length - 1),
    // 도움 카드는 늘 그린다: '이런 사람' 줄은 좋은 기운만으로 정해지고, 띠·달·해는 도우미 계산이 있을 때만 채운다.
    helpCard: cast.helper
      ? {
          element: cast.helper.element,
          word: elementWord(cast.helper.element),
          person: ELEMENT_PERSON[cast.helper.element],
          zodiac: cast.helper.zodiac,
          months: cast.helper.months,
          years: cast.helper.years,
        }
      : {
          element: good.primary,
          word: elementWord(good.primary),
          person: ELEMENT_PERSON[good.primary],
          zodiac: [],
          months: "",
          years: [],
        },
    concernRule: concern
      ? "고민 글 속 사람 이름·회사 이름·숫자는 자막에 옮기지 않아요. 고민 종류별 금지 표현(W14)을 자막에도 적용해요."
      : null,
  };
}

/** 달마다 할 일 장면 이름(문 수에 따라). 영상 견본이 문을 줄일 때도 쓴다. */
export function monthsSceneName(count: number): string {
  if (count >= 3) return "앞으로 석 달, 달마다 할 일";
  return count === 2 ? "앞으로 두 달, 달마다 할 일" : "이번 달에 할 일";
}
