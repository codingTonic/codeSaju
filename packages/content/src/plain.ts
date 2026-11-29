// 계산값을 AI 재료용 쉬운 말로 바꾸는 표. docs/rules/03-writing.md W09·W10(자료부터 쉬운 말로), design.md 4장.
// 이름표(억부·조후·격국·용신·지장간·원국·신강 같은 말)와 합·충 이름은 넣지 않는다. 한자 0자.
import {
  attachParticle,
  type Category,
  type ForceVerdict,
  luckLens,
  natalOf,
  plainTies,
  type Reading,
  type Readings,
  type RoleName,
  type TenGod,
  type ToneKey,
  type WantedKey,
} from "@paseo/saju-core";
import type { FullReading } from "./reading";
import { TONE_WORDS } from "./words";

/** 세 렌즈의 쉬운 이름(본문 재료용). */
export const LENS_WORDS: Record<keyof Readings, string> = {
  force: "힘의 균형",
  season: "계절의 온도",
  structure: "타고난 틀(사회적 쓰임)",
};

export const READING_WORDS: Record<Reading, string> = {
  도움: "보탬",
  부담: "짐",
  엇갈림: "보탬과 짐이 엇갈림",
  중립: "큰 영향 없음",
};

/** 운 기둥 반쪽(겉기운·속기운)의 역할. '기운'을 겹쳐 쓰지 않게 '쪽'으로 말한다(6단계 리뷰 — '기운' 과다). */
export const ROLE_WORDS: Record<RoleName, string> = {
  용신: "가장 보탬이 되는 쪽",
  희신: "보탬이 되는 쪽",
  기신: "가장 짐이 되는 쪽",
  구신: "짐이 되는 쪽",
  한신: "크게 상관없는 쪽",
};

/**
 * 운 기둥의 위 글자(천간)·아래 글자(지지)를 독자 말로(6단계 리뷰 — '위 글자·아래 글자'가 풀이 없이 책에 옮겨졌다).
 * 재료는 '위 글자·아래 글자'를 쓰지 않는다. 한 호출의 재료에서 처음 한 번은 풀어 쓰고(first), 그 뒤로는 짧게 쓴다.
 */
export const PILLAR_HALF_WORDS = {
  topFirst: "겉기운(그 시기에 겉으로 드러나는 쪽)",
  bottomFirst: "속기운(그 밑에 깔린 바탕)",
  top: "겉기운",
  bottom: "속기운",
} as const;

/** "겉기운은 보탬이 되는 쪽, 속기운은 짐이 되는 쪽" — first면 두 낱말을 풀어 쓴다. */
export function rolesLine([top, bottom]: readonly [RoleName, RoleName], first = false): string {
  const w = PILLAR_HALF_WORDS;
  return `${first ? w.topFirst : w.top}은 ${ROLE_WORDS[top]}, ${first ? w.bottomFirst : w.bottom}은 ${ROLE_WORDS[bottom]}`;
}

export const VERDICT_WORDS: Record<ForceVerdict, string> = {
  "매우 강한 신강": "스스로 서는 힘이 아주 큰 편",
  신강: "스스로 서는 힘이 큰 편",
  "중화에 가까운 신강": "안팎의 힘이 비교적 고르고, 스스로 서는 힘이 조금 더 큰 편",
  "중화에 가까운 신약": "안팎의 힘이 비교적 고르고, 곁의 힘을 조금 더 받는 편",
  신약: "곁의 힘을 받아 크는 편",
  "매우 약한 신약": "곁의 힘을 많이 받아 크는 편",
};

export const CATEGORY_WORDS: Record<Category, string> = {
  비겁: "나와 같은 편의 힘(동료·경쟁)",
  식상: "표현하고 만들어 내는 힘",
  재성: "재물과 현실 감각",
  관성: "책임과 규칙",
  인성: "배움과 돌봄",
};

export const TEN_GOD_WORDS: Record<TenGod, string> = {
  비견: "어깨를 나란히 하는 힘",
  겁재: "경쟁하며 나누는 힘",
  식신: "꾸준히 만들어 내는 힘",
  상관: "틀을 깨고 표현하는 힘",
  편재: "넓게 굴리는 재물 감각",
  정재: "차곡차곡 모으는 재물 감각",
  편관: "나를 몰아붙이는 압박과 책임",
  정관: "바른 규칙과 맡은 자리",
  편인: "남다르게 배우고 궁리하는 힘",
  정인: "배우고 돌봄을 받는 힘",
};

/** 다섯 고전 렌즈의 이름(고전 책 이름은 한자 없이, W02). */
export const CLASSIC_WORDS: Record<WantedKey, string> = {
  "적천수 억부": "적천수(힘의 균형)",
  "궁통보감 조후": "궁통보감(계절의 온도)",
  "자평진전 격국": "자평진전(사회적 그릇)",
};

const CLIMATE_WORDS: Record<string, string> = {
  "찬 원국을 덥히는 운": "차가운 바탕을 덥혀 주는 흐름",
  "더운 원국을 식히는 운": "더운 바탕을 식혀 주는 흐름",
  "찬 원국에 찬 기운을 더하는 운": "차가운 바탕에 찬 기운을 더하는 흐름",
  "더운 원국에 더운 기운을 더하는 운": "더운 바탕에 더운 기운을 더하는 흐름",
};

/** 운의 온도 설명(엔진 문구) → 쉬운 말. 온도 영향이 없으면 null. */
export function plainClimate(climate: string): string | null {
  return CLIMATE_WORDS[climate] ?? null;
}

const STRUCTURE_VERDICT_WORDS: Record<string, string> = {
  "성격 조건을 갖춘 편": "타고난 틀을 받쳐 주는 글자가 보이고, 틀을 흔드는 글자는 흐린 편",
  "성격과 파격 요소가 함께 있는 편": "타고난 틀을 받쳐 주는 글자와 흔드는 글자가 함께 있는 편",
  "파격 요소가 두드러진 편": "타고난 틀을 흔드는 글자가 더 두드러진 편",
  "돕는 글자와 깨는 글자가 모두 흐린 편": "틀을 받쳐 주는 글자와 흔드는 글자가 모두 흐린 편",
  "격을 다스릴 글자가 드러나지 않은 편": "타고난 틀을 다스려 줄 글자가 드러나지 않은 편",
};

export function plainStructureVerdict(verdict: string): string | null {
  return STRUCTURE_VERDICT_WORDS[verdict] ?? null;
}

/** 격국 메모 → 쉬운 말(모르는 메모는 버린다). */
export function plainStructureNotes(notes: readonly string[]): string[] {
  return notes.flatMap((note) => {
    if (note.includes("잡기 월령"))
      return ["태어난 달에 여러 기운이 섞여 있어 틀이 하나로 또렷하지 않을 수 있음"];
    if (note.includes("흔들릴 수 있음"))
      return ["태어난 달 글자가 가까운 글자와 부딪혀 틀의 바탕이 흔들릴 수 있음"];
    return [];
  });
}

/** force.review(특수 구조 살펴볼 점) → 쉬운 말(모르는 문구는 버린다). */
export function plainReview(review: readonly string[]): string[] {
  return review.flatMap((item) => {
    if (item.includes("종격"))
      return ["뿌리가 약해 주변의 큰 기운을 따르는 특별한 구조인지 따로 살펴볼 만함"];
    if (item.includes("전왕격"))
      return ["한쪽 기운이 아주 강해 그 기운을 따르는 특별한 구조인지 따로 살펴볼 만함"];
    return [];
  });
}

/** 렌즈 합의 정도(crossing.kind) → 재료 문장. 말투 조절은 품질 가이드 2장. */
export const CROSSING_WORDS: Record<FullReading["story"]["crossing"]["kind"], string> = {
  agree: "세 가지 보는 법이 같은 기운을 가리켜요",
  partial: "세 가지 보는 법 가운데 두 가지가 같은 기운을 가리켜요",
  conflict: "보는 법끼리 찾는 기운이 부딪혀요(상황에 따라 답이 갈림)",
  apart: "보는 법마다 찾는 기운이 달라요(힘의 균형을 중심축으로)",
};

const ELEMENT_NAMES: Record<string, string> = { 목: "나무", 화: "불", 토: "흙", 금: "쇠", 수: "물" };

/**
 * 엔진의 얽힘 문장을 한 번 더 쉬운 말로('글자'를 빼고 '기운'을 덜 쓴다 — 6단계 리뷰): "태어난 달의 글자와 부딪히는 관계" →
 * "태어난 달과 부딪히는 관계", "타고난 사주의 두 글자와 모여 목 기운을 이루는 관계" → "타고난 사주의 두 자리와 모여 나무 기운을
 * 이루는 관계"(오행은 elementWord 말로).
 */
export function plainerTie(tie: string): string {
  return tie
    .replace(
      /^(태어난 (?:해|달|날|시))의 글자와 /u,
      (_, seat: string) => `${attachParticle(seat, "과", "와")} `,
    )
    .replace(
      /^타고난 사주의 두 글자와 모여 ([목화토금수]) 기운을/u,
      (_, e: string) => `타고난 사주의 두 자리와 모여 ${ELEMENT_NAMES[e] ?? e} 기운을`,
    );
}

export interface PlainLuck {
  tone: string;
  toneKey: ToneKey;
  /** "힘의 균형: 보탬 · 계절의 온도: 짐 · 타고난 틀(사회적 쓰임): 큰 영향 없음" */
  readings: string;
  /** [겉기운(천간) 역할, 속기운(지지) 역할] — 글은 rolesLine으로 만든다 */
  roleNames: [RoleName, RoleName];
  /** "겉기운은 보탬이 되는 쪽, 속기운은 짐이 되는 쪽"(짧은 꼴 — 처음 쓸 때 풀이는 rolesLine(…, true)) */
  roles: string;
  climate: string | null;
  /** 원국과의 합·충을 뜻으로(이름 없음) */
  ties: string[];
}

/** 운 기둥(대운·세운·월운의 한자 간지) 하나를 세 렌즈로 읽어 쉬운 말로. */
export function plainLuck({ chart, story }: Pick<FullReading, "chart" | "story">, ganZhi: string): PlainLuck {
  const lens = luckLens(natalOf(chart), story, ganZhi);
  const keys = Object.keys(LENS_WORDS) as (keyof Readings)[];
  return {
    tone: TONE_WORDS[lens.toneKey],
    toneKey: lens.toneKey,
    readings: keys.map((key) => `${LENS_WORDS[key]}: ${READING_WORDS[lens.readings[key]]}`).join(" · "),
    roleNames: lens.roles,
    roles: rolesLine(lens.roles),
    climate: plainClimate(lens.climate),
    ties: plainTies(lens.relations).map(plainerTie),
  };
}

// ── 좋은 기운이 렌즈마다 갈릴 때의 조건(6단계 리뷰 C1) ─────────────────────────

/** 렌즈 이름(괄호 없는 짧은 꼴) — 조건 줄에서 렌즈를 밝힐 때. */
export const LENS_SHORT: Record<keyof Readings, string> = {
  force: "힘의 균형",
  season: "계절의 온도",
  structure: "타고난 틀",
};

/** 계절의 온도가 찾는 오행별, 독자가 스스로 알아챌 수 있는 때(겨울·여름은 needs로, 봄·가을은 찾는 오행으로). */
const SEASON_WHEN: Record<string, string> = {
  warm: "몸과 마음이 차갑게 움츠러들 때",
  cool: "마음이 달아오르고 조급해질 때",
  목: "일이 굳어 답답하게 막힐 때",
  화: "마음이 가라앉고 생기가 떨어질 때",
  토: "마음이 들떠 중심이 흔들릴 때",
  금: "일이 늘어지고 흐트러질 때",
  수: "마음이 메마르고 조급해질 때",
};

/**
 * 렌즈가 자기 기운을 찾는 '때'(독자가 관찰할 수 있는 생활 조건). 렌즈와 오행의 짝은 계산값(synthesis.wanted)이고,
 * 이 문장은 그 렌즈가 왜 그 기운을 찾는지를 생활 말로 옮긴 것이다.
 */
export function lensWhen(story: FullReading["story"], lens: keyof Readings): string {
  if (lens === "force")
    return story.force.side === "신강" ? "내 고집과 속도가 앞서 나갈 때" : "힘이 달려 쉽게 지칠 때";
  if (lens === "season")
    return SEASON_WHEN[story.season.needs ?? story.season.primaryElement] ?? "생활의 온도를 고를 때";
  return "일에서 맡은 역할과 자리를 세울 때";
}
