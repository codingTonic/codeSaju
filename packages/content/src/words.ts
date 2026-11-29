// 세 층(카드·숏폼·책)이 함께 쓰는 낱말과 한글 읽기. docs/content/design.md 1·2장.
// 엔진 값 중 한자만 담긴 칸(대운·월운·세운의 ganZhi, monthCommand.branch)은 여기서 한글로 바꾼다.
import {
  attachParticle,
  type Category,
  categoryOfElement,
  type Element,
  elementWord,
  type TenGod,
  type ToneKey,
} from "@paseo/saju-core";

export { elementWord };

export const ELEMENT_ORDER: readonly Element[] = ["목", "화", "토", "금", "수"];

/** toneKey → 문장 속 말(카드 4 · 숏폼 재료 · 책 재료 공통). */
export const TONE_WORDS: Record<ToneKey, string> = {
  support: "보탬이 되는 흐름",
  lean_support: "조금 보탬이 되는 흐름",
  mixed: "엇갈리는 흐름",
  even: "고른 흐름",
  lean_burden: "조금 무거운 흐름",
  burden: "버티는 힘이 필요한 흐름",
};

/** toneKey → 카드 5의 행동 배지. 확신하는 말 없이 '어떻게 쓰면 좋은 때인지'만. */
export const TONE_BADGES: Record<ToneKey, string> = {
  support: "움직여 보기 좋은 때",
  lean_support: "조금씩 넓혀 보는 때",
  even: "하던 일을 고르게 잇는 때",
  mixed: "골라서 힘을 쓰는 때",
  lean_burden: "속도를 조금 줄이는 때",
  burden: "지키는 데 힘을 두는 때",
};

/**
 * toneKey → 숏폼 '달마다 할 일' 장면의 문 위 행동 낱말(화면 고정 글). 카드 5 배지(TONE_BADGES)를 줄인 말이라 뜻이 같다.
 * 문 하나의 폭(약 270px)에 들어가도록 짧게 둔다.
 */
export const TONE_ACTIONS: Record<ToneKey, string> = {
  support: "움직여 보기",
  lean_support: "넓혀 보기",
  even: "하던 일 잇기",
  mixed: "골라서 힘쓰기",
  lean_burden: "속도 줄이기",
  burden: "지키기",
};

/**
 * 오행이 일간에게 어떤 무리(십신 다섯 무리)인가 → 생활에서의 뜻(2026-11-29 독자 피드백: 영상의 '기운'이 실제로 무엇인지 몰랐다).
 * long = 숏폼 자막 재료(AI로 감), short = 화면이 기운 이름 아래 작게 그리는 글. 명리 이름(비겁·관성 등)은 쓰지 않는다.
 */
export const CATEGORY_LIFE: Record<Category, { short: string; long: string }> = {
  비겁: { short: "닮은 사람·동료", long: "나와 닮은 사람·동료·스스로 버티는 힘" },
  식상: { short: "표현·재능", long: "표현·재능·하고 싶은 일" },
  재성: { short: "돈·현실 감각", long: "돈·현실 감각·결과를 내는 힘" },
  관성: { short: "책임·남의 기대", long: "책임·규칙·남의 기대" },
  인성: { short: "배움·돌봄·쉼", long: "배움·돌봄·어른의 도움·쉼" },
};

export interface ElementMeaning {
  category: Category;
  /** 화면 작은 글(기운 이름 아래) */
  short: string;
  /** 자막 재료 */
  long: string;
}

/**
 * 그 기운을 많이 가진 사람이 겉으로 어떤 사람인지(도움 카드 '이런 사람' 줄, 숏폼 자막 재료).
 * 오행의 일반적인 성향을 쉬운 말로 옮긴 것이다. 단정하지 않도록 '~한 사람'으로만 쓴다.
 */
export const ELEMENT_PERSON: Record<Element, string> = {
  목: "새 일을 시작하고 남을 키워 주는 사람",
  화: "밝고 표현이 많아 분위기를 띄우는 사람",
  토: "믿음직하고 사람 사이를 잘 잇는 사람",
  금: "원칙이 분명하고 결정이 빠른 사람",
  수: "생각이 깊고 이야기를 잘 들어 주는 사람",
};

/** 일간 오행(dayElement)에게 element가 생활에서 뜻하는 것. 같은 오행 → 비겁, 나를 낳는 오행 → 인성, 나를 누르는 오행 → 관성. */
export function elementMeaning(dayElement: Element, element: Element): ElementMeaning {
  const category = categoryOfElement(dayElement, element);
  return { category, ...CATEGORY_LIFE[category] };
}

const STEM_KO: Record<string, string> = Object.fromEntries(
  [..."甲乙丙丁戊己庚辛壬癸"].map((c, i) => [c, "갑을병정무기경신임계"[i] as string]),
);
const BRANCH_KO: Record<string, string> = Object.fromEntries(
  [..."子丑寅卯辰巳午未申酉戌亥"].map((c, i) => [c, "자축인묘진사오미신유술해"[i] as string]),
);

/** 한자 간지·지지 → 한글 읽기: "壬午" → "임오", "卯" → "묘". 모르는 글자는 그대로 둔다. */
export function ganzhiKo(ganzhi: string): string {
  return [...ganzhi].map((c) => STEM_KO[c] ?? BRANCH_KO[c] ?? c).join("");
}

/** "나무" → "나무예요", "흐름" → "흐름이에요" */
export function isIt(word: string): string {
  return attachParticle(word, "이에요", "예요");
}

/** "나무·불" 처럼 가운뎃점으로 잇는다. */
export function joinWords(words: readonly string[]): string {
  return words.join("·");
}

/** 둘이면 "나무와 불", 셋 이상이면 "나무·불·흙". */
export function andWords(words: readonly string[]): string {
  if (words.length === 2) {
    const [a, b] = words as [string, string];
    return `${attachParticle(a, "과", "와")} ${b}`;
  }
  return joinWords(words);
}

/** "2032-04-12" → "2032년 4월" */
export function yearMonth(isoDate: string): string {
  return `${isoDate.slice(0, 4)}년 ${Number(isoDate.slice(5, 7))}월`;
}

/**
 * 10년(대운)을 독자에게 보일 때의 표기(카드·책 재료): "2026년부터 10년". '열 해'는 쓰지 않는다 — 일반 독자가
 * 알아듣지 못했다(5단계 피드백). 끝 연도는 붙이지 않는다 — 끝 연도(= 다음 대운 전환일의 연도)를 붙인
 * "2026~2036년"·"2026년부터 2036년까지"는 열한 해로 읽힌다(4단계 실측).
 */
export function decadeSpan(startYear: number): string {
  return `${startYear}년부터 10년`;
}

/** 대운 풀이(카드 4 용어 칸, 책 첫 언급 괄호 풀이와 같은 뜻). */
export const DECADE_GLOSS = "10년마다 바뀌는 큰 운의 흐름";
/** 절기 풀이(카드 5 용어 칸, 책 첫 언급). */
export const SOLAR_TERM_GLOSS = "계절이 바뀌는 마디";

/** "2026-11-07" → "11월 7일" */
export function monthDay(isoDate: string): string {
  return `${Number(isoDate.slice(5, 7))}월 ${Number(isoDate.slice(8, 10))}일`;
}

/** 날짜를 앞에 둔 절기 구간 표기(카드 5 줄): "11월 7일부터 (입동)". 절기 이름은 괄호 속 보조 정보. */
export function windowLabel(window: { name: string; startDate: string }): string {
  return `${monthDay(window.startDate)}부터 (${window.name})`;
}

/** 책 재료의 절기 구간 표기: "11월 7일부터 한 달(입동 무렵)". */
export function windowSpan(window: { name: string; startDate: string }): string {
  return `${monthDay(window.startDate)}부터 한 달(${window.name} 무렵)`;
}

export type Axis = "비겁" | "식상" | "재성" | "관성" | "인성";

const TEN_GOD_AXIS: Record<TenGod, Axis> = {
  비견: "비겁",
  겁재: "비겁",
  식신: "식상",
  상관: "식상",
  편재: "재성",
  정재: "재성",
  편관: "관성",
  정관: "관성",
  편인: "인성",
  정인: "인성",
};

export function axisOf(tenGod: TenGod): Axis {
  return TEN_GOD_AXIS[tenGod];
}

/** 십신 축 → 일상 주제(책 3장 초점, 고민이 없을 때). 명리 이름은 근거 칸에만. */
export const AXIS_TOPICS: Record<Axis, string> = {
  비겁: "사람 사이에서 나를 지키는 일",
  식상: "표현하고 새로 해 보는 일",
  재성: "돈을 쓰는 기준과 새는 곳",
  관성: "일에서 맡는 역할과 책임",
  인성: "배우고 정리하는 일",
};

/**
 * 고민 종류 × 십신 무리 → 그 고민에서 그 무리가 드러나는 모양(책 4장 재료, 6단계 리뷰 C5·Gemini — 1·3·4장이 같은 재료를 받아
 * 같은 해석을 되풀이했고, 4장 조언이 사주 근거와 이어지지 않았다). 명리 이름은 쓰지 않는다. '그 밖' 고민은 4장이 없다.
 */
export const CONCERN_SHAPES: Record<"love" | "work" | "money" | "people", Record<Axis, string>> = {
  money: {
    비겁: "사람·모임에 함께 쓰는 돈",
    식상: "먹는 것·취미·하고 싶은 일에 쓰는 돈",
    재성: "더 벌고 굴리려다 나가는 돈",
    관성: "체면·의무로 나가는 돈",
    인성: "배움·준비에 쓰는 돈",
  },
  love: {
    비겁: "내 방식과 자존심을 지키려는 마음",
    식상: "마음을 표현하고 챙겨 주는 모양",
    재성: "현실 조건과 함께 보내는 시간을 따지는 모양",
    관성: "관계의 약속과 책임을 무겁게 여기는 모양",
    인성: "보살핌을 받고 싶은 마음과 기다림",
  },
  work: {
    비겁: "동료와 나란히 겨루며 일하는 모양",
    식상: "생각을 내고 직접 만들어 보는 일",
    재성: "결과와 성과를 챙기는 일",
    관성: "맡은 자리와 규칙을 지키는 일",
    인성: "배우고 자료를 정리하는 일",
  },
  people: {
    비겁: "또래·동료와 어깨를 나란히 하는 사이",
    식상: "말과 표현으로 다가가는 사이",
    재성: "주고받는 것이 분명한 사이",
    관성: "윗사람·규칙이 있는 사이",
    인성: "돌봐 주고 돌봄을 받는 사이",
  },
};

/** 한글 수 낱말(개수·달 수 — 자막 재료처럼 숫자를 쓰지 않는 곳). 0은 "없음". */
const COUNT_KO = ["없음", "하나", "둘", "셋", "넷", "다섯", "여섯", "일곱", "여덟", "아홉", "열"];
export function countWord(n: number): string {
  return COUNT_KO[n] ?? String(n);
}

/** 달 수 앞말: 1 → "한", 3 → "석"("석 달"), 4 → "넉". */
const MONTH_COUNT_KO = [
  "",
  "한",
  "두",
  "석",
  "넉",
  "다섯",
  "여섯",
  "일곱",
  "여덟",
  "아홉",
  "열",
  "열한",
  "열두",
];
export function monthCountWord(n: number): string {
  return MONTH_COUNT_KO[n] ?? String(n);
}

/**
 * toneKey → 숏폼 문 위의 흐름 말(이웃한 달의 할 일 낱말이 같을 때 둘째 문에 대신 쓴다 — 6단계 리뷰 Grok: 같은 배지가 이어지면
 * 그림이 '달마다 다르다'를 못 보여 준다). TONE_WORDS와 같은 뜻을 문 폭에 맞게 줄였다.
 */
export const TONE_MONTH_WORDS: Record<ToneKey, string> = {
  support: "보탬이 큰 달",
  lean_support: "조금 보탬인 달",
  even: "고른 달",
  mixed: "엇갈리는 달",
  lean_burden: "조금 무거운 달",
  burden: "버티는 달",
};
