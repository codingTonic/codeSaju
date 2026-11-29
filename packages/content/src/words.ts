// 세 층(카드·숏폼·책)이 함께 쓰는 낱말과 한글 읽기. docs/content/design.md 1·2장.
// 엔진 값 중 한자만 담긴 칸(대운·월운·세운의 ganZhi, monthCommand.branch)은 여기서 한글로 바꾼다.
import { attachParticle, type Element, elementWord, type TenGod, type ToneKey } from "@paseo/saju-core";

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

/**
 * 숏폼 자막 재료의 10년 표기: "2026년부터 이어지는 십 년". 자막은 허용 연도 밖의 아라비아 숫자를 쓰지 않으므로(W07)
 * '10년' 대신 한글 '십 년'으로 준다. '열 해'는 쓰지 않는다.
 */
export function decadeCaption(startYear: number): string {
  return `${startYear}년부터 이어지는 십 년`;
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
