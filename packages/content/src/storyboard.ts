// ② 숏폼 장면 계획. 장면·배역·그림은 계산이 정하고, AI는 장면마다 자막만 쓴다. docs/content/design.md 3장.
// AI에 주는 재료(material)는 쉬운 말 · 한자 0자 · 숫자는 자막 허용 연도만. 도움 카드(띠·해·달)는 화면이 그린다.
// 10년(대운)은 '십 년'으로, 다가오는 구간은 절기 이름 없이 '이번 달·다음 달·새해 첫 달'로 준다 — 일반 독자는
// '열 해'와 절기 이름(입동·대설·소한)을 몰랐다(5단계 피드백). 절기 이름은 문 장면 그림(날짜 아래 작은 글씨)에만 있다.
// 십 년이 처음 나오는 장면(decadeScene)은 재료에 '십 년 대운'을 주고 자막에 '대운'을 꼭 넣게 하며, 화면은 그 장면에
// 풀이 칩("대운 · 10년마다 바뀌는 큰 운의 흐름")을 그린다 — '십 년'만 있고 '대운'이 없어 무엇의 십 년인지 몰랐다(5단계 피드백).
import { attachParticle, type Element } from "@paseo/saju-core";
import { CONCERN_LABELS, type Concern, type ConcernKind } from "./concern";
import { goodElement, lifeStage, type NowDecade, nowDecade, referenceYear, windowFacts } from "./facts";
import type { FullReading } from "./reading";
import { decadeCaption, elementWord, joinWords, monthDay, TONE_WORDS } from "./words";

export type SceneId =
  | "hook"
  | "nature"
  | "burden"
  | "concern"
  | "meeting"
  | "crossroads"
  | "meadow"
  | "doors"
  | "ritual";

export type Mood = "시작" | "고비" | "평안";

export interface CaptionRule {
  /** 자막 줄 수 [최소, 최대] */
  lines: [number, number];
  /** 장면 자막 전체 글자 수 상한(공백 포함, 코드포인트) */
  maxChars: number;
  /** 한 줄 글자 수 [최소, 최대] */
  lineChars: [number, number];
  /** 자막에 꼭 들어갈 낱말(만나는 기운의 낱말, 세 문의 상대 표현 '이번 달'·'다음 달' 등) */
  mustInclude: string[];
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

/** 만나는 기운 장면 위에 화면이 겹쳐 그리는 도움 카드. AI 자막 재료에는 넣지 않는다(W07). */
export interface HelpCard {
  element: Element;
  word: string;
  zodiac: string[];
  months: string;
  years: number[];
}

/** 문 장면이 그리는 문 하나(화면 고정 글 — AI 재료가 아님): 날짜를 크게, 절기 이름을 작게. */
export interface StoryDoor {
  name: string;
  startDate: string;
}

export interface Storyboard {
  scenes: ScenePlan[];
  /** 문 장면의 문들(0~3개, windowFacts 순서). 문 장면이 없으면 빈 목록 */
  doors: StoryDoor[];
  /** 장면 사이 전환 하나의 길이(초) */
  transitionSeconds: number;
  /** 장면 + 전환 합계(초). 상한 60, 목표 58 이하 */
  totalSeconds: number;
  helpCard: HelpCard | null;
  /** 자막에 써도 되는 네 자리 연도(오름차순) */
  captionYears: number[];
  /** 십 년(대운)이 처음 나오는 장면: 재료에 '십 년 대운', 자막 꼭 넣을 낱말에 '대운', 화면에 풀이 칩. 없으면 null */
  decadeScene: SceneId | null;
  /** 고민 장면 자막 규칙(고민 종류가 있을 때만) */
  concernRule: string | null;
}

export const VIDEO_MAX_SECONDS = 60;
export const VIDEO_TARGET_SECONDS = 58;
export const TRANSITION_SECONDS = 0.5;
export const CAPTION_LINE_CHARS: [number, number] = [12, 22];
export const CAPTION_SCENE_MAX_CHARS = 44;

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

function rule(seconds: number, lines: [number, number], mustInclude: string[] = []): CaptionRule {
  // 모바일 읽기 속도(초당 여섯 자 안팎)에 맞춰 장면 길이로 상한을 줄인다.
  const maxChars = Math.min(CAPTION_SCENE_MAX_CHARS, Math.floor(seconds * 6.3));
  return { lines, maxChars, lineChars: CAPTION_LINE_CHARS, mustInclude };
}

/** 10년 표기(자막 재료): "2026년부터 이어지는 십 년"(끝 연도를 붙이면 열한 해로 읽힌다, 숫자 10은 자막에 못 쓴다). */
function yearsText(d: { startYear: number } | null): string {
  return d ? decadeCaption(d.startYear) : "";
}

/** 고단한 대운이 갈림길 장면의 대운과 같으면 연도를 되풀이하지 않는다(층 안 반복 규칙). */
function hardshipWhen(hardship: { startYear: number }, now: NowDecade): string {
  if (now.kind !== "after" && now.decade.startYear === hardship.startYear) {
    return now.kind === "now" ? "지금의 십 년" : "곧 시작될 첫 십 년";
  }
  return yearsText(hardship);
}

/** 어린 시절 대운을 겪어 낸 일처럼 쓰지 않게 하는 재료 문장(무거운 짐·평안한 들판 장면). */
export const CHILDHOOD_NOTE =
  "주의: 이 시절은 어린 시절이에요. 독자가 고르거나 버텨 낸 일처럼 쓰지 말고 어린 시절의 환경·배경으로만 말해요.";
/** 노년(76세부터) 대운: 연도 없이, 어려움을 예고하거나 키우지 않게 하는 재료 문장. */
export const ELDER_NOTE =
  "주의: 노년의 시절이라 연도·나이를 쓰지 않아요. 그때의 어려움을 예고하거나 키우지 말고 이 기운을 가볍게 다루는 법으로만 부드럽게 말해요.";

type CastPick = { startYear: number; endYear: number; startAge: number };

/** 지금 지나는(또는 곧 시작될 첫) 대운인가 — 지금의 시절은 어린 시절 틀로 말하지 않는다. */
function isNowDecade(d: CastPick, now: NowDecade): boolean {
  return now.kind !== "after" && now.decade.startYear === d.startYear;
}

/** 무거운 짐 장면의 시절 재료. 지나간 어린 시절은 환경으로, 먼 노년은 연도 없이. */
function hardshipMaterial(hardship: CastPick | null, now: NowDecade): string[] {
  if (!hardship) return [];
  const stage = lifeStage(hardship.startAge);
  if (stage === "elder") return [ELDER_NOTE];
  if (stage === "childhood" && !isNowDecade(hardship, now)) {
    return [`어린 시절의 환경이 무거웠을 수 있는 때: ${hardshipWhen(hardship, now)}`, CHILDHOOD_NOTE];
  }
  return [`가장 무거울 수 있는 시절: ${hardshipWhen(hardship, now)}`];
}

/** 자막에서 연도를 쓰는 대운인가(먼 노년 대운은 연도를 빼므로 허용 연도에도 넣지 않는다). */
function showsYears(d: CastPick | null): d is CastPick {
  return d !== null && lifeStage(d.startAge) !== "elder";
}

/**
 * 자막 허용 연도: 올해 + 지금(또는 첫) 대운 + 고단한·평안한 대운의 시작·끝. 도움 카드의 해는 넣지 않는다.
 * 재료는 끝 연도를 보이지 않지만(decadeCaption) 지금 대운의 끝 연도는 카드 4의 '다음 10년 흐름으로 바뀌는 때'라 허용을 유지한다.
 * 먼 노년(76세부터) 대운은 자막에 연도를 쓰지 않으므로 넣지 않는다.
 */
export function captionYears(reading: FullReading): number[] {
  const { cast } = reading;
  const years = new Set<number>([referenceYear(reading)]);
  const now = nowDecade(reading);
  if (now.kind !== "after") years.add(now.decade.startYear).add(now.decade.endYear);
  for (const d of [cast?.hardship ?? null, cast?.peace ?? null]) {
    if (showsYears(d)) years.add(d.startYear).add(d.endYear);
  }
  return [...years].sort((a, b) => a - b);
}

/** 대운을 자막에서 부르는 말. 첫 언급은 '십 년 대운', 그 뒤로는 '이 대운'이나 '십 년'. */
export const DECADE_TERM = "대운";
/** 재료 문장이 십 년(대운)을 말하는가 */
const DECADE_MENTION = /십 년|대운/u;
/** 첫 언급에서 '대운'을 붙일 '십 년'(뒤에 '마다'·'대운'이 오지 않는 것) */
const BARE_DECADE = /십 년(?!마다| 대운)/gu;

/** 재료 한 줄의 마지막 '십 년'에 '대운'을 붙인다("2025년부터 이어지는 십 년" → "… 십 년 대운"). */
function withDecadeTerm(line: string): string {
  const matches = [...line.matchAll(BARE_DECADE)];
  const last = matches.at(-1);
  if (last === undefined) return line;
  const end = last.index + last[0].length;
  return `${line.slice(0, end)} ${DECADE_TERM}${line.slice(end)}`;
}

/**
 * 십 년이 처음 나오는 장면(장면 순서대로 재료를 보고 정한다)에 '십 년 대운'을 넣는다: 재료의 첫 언급을 바꾸고
 * 자막에 '대운'을 꼭 넣게 한다. 뒤 장면은 '이 대운'이나 '십 년'으로 써도 된다(프롬프트).
 */
function introduceDecade(scenes: ScenePlan[]): SceneId | null {
  const scene = scenes.find((s) => s.material.some((line) => DECADE_MENTION.test(line)));
  if (!scene) return null;
  const index = scene.material.findIndex((line) => DECADE_MENTION.test(line));
  const line = withDecadeTerm(scene.material[index] ?? "");
  const year = /(\d{4})년부터 이어지는 십 년/u.exec(line)?.[1];
  const example = year ? ` 예: '${year}년부터 이어지는 십 년 대운이에요'.` : "";
  scene.material = [
    ...scene.material.slice(0, index),
    line,
    ...scene.material.slice(index + 1),
    `주의: 십 년이 처음 나오는 장면이에요. 자막에 '십 년 ${DECADE_TERM}'처럼 '${DECADE_TERM}'을 꼭 넣어요.${example} 대운의 뜻은 화면이 작은 풀이로 보여 줘요.`,
  ];
  scene.caption = { ...scene.caption, mustInclude: [...scene.caption.mustInclude, DECADE_TERM] };
  return scene.id;
}

/** 첫 장면 재료. 십 년(대운)은 풀이 칩이 함께 나오는 뒤 장면에서 처음 말하도록 여기서는 '큰 흐름'으로만 말한다. */
function hookLine(reading: FullReading, concern: Concern): string {
  if (concern) return `${CONCERN_LABELS[concern.kind]} 고민을 안고 온 오늘`;
  const now = nowDecade(reading);
  if (now.kind === "now") return `지금 지나는 큰 흐름은 ${TONE_WORDS[now.decade.toneKey]}`;
  if (now.kind === "first") return "곧 시작될 첫 큰 흐름";
  return "긴 흐름을 지나온 오늘";
}

/** 영상을 만들 수 없으면(배역 계산 실패) null — 카드는 그대로 남는다(T15). */
export function buildStoryboard(reading: FullReading, concern: Concern = null): Storyboard | null {
  const { cast, story } = reading;
  if (!cast) return null;
  const character = cast.character;
  const good = goodElement(reading);
  const now = nowDecade(reading);
  const windows = windowFacts(reading);

  const hook: ScenePlan = {
    id: "hook",
    name: "첫 장면",
    seconds: 3,
    mood: "시작",
    visual: `${attachParticle(character, "이", "가")} 화면 가운데 등장, 첫 자막 한 줄`,
    material: [`캐릭터: ${character}`, hookLine(reading, concern)],
    caption: { ...rule(3, [1, 1]), maxChars: CAPTION_LINE_CHARS[1] },
  };
  const nature: ScenePlan = {
    id: "nature",
    name: "타고난 모습",
    seconds: 7,
    mood: "시작",
    visual: `${story.season.label} 풍경 속 ${character}, 곁의 ${joinWords(cast.companions.map(elementWord))}`,
    material: [
      `태어난 계절: ${story.season.label}`,
      `곁에서 힘이 되는 기운: ${joinWords(cast.companions.map(elementWord))}`,
    ],
    caption: rule(7, [1, 2]),
  };
  const burden: ScenePlan = {
    id: "burden",
    name: "무거운 짐",
    seconds: 7,
    mood: "고비",
    visual: [
      `짐이 되는 ${elementWord(cast.burden)}`,
      showsYears(cast.hardship) ? yearsText(cast.hardship) : "",
    ]
      .filter(Boolean)
      .join(" · "),
    material: [
      `짐처럼 느껴질 수 있는 기운: ${elementWord(cast.burden)}`,
      ...hardshipMaterial(cast.hardship, now),
    ],
    caption: rule(7, [1, 2]),
  };
  const meeting: ScenePlan = {
    id: "meeting",
    name: "만나는 기운",
    seconds: 7,
    mood: "평안",
    visual: `${elementWord(good.primary)} 기운이 다가옴 + 도움 카드 겹침`,
    material: [
      `만나면 좋은 기운: ${elementWord(good.primary)}`,
      ...(good.secondary ? [`상황에 따라 도움이 되는 기운: ${elementWord(good.secondary)}`] : []),
      ...(cast.helper ? [`도와주는 띠: ${joinWords(cast.helper.zodiac)}`] : []),
      `그 기운이 짙은 계절: ${SEASON_OF_ELEMENT[good.primary]}`,
    ],
    caption: rule(7, [1, 2], [elementWord(good.primary)]),
  };
  const crossroads: ScenePlan = {
    id: "crossroads",
    name: "지금의 갈림길",
    seconds: 7,
    mood: "평안",
    visual:
      now.kind === "after"
        ? "지나온 열한 갈래 길을 돌아보는 언덕"
        : `${now.decade.ganZhiKo} 대운 갈림길 · ${yearsText(now.decade)}`,
    material:
      now.kind === "now"
        ? [`지금의 십 년: ${yearsText(now.decade)}`, `흐름: ${TONE_WORDS[now.decade.toneKey]}`]
        : now.kind === "first"
          ? [`곧 시작될 첫 십 년: ${yearsText(now.decade)}`, `흐름: ${TONE_WORDS[now.decade.toneKey]}`]
          : ["십 년마다 바뀌는 큰 흐름인 대운을 모두 지나온 시기", "해마다 바뀌는 흐름을 살피는 때"],
    caption: rule(7, [1, 2]),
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
  scenes.push(meeting, crossroads);
  if (!concern) {
    // 먼 노년의 평안한 대운은 그때까지 산다는 가정이 되므로 '지금 할 일'로 바꾼다(W05 취지).
    const peace = showsYears(cast.peace) ? cast.peace : null;
    const childhood = peace !== null && lifeStage(peace.startAge) === "childhood" && !isNowDecade(peace, now);
    scenes.push({
      id: "meadow",
      name: peace ? "평안한 들판" : "지금 할 일",
      seconds: 7,
      mood: "평안",
      visual: peace ? `넓은 들판 · ${yearsText(peace)}` : "작은 길 위의 한 걸음",
      material: !peace
        ? ["지금의 십 년에서 할 일 하나"]
        : childhood
          ? [`어린 시절의 환경이 평안했을 수 있는 때: ${yearsText(peace)}`, CHILDHOOD_NOTE]
          : [`가장 평안할 수 있는 시절: ${yearsText(peace)}`],
      caption: rule(7, [1, 2]),
    });
  }
  if (windows.length > 0) {
    const seconds = windows.length === 3 ? 7 : windows.length === 2 ? 6 : 5;
    // 자막은 절기 이름 대신 상대 표현만(재료·꼭 넣을 낱말 모두). 날짜와 절기 이름은 화면이 문 위에 그린다.
    const relatives = windows.map((w) => w.relative);
    scenes.push({
      id: "doors",
      name: windows.length === 3 ? "다가오는 세 문" : "다가오는 문",
      seconds,
      mood: "평안",
      visual: `문 위의 날짜(아래 작은 글씨로 절기 이름): ${windows.map((w) => `${monthDay(w.startDate)}(${w.name})`).join(" · ")}`,
      material: [
        ...windows.map((w) => `${w.relative}: ${TONE_WORDS[w.toneKey]}`),
        "주의: 날짜나 계절 마디의 이름은 쓰지 않고, 위의 말('이번 달' 등)로만 가리켜요.",
      ],
      caption: rule(seconds, [1, 2], relatives),
    });
  }
  scenes.push({
    id: "ritual",
    name: "오늘의 작은 의식",
    seconds: 5,
    mood: "평안",
    visual: "맺음 카드 + '카드 보기' 버튼",
    material: [`오늘 해 볼 일 하나(${elementWord(good.primary)} 기운과 닿는 일상 습관)`],
    caption: rule(5, [1, 2]),
  });

  const decadeScene = introduceDecade(scenes);
  const sceneSeconds = scenes.reduce((sum, s) => sum + s.seconds, 0);
  return {
    scenes,
    doors: windows.map((w) => ({ name: w.name, startDate: w.startDate })),
    transitionSeconds: TRANSITION_SECONDS,
    totalSeconds: sceneSeconds + TRANSITION_SECONDS * (scenes.length - 1),
    helpCard: cast.helper
      ? {
          element: cast.helper.element,
          word: elementWord(cast.helper.element),
          zodiac: cast.helper.zodiac,
          months: cast.helper.months,
          years: cast.helper.years,
        }
      : null,
    captionYears: captionYears(reading),
    decadeScene,
    concernRule: concern
      ? "고민 글 속 사람 이름·회사 이름·숫자는 자막에 옮기지 않아요. 고민 종류별 금지 표현(W14)을 자막에도 적용해요."
      : null,
  };
}
