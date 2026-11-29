// 계산값을 AI 재료용 쉬운 말로 바꾸는 표. docs/rules/03-writing.md W09·W10(자료부터 쉬운 말로), design.md 4장.
// 이름표(억부·조후·격국·용신·지장간·원국·신강 같은 말)와 합·충 이름은 넣지 않는다. 한자 0자.
import {
  attachParticle,
  branchElement,
  type Category,
  categoryOfElement,
  type Element,
  type ForceVerdict,
  luckLens,
  natalOf,
  plainTies,
  type Reading,
  type Readings,
  type RoleName,
  stemElement,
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

/** 힘의 균형에서 본 기운의 역할(숏폼 재료). '기운'을 겹쳐 쓰지 않게 '쪽'으로 말한다(6단계 리뷰 — '기운' 과다). */
export const ROLE_WORDS: Record<RoleName, string> = {
  용신: "가장 보탬이 되는 쪽",
  희신: "보탬이 되는 쪽",
  기신: "가장 짐이 되는 쪽",
  구신: "짐이 되는 쪽",
  한신: "크게 상관없는 쪽",
};

/**
 * 운 기둥 두 글자가 독자의 삶에서 무엇을 받쳐 주고 무엇이 짐인지(생활 영역). 일간에게 그 오행이 어느 무리(십신 다섯 무리)인지로
 * 고른다. 2026-11-29 외부 편집 평가·회의(P21): '겉기운·속기운'은 좋고 나쁨만 말해 "그래서 내 삶에서 무엇이냐"에 답하지 못했다.
 * 명리 이름은 쓰지 않는다. 사건이 아니라 '그런 일이 무거워지기 쉬운 쪽'으로만 말한다(W05).
 */
export const LUCK_SIDE_WORDS: Record<Category, { support: string; burden: string }> = {
  비겁: { support: "동료·친구와 힘을 모으는 일", burden: "동료·경쟁자와 몫이 나뉘는 일" },
  식상: { support: "표현하고 새로 만들어 보는 일", burden: "말과 일을 벌여 손이 모자라는 일" },
  재성: { support: "돈과 결과를 챙기는 일", burden: "돈과 성과에 쫓기는 일" },
  관성: { support: "맡은 자리와 책임이 힘이 되는 일", burden: "책임과 남의 기대가 무거워지는 일" },
  인성: { support: "배우고 도움을 받는 일", burden: "생각만 길어지고 남에게 기대어 미루는 일" },
};

export interface LuckSides {
  /** 받쳐 주는 쪽(용신·희신인 글자의 생활 영역) */
  support: string[];
  /** 짐이 되는 쪽(기신·구신인 글자의 생활 영역) */
  burden: string[];
}

/** 운 기둥 두 글자 → 받쳐 주는 쪽·짐이 되는 쪽(같은 무리면 한 번만). 크게 상관없는 글자(한신)는 말하지 않는다. */
export function luckSides(
  dayElement: Element,
  ganZhi: string,
  roles: readonly [RoleName, RoleName],
): LuckSides {
  const [stem = "", branch = ""] = [...ganZhi];
  const elements = [stemElement(stem), branchElement(branch)] as const;
  const sides: LuckSides = { support: [], burden: [] };
  elements.forEach((element, i) => {
    const role = roles[i];
    const category = categoryOfElement(dayElement, element);
    const side =
      role === "용신" || role === "희신" ? "support" : role === "기신" || role === "구신" ? "burden" : null;
    if (!side) return;
    const words = LUCK_SIDE_WORDS[category][side];
    if (!sides[side].includes(words)) sides[side].push(words);
  });
  return sides;
}

/**
 * 운 기둥 두 글자의 오행과, 보탬·짐으로 작용하는 글자의 십신 무리(P22 — 장마다 행동의 근거를 셀 때 쓴다. 한신은 빼고 같은 것은 한 번).
 */
export function luckAreas(
  dayElement: Element,
  ganZhi: string,
  roles: readonly [RoleName, RoleName],
): { elements: Element[]; areas: Category[] } {
  const [stem = "", branch = ""] = [...ganZhi];
  const elements = [stemElement(stem), branchElement(branch)];
  const areas = elements.flatMap((element, i) =>
    roles[i] === "한신" ? [] : [categoryOfElement(dayElement, element)],
  );
  return { elements: [...new Set(elements)], areas: [...new Set(areas)] };
}

/**
 * 운 기둥과 타고난 사주의 얽힘 → 뜻을 하나로 고정한 한 줄(없으면 null). P21: 같은 '묶이는 관계'가 장마다 '정체'·'연대'로
 * 반대로 풀렸고, 자리(태어난 달 = 일터)를 AI가 사건처럼 붙였다 → 부딪힘·묶임만, 자리 없이, 정해진 뜻으로. 부딪힘을 먼저 본다.
 * 형·파·해(긴장·서운함·어긋남)는 재료에 넣지 않는다(근거 칸 몫, design.md 5.8).
 */
export function tieLine(relations: readonly { name: string; with: string }[]): string | null {
  const kinds = relations.map((r) => (r.with === "chart" ? "합" : ([...r.name][2] ?? "")));
  if (kinds.includes("충")) return "계획이나 일정이 흔들리기 쉬운 때";
  if (kinds.includes("합")) return "사람이나 일과 단단히 엮이기 쉬운 때(한번 맡으면 쉽게 놓기 어려워요)";
  return null;
}

/** 일간 이름 풀이(책 첫 언급의 괄호 풀이로 그대로 쓴다 — AI가 즉석에서 짓지 않게, P21). 천간 한글 → 풀이. */
export const DAY_STEM_GLOSS: Record<string, string> = {
  갑: "큰 나무처럼 곧게 뻗어 오르는 나무",
  을: "풀과 덩굴처럼 휘어지며 자라는 나무",
  병: "해처럼 밝게 비추는 불",
  정: "촛불처럼 가까이를 밝히는 불",
  무: "산처럼 묵직하게 버티는 흙",
  기: "논밭처럼 기르고 품는 흙",
  경: "바위와 무쇠처럼 단단한 쇠",
  신: "보석처럼 다듬어진 쇠",
  임: "큰 강과 바다 같은 물",
  계: "비와 이슬 같은 물",
};

/** 격 이름 풀이(책 첫 언급의 괄호 풀이로 그대로 쓴다, P21). 모르는 이름은 null. */
export const STRUCTURE_GLOSS: Record<string, string> = {
  식신격: "타고난 재주로 꾸준히 무언가를 만들어 내는 쪽이 중심인 짜임",
  상관격: "틀에 얽매이지 않고 말과 솜씨로 드러내는 쪽이 중심인 짜임",
  편재격: "넓게 움직이며 돈과 기회를 굴리는 쪽이 중심인 짜임",
  정재격: "차근차근 모으고 살림을 꾸리는 쪽이 중심인 짜임",
  편관격: "압박과 큰 책임을 견디며 해내는 쪽이 중심인 짜임",
  정관격: "규칙과 맡은 자리를 바르게 지키는 쪽이 중심인 짜임",
  편인격: "남다르게 배우고 궁리하는 쪽이 중심인 짜임",
  정인격: "배우고 돌보며 믿음을 쌓는 쪽이 중심인 짜임",
  건록격: "스스로 일어서 제 힘으로 자리를 잡는 쪽이 중심인 짜임",
  양인격: "결단이 빠르고 밀어붙이는 힘이 중심인 짜임",
  월겁격: "동료와 겨루며 제 몫을 챙기는 쪽이 중심인 짜임",
};

export function structureGloss(name: string): string | null {
  return STRUCTURE_GLOSS[name] ?? null;
}

/**
 * 별(신살) 한 줄 풀이. 본문에는 이름 없이 뜻만 쓰고(P21 — 이름이 설명 없이 나열돼 전문가용으로 읽혔다), 이름과 풀이는 근거 칸에 싣는다.
 * 겁주지 않고 사건을 예고하지 않는다(W05).
 */
export const STAR_GLOSS: Record<string, string> = {
  천을귀인: "어려울 때 도와줄 사람을 만나기 쉬운 쪽",
  문창귀인: "배움·글·기술 재주와 이어지는 쪽",
  양인: "결단이 빠르고 밀어붙이는 힘이 센 쪽",
  역마: "이동·변화·바깥 활동과 이어지는 쪽",
  도화: "사람의 눈길을 끌고 어울림이 많은 쪽",
  화개: "혼자 깊이 생각하고 파고드는 쪽",
  괴강: "기세가 강하고 주관이 뚜렷한 쪽",
  백호: "기운이 세고 급해지기 쉬워 속도를 고르라는 쪽",
};

/** 별 이름 목록 → 겹친 이름을 뺀 [이름, 풀이] (모르는 이름은 뺀다). */
export function starGlosses(names: readonly string[]): [string, string][] {
  return [...new Set(names)].flatMap((name) => {
    const gloss = STAR_GLOSS[name];
    return gloss ? [[name, gloss] as [string, string]] : [];
  });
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
  /** 받쳐 주는 쪽·짐이 되는 쪽(생활 영역, P21 — '겉기운·속기운'을 대신함) */
  sides: LuckSides;
  /** 두 글자의 오행과 보탬·짐인 글자의 십신 무리(P22 행동 근거) */
  elements: Element[];
  areas: Category[];
  climate: string | null;
  /** 원국과의 얽힘을 뜻 하나로 고정한 한 줄(부딪힘·묶임만, 자리 없이). 없으면 null */
  tie: string | null;
  /** 원국과의 합·충·형·파·해를 자리와 함께(근거 칸·검사용 — AI 재료에는 쓰지 않는다) */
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
    sides: luckSides(story.dayMaster.element, ganZhi, lens.roles),
    ...luckAreas(story.dayMaster.element, ganZhi, lens.roles),
    climate: plainClimate(lens.climate),
    tie: tieLine(lens.relations),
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
