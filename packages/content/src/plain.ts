// 계산값을 AI 재료용 쉬운 말로 바꾸는 표. docs/rules/03-writing.md W09·W10(자료부터 쉬운 말로), design.md 4장.
// 이름표(억부·조후·격국·용신·지장간·원국·신강 같은 말)와 합·충 이름은 넣지 않는다. 한자 0자.
import {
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

export const ROLE_WORDS: Record<RoleName, string> = {
  용신: "가장 보탬이 되는 기운",
  희신: "보탬이 되는 기운",
  기신: "가장 짐이 되는 기운",
  구신: "짐이 되는 기운",
  한신: "크게 상관없는 기운",
};

export const VERDICT_WORDS: Record<ForceVerdict, string> = {
  "매우 강한 신강": "스스로 서는 힘이 아주 큰 편",
  신강: "스스로 서는 힘이 큰 편",
  "중화에 가까운 신강": "안팎의 힘이 비교적 고르고, 스스로 서는 힘이 조금 더 큰 편",
  "중화에 가까운 신약": "안팎의 힘이 비교적 고르고, 곁의 힘을 조금 더 받는 편",
  신약: "곁의 힘을 받아 크는 편",
  "매우 약한 신약": "곁의 힘을 많이 받아 크는 편",
};

export const CATEGORY_WORDS: Record<Category, string> = {
  비겁: "나와 같은 기운(동료·경쟁)",
  식상: "표현하고 만들어 내는 기운",
  재성: "재물과 현실 감각의 기운",
  관성: "책임과 규칙의 기운",
  인성: "배움과 돌봄의 기운",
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

export interface PlainLuck {
  tone: string;
  toneKey: ToneKey;
  /** "힘의 균형: 보탬 · 계절의 온도: 짐 · 타고난 틀(사회적 쓰임): 큰 영향 없음" */
  readings: string;
  /** "위 글자는 보탬이 되는 기운, 아래 글자는 짐이 되는 기운" */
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
    roles: `위 글자는 ${ROLE_WORDS[lens.roles[0]]}, 아래 글자는 ${ROLE_WORDS[lens.roles[1]]}`,
    climate: plainClimate(lens.climate),
    ties: plainTies(lens.relations),
  };
}
