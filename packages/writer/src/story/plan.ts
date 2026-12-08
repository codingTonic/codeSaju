// 영상 B 장면 틀(P23): 책의 주제를 세고(focus), 이야기 틀(arc)을 고르고, 장면마다 원문 문장·그림·행동을 정한다. 모두 코드가 정한다
// (같은 책 → 같은 장면). 사용자를 몇 가지 유형으로 나누지 않는다 — 장면 순서·주제 장면·그림은 책에서 센 주제의 무게와
// 문장에 든 낱말로 정해지고, 책에 없는 주제의 장면은 만들지 않는다(그 주제의 문장이 없으면 그 장면을 뺀다).
import type { BookPlan, ChapterId, Concern, FullReading, Mood } from "@paseo/content";
import type { ActionKindId } from "../generate/action-kinds.ts";
import { conflictsOf } from "./facts.ts";
import type {
  BookFocus,
  BookSource,
  PlannedScene,
  SourceSentence,
  StoryAction,
  StoryEmotion,
  StoryRole,
  StoryTopic,
  StoryValidation,
  StoryVisual,
} from "./types.ts";
import { stemOverlap } from "./validate.ts";

// ── 주제 세기 ─────────────────────────────────────────────────

export const TOPIC_PATTERNS: Record<StoryTopic, RegExp> = {
  work: /일터|직장|회사|업무|직업|진로|이직|커리어|맡은|역할|성과|프로젝트|실무|동료와 일|일에서/gu,
  money: /돈|지출|재정|재물|통장|저축|씀씀이|수입|소비|살림|생활비|지갑|금전/gu,
  relation: /관계|사람 사이|연애|결혼|상대|인연|가족|친구|벗|사람들과|마음을 나누/gu,
  change: /10년|대운|전환|바뀌|새해|새로운 흐름|막이|마디|다가오|시작되|흐름이 바뀌/gu,
  growth: /배우|배움|공부|익히|성장|실력|역량|지식|자격/gu,
  rest: /(?<!숨\s?)쉬어|쉼|휴식|지치|지친|체력|숨을 고르|여유|회복/gu,
  self: /타고난|성향|기질|성품|본래|나다운|모습/gu,
};

/** 장의 무게: 독자가 직접 물은 답(질문 장)과 고민 종류 장을 무겁게 본다. */
const CHAPTER_WEIGHT: Partial<Record<ChapterId, number>> = {
  question: 2,
  theme: 1.6,
  intro: 1,
  months: 1,
  years: 1.2,
  "contrast-life": 1.2,
  "contrast-times": 1,
  "new-decade": 1.4,
  classics: 0.6,
  ritual: 0.6,
};

const CONCERN_TOPIC: Record<string, StoryTopic> = {
  work: "work",
  money: "money",
  love: "relation",
  people: "relation",
};

/** 이야기 중심에 둘 수 있는 주제(자기 소개 주제 self는 trait 장면이 따로 맡는다) */
const CENTRAL: StoryTopic[] = ["work", "money", "relation", "change", "growth", "rest"];

export function bookFocus(source: BookSource, concern: Concern): BookFocus {
  const scores = new Map<StoryTopic, number>();
  for (const s of source.sentences) {
    const weight = CHAPTER_WEIGHT[s.ref.chapter] ?? 1;
    for (const [topic, re] of Object.entries(TOPIC_PATTERNS) as [StoryTopic, RegExp][]) {
      const hits = [...s.text.matchAll(re)].length;
      if (hits > 0) scores.set(topic, (scores.get(topic) ?? 0) + hits * weight);
    }
  }
  const boosted = concern ? CONCERN_TOPIC[concern.kind] : undefined;
  if (boosted) scores.set(boosted, (scores.get(boosted) ?? 0) * 1.5);
  const topics = [...scores]
    .map(([topic, score]) => ({ topic, score: Math.round(score * 10) / 10 }))
    .sort((a, b) => b.score - a.score || a.topic.localeCompare(b.topic));
  const central = topics.filter((t) => CENTRAL.includes(t.topic));
  const primary = central[0]?.topic ?? "change";
  const secondary =
    central[1] && central[1].score >= (central[0]?.score ?? 0) * 0.45 ? central[1].topic : null;
  const hasQuestion = source.chapters.includes("question");
  const arc = hasQuestion ? "question-first" : primary === "change" ? "change-first" : "trait-first";
  return { topics, primary, secondary, arc };
}

// ── 그림·행동·표정 ───────────────────────────────────────────

/** 낱말 → 상징 장면(위에서부터 먼저 맞는 것). 문장의 뜻을 행동으로 옮긴다 — 실제 사건을 그리지 않는다. */
const VISUAL_RULES: [RegExp, StoryVisual][] = [
  [/배우|배움|공부|책을|지식|익히|자격/u, "book"],
  // '숨 쉬어요'(살아 움직임)는 쉬기가 아니다
  [/(?<!숨\s?)쉬어|쉼|휴식|숨을 고르|여유|지친|지치/u, "rest"],
  [/돈|지출|재정|통장|살림|씀씀이|저축|재물|지갑/u, "coins"],
  [/사람|관계|동료|인연|함께|벗|연애|결혼|상대|조력|손길/u, "together"],
  [/일정|계획|마감|시간표|달마다|석 달/u, "calendar"],
  [/짐|책임|무거|버티|부담|기대가|어깨/u, "burden"],
  [/선택|갈림|고르|결정|기로|버틸지|바꿀지|경계를/u, "crossroads"],
  [/시작|씨앗|새싹|키우|자라|성장|재능|솜씨|표현|꽃|아이디어|만들어|창작/u, "seed"],
  [/문|다가오|새해|막이|열리|찾아와|찾아오/u, "door"],
  [/길|10년|흐름|걸음|나아가|여정|바람|파도|굽이/u, "path"],
];

const ACTION_VISUAL: Partial<Record<ActionKindId, StoryVisual>> = {
  learn: "book",
  "write-down": "book",
  rest: "rest",
  body: "rest",
  connect: "together",
  "ask-advice": "together",
  "money-record": "coins",
  "money-hold": "coins",
  schedule: "calendar",
  boundary: "burden",
  express: "seed",
  tidy: "calendar",
};

const VISUAL_ACTION: Record<StoryVisual, StoryAction> = {
  intro: "stand",
  trait: "stand",
  burden: "carry",
  crossroads: "pause",
  path: "walk",
  door: "walk",
  book: "sit",
  rest: "sit",
  together: "stand",
  coins: "stand",
  calendar: "stand",
  seed: "stand",
  closing: "cheer",
};

const HEAVY = /무거|무겁|짐|버티|파도|거센|도전|부담|흔들|조급|쫓기|지치|벅차/u;
const BRIGHT = /보탬|날개|결실|빛|든든|기대|반가|성취|따스|평안|피어|열매|웃/u;

function emotionFor(text: string, visual: StoryVisual): StoryEmotion {
  const heavy = HEAVY.test(text);
  const bright = BRIGHT.test(text);
  // 무게와 보탬이 함께면 담담하게(웃지도 찡그리지도 않음)
  if (heavy && bright) return "calm";
  if (heavy) return visual === "burden" || visual === "path" ? "strained" : "calm";
  if (bright) return "smile";
  return "soft";
}

function moodFor(role: StoryRole, emotion: StoryEmotion): Mood {
  if (role === "hook" || role === "trait") return "시작";
  if (emotion === "strained") return "고비";
  if (role === "advice" || role === "closing") return "평안";
  return "시작";
}

// ── 문장 고르기 ───────────────────────────────────────────────

/** 장면 틀 하나(어느 장에서 무엇을 찾는지). */
interface Slot {
  id: string;
  role: StoryRole;
  chapters: ChapterId[];
  /** 장면 낱말(있으면 점수를 더한다) */
  want: RegExp | null;
  /** 이 낱말이 꼭 있어야 하는 장면(주제 장면) */
  require: RegExp | null;
  fields: "only" | "never" | "any";
  topic: StoryTopic | null;
  optional: boolean;
}

/** 앞 문장에 기대는 문장(문맥 없이 자막으로 떼어 내기 어려움) */
const DEPENDENT =
  /^(?:이처럼|반면|반대로|다만|그래서|그러나|하지만|이때|이럴|그럴|이렇게|그렇게|이런|그런|또한|특히|따라서|게다가|그렇다면|그러니)/u;
/** 문장 안에서 앞 문장의 해·시기·구조를 가리키는 말('이 해는', '이 구조 때문에') — 떼어 내면 무엇인지 알 수 없다 */
const ANAPHORA =
  /(?:^|\s)(?:(?:이|그|이런|그런) (?:해|시기|구조|흐름|무렵|때|틀|기운|10년|십 년)|그해|그때)(?=[은는이가에의도을를]|\s)/u;
/** 영상에 옮기지 않는 문장: 가정 장면·면책·계산·용어 설명·어린 시절 단서 */
const UNSUITABLE =
  /예를 들어|실제 기억|계산상|계산의 결|계산에서|만약|라면,|다면,|보는 법|뜻해요|가리켜요|풀이해요|명리에서|이름이에요|라고 (?:해요|불러요|부르)|실제 물질/u;

function usable(s: SourceSentence): boolean {
  const n = [...s.text].length;
  return n >= 14 && n <= 120 && !UNSUITABLE.test(s.text) && !DEPENDENT.test(s.text) && !ANAPHORA.test(s.text);
}

/** 이미 고른 문장과 같은 말을 이만큼 이상 되풀이하면 고르지 않는다(같은 뜻의 장면이 둘 생기지 않게) */
const SOURCE_OVERLAP_MAX = 0.45;

function lengthScore(text: string): number {
  const n = [...text].length;
  if (n <= 80 && n >= 25) return 1;
  if (n > 100) return -1;
  return 0;
}

/** 앞 장면 advice가 이미 구체 행동을 맡으므로, closing 슬롯에서는 딱딱한 명령형 조언 문장을 감점한다. */
const IMPERATIVE_ADVICE =
  /(?:해\s?보세요|해\s?봐요|적어\s?보세요|멈춰\s?보세요|확인해\s?보세요|미뤄\s?두세요|점검해\s?보세요|정리해\s?보세요|살펴보세요|줄여\s?보세요|나눠\s?보세요)/u;

/** 큰 흐름 전환을 뜻하는 말(연도 글판이 앞 장면과 겹칠 때 맥락 보조 글판에 쓴다) */
const FLOW_SHIFT = /10년|대운|큰 흐름|새 막|막이|전환/u;

function scoreFor(slot: Slot, s: SourceSentence): number {
  if (slot.fields === "only" && s.field === null) return Number.NEGATIVE_INFINITY;
  if (slot.fields === "never" && s.field !== null) return Number.NEGATIVE_INFINITY;
  if (slot.require && !new RegExp(slot.require.source, "u").test(s.text)) return Number.NEGATIVE_INFINITY;
  const pref = slot.chapters.indexOf(s.ref.chapter);
  if (pref < 0) return Number.NEGATIVE_INFINITY;
  let score = (slot.chapters.length - pref) * 1.5;
  if (slot.want) score += Math.min(3, [...s.text.matchAll(new RegExp(slot.want.source, "gu"))].length) * 2;
  if (s.lead) score += 2;
  if (slot.role === "closing") {
    if (s.tail) score += 3;
    if (IMPERATIVE_ADVICE.test(s.text)) score -= 4.5;
  }
  score += lengthScore(s.text);
  if (s.field === "choice") score += 1;
  return score;
}

/**
 * 같은 점수면 원문 순서(편·장·문단·문장)가 앞선 것 — 같은 책은 늘 같은 문장을 고른다.
 * 이미 고른 문장과 내용어가 많이 겹치면 빼고, 조금 겹치면 점수를 깎는다. 이미 글판에 쓴 해는 시기 장면에서 덜 고른다.
 */
function pick(
  slot: Slot,
  pool: readonly SourceSentence[],
  used: Set<string>,
  platedYears: Set<number> = new Set(),
): SourceSentence | null {
  let best: { s: SourceSentence; score: number; order: number } | null = null;
  pool.forEach((s, order) => {
    if (used.has(s.text)) return;
    let score = scoreFor(slot, s);
    if (!Number.isFinite(score)) return;
    const overlap = Math.max(0, ...[...used].map((u) => stemOverlap(s.text, u)));
    if (overlap >= SOURCE_OVERLAP_MAX) return;
    score -= overlap * 4;
    if (s.year !== null && platedYears.has(s.year) && (slot.role === "change" || slot.role === "now"))
      score -= 3;
    // 변화 장면은 앞 장면이 보여 준 해보다 뒤로(시간이 거꾸로 가지 않게)
    const year = s.year;
    if (slot.role === "change" && year !== null && [...platedYears].some((y) => y > year)) score -= 6;
    if (!best || score > best.score || (score === best.score && order < best.order))
      best = { s, score, order };
  });
  return (best as { s: SourceSentence } | null)?.s ?? null;
}

const TOPIC_CHAPTERS: ChapterId[] = [
  "theme",
  "question",
  "years",
  "contrast-life",
  "new-decade",
  "months",
  "contrast-times",
  "ritual",
];

function slotsFor(focus: BookFocus): Slot[] {
  const topicSlot = (id: string, topic: StoryTopic, optional: boolean): Slot => ({
    id,
    role: "focus",
    chapters: TOPIC_CHAPTERS,
    want: TOPIC_PATTERNS[topic],
    require: TOPIC_PATTERNS[topic],
    fields: "never",
    topic,
    optional,
  });
  const hook: Slot = {
    id: "hook",
    role: "hook",
    chapters: ["intro"],
    want: /타고난|태어난|나를|성품|기질|결을|처럼/u,
    require: null,
    fields: "never",
    topic: "self",
    optional: false,
  };
  const trait: Slot = {
    id: "trait",
    role: "trait",
    chapters: ["intro", "contrast-life"],
    want: TOPIC_PATTERNS.self,
    require: null,
    fields: "any",
    topic: "self",
    optional: false,
  };
  const now: Slot = {
    id: "now",
    role: "now",
    chapters: ["question", "years", "theme", "months"],
    want: /지금|올해|요즘|고민|자리|먼저|당장/u,
    require: null,
    fields: "never",
    topic: null,
    optional: false,
  };
  const change: Slot = {
    id: "change",
    role: "change",
    chapters: ["new-decade", "years", "contrast-times", "months"],
    want: /\d{4}년|내년|새해|10년|대운|다가오|막이|시작되|전환|바뀌/u,
    require: /\d{4}년|내년|새해|10년|대운|다가오|새로운/u,
    fields: "never",
    topic: "change",
    optional: false,
  };
  const change2: Slot = {
    ...change,
    id: "change2",
    optional: true,
    chapters: ["new-decade", "years", "contrast-times"],
  };
  const advice: Slot = {
    id: "advice",
    role: "advice",
    chapters: ["question", "theme", "months", "years", "contrast-times", "new-decade"],
    want: null,
    require: null,
    fields: "only",
    topic: null,
    optional: false,
  };
  const closing: Slot = {
    id: "closing",
    role: "closing",
    // 고민 글이 없는 기본편에는 의식·새 10년·질문 장이 없다 → 남은 장에서라도 맺음 문장을 찾는다(맺음 없는 영상이 되지 않게)
    chapters: [
      "ritual",
      "new-decade",
      "contrast-times",
      "question",
      "classics",
      "theme",
      "years",
      "months",
      "intro",
    ],
    want: /걸음|하루|천천히|앞으로|지켜|나다운|오늘|씨앗|빛|지혜|중심/u,
    require: null,
    fields: "never",
    topic: null,
    optional: false,
  };
  const focus1 = topicSlot(
    "focus",
    focus.primary === "change" ? (focus.secondary ?? "growth") : focus.primary,
    false,
  );
  const focus2 =
    focus.secondary && focus.secondary !== focus1.topic ? topicSlot("focus2", focus.secondary, true) : null;
  switch (focus.arc) {
    case "question-first":
      return [hook, now, trait, focus1, ...(focus2 ? [focus2] : []), change, advice, closing];
    case "change-first":
      return [hook, trait, now, change, change2, focus1, advice, closing];
    default:
      return [hook, trait, now, focus1, ...(focus2 ? [focus2] : []), change, advice, closing];
  }
}

function visualFor(role: StoryRole, s: SourceSentence, used: Set<StoryVisual>): StoryVisual {
  if (role === "hook") return "intro";
  if (role === "trait") return "trait";
  if (role === "closing") return "closing";
  const candidates: StoryVisual[] = [];
  if (s.actionKind) {
    const v = ACTION_VISUAL[s.actionKind];
    if (v) candidates.push(v);
  }
  for (const [re, v] of VISUAL_RULES) if (re.test(s.text) && !candidates.includes(v)) candidates.push(v);
  const fallback: Record<StoryRole, StoryVisual> = {
    hook: "intro",
    trait: "trait",
    now: "crossroads",
    focus: "path",
    change: "path",
    advice: "seed",
    closing: "closing",
  };
  candidates.push(fallback[role]);
  return candidates.find((v) => !used.has(v)) ?? candidates[0] ?? fallback[role];
}

export interface ScenePlanResult {
  scenes: PlannedScene[];
  conflicts: StoryValidation["bookConflicts"];
}

/**
 * 장면 틀을 정한다. 계산과 어긋난 문장은 쓰지 않고 기록한다. 맞는 문장이 없는 장면은 만들지 않는다(필수 장면도 —
 * 너무 적게 남으면 부르는 쪽이 실패로 처리).
 */
export function planScenes(
  reading: FullReading,
  book: BookPlan,
  source: BookSource,
  focus: BookFocus,
): ScenePlanResult {
  const conflicts: StoryValidation["bookConflicts"] = [];
  const pool = source.sentences.filter((s) => {
    if (!usable(s)) return false;
    const bad = conflictsOf(reading, book, s.text);
    if (bad.length > 0) {
      conflicts.push({ ref: s.ref, text: s.text, claim: bad.join(" / ") });
      return false;
    }
    return true;
  });
  const used = new Set<string>();
  const visuals = new Set<StoryVisual>();
  const platedYears = new Set<number>();
  const scenes: PlannedScene[] = [];
  for (const slot of slotsFor(focus)) {
    const s = pick(slot, pool, used, platedYears);
    if (!s) continue;
    used.add(s.text);
    // 연도 글판: 시기 장면에서 새 해면 "YYYY년", 앞 장면과 해가 겹치는 변화 장면은 시기가 흐려지지 않게 맥락 표식을 유지한다.
    let plate: string | null = null;
    if (slot.role === "change" || slot.role === "now") {
      if (s.year !== null && !platedYears.has(s.year)) {
        platedYears.add(s.year);
        plate = `${s.year}년`;
      } else if (slot.role === "change" && s.year !== null) {
        plate = FLOW_SHIFT.test(s.text) ? `${s.year}년 · 새 흐름` : `${s.year}년 이어서`;
      } else if (slot.role === "change" && FLOW_SHIFT.test(s.text)) {
        plate = "다가오는 큰 흐름";
      }
    }
    const visual = visualFor(slot.role, s, visuals);
    visuals.add(visual);
    const emotion = slot.role === "hook" || slot.role === "closing" ? "smile" : emotionFor(s.text, visual);
    scenes.push({
      id: slot.id,
      role: slot.role,
      sources: [s],
      visual,
      action: VISUAL_ACTION[visual],
      emotion,
      mood: moodFor(slot.role, emotion),
      plate,
      optional: slot.optional,
      topic: slot.topic,
    });
  }
  return { scenes, conflicts };
}
