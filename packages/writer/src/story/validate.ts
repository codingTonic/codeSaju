// 영상 B 자막 검증(P23). AI가 줄인 자막이 원문 문장으로 뒷받침되는지 본다 — 원문에 없는 운세·사건·성격·경험이 붙으면 걸린다.
// 1) 형식: 1~2줄, 줄당 6~20자, 장면 합계 40자 이하, 강조 낱말은 자막 안에 있는 말
// 2) 글쓰기 검사(checkText 자막 모드): 해요체·한자·숫자·단정어·사건 확정·관계 이름 등 영상 A와 같은 규칙
// 3) 원문 뒷받침: 자막의 내용어(조사·어미를 떼어 낸 낱말)가 원문에 있는 비율, 그리고 '판단 낱말'(시기·좋고 나쁨·명리 용어·
//    사건)은 원문에 없으면 하나라도 걸린다
// 4) 명리 용어(대운·일간 등)는 원문에 있어도 자막에서는 쉬운 말로 풀어야 한다(영상은 풀이 괄호를 보여 줄 자리가 없다)
// 5) 겹침: 앞 장면 자막과 거의 같은 글(글자 비율 0.75 이상)이거나 같은 내용어를 절반 넘게 되풀이하면 뒤 장면을 뺀다

import { sequenceRatio } from "../check/sequence-matcher.ts";
import type { CheckContext, CheckText } from "../check/types.ts";
import type { SceneCheck, SourceSentence } from "./types.ts";

export const LINE_CHARS: readonly [number, number] = [6, 20];
export const SCENE_MAX_CHARS = 40;
export const SUPPORT_MIN = 0.7;
export const DUPLICATE_RATIO = 0.75;
/** 두 글의 내용어 겹침(작은 쪽 기준)이 이 이상이면 같은 말을 되풀이한 것으로 본다 */
export const OVERLAP_RATIO = 0.5;

/** 자막에 그대로 두지 않는 명리 용어(쉬운 말로 풀어야 함) */
const JARGON =
  /대운|세운|일간|일주|용신|희신|기신|십성|식신|상관|편재|정재|편관|정관|편인|정인|비견|겁재|신강|신약|격국|천간|지지|오행|합충/gu;

/** 낱말 끝에서 떼어 내는 조사·어미(긴 것부터). */
const ENDINGS = [
  "이에요",
  "예요",
  "에요",
  "해요",
  "어요",
  "아요",
  "세요",
  "져요",
  "워요",
  "줘요",
  "돼요",
  "와요",
  "로운",
  "에서",
  "으로",
  "부터",
  "까지",
  "처럼",
  "보다",
  "하게",
  "하고",
  "하며",
  "해서",
  "하면",
  "하는",
  "했던",
  "이라",
  "이고",
  "에는",
  "에게",
  "한테",
  "로",
  "을",
  "를",
  "이",
  "가",
  "은",
  "는",
  "의",
  "에",
  "도",
  "만",
  "과",
  "와",
  "고",
  "며",
  "게",
  "지",
  "요",
  "한",
  "할",
  "해",
  "운",
  "인",
];

/** 내용어가 아닌 말(문장을 잇거나 정도만 더하는 말) */
const STOP = new Set([
  "그",
  "이",
  "저",
  "것",
  "수",
  "때",
  "더",
  "잘",
  "좀",
  "조금",
  "아주",
  "참",
  "꼭",
  "다시",
  "또",
  "이제",
  "바로",
  "모두",
  "함께",
  "하나",
  "있",
  "없",
  "되",
  "하",
  "같",
  "보",
  "주",
  "나",
  "내",
  "당신",
  "님",
]);

/**
 * 원문에 없으면 하나라도 걸리는 '판단 낱말': 시기, 좋고 나쁨, 명리 용어, 다섯 기운, 사건. 자막이 원문에 없는 해석을 더하는 길목이다.
 */
const JUDGMENT = new RegExp(
  [
    // 시기·좋고 나쁨·사건·명리 용어(낱말 첫머리에서만 — '짐작'의 '짐' 같은 것은 넘긴다)
    "(?<![가-힣])(?:올해|내년|새해|다음 해|10년|십 년|대운|이번 달|다음 달|좋은|나쁜|위험|행운|성공|실패|기회|짐(?![작승])|보탬|무거|가벼|힘든|편안|평안|든든|결실|성과|위기|고비|결혼|이혼|재회|승진|이직|퇴사|창업|합격|취업|사고|질병|건강|재물|인연|사랑|연애)",
    // 다섯 기운·계절은 낱말 하나로 설 때만('물론'·'불안'·'선물'은 넘긴다)
    "(?<![가-힣])(?:나무|불|흙|쇠|물|돈|봄|여름|가을|겨울)(?=[이가은는을를의과와도로에만]|\\s|$)",
  ].join("|"),
  "gu",
);

/** 낱말 하나 → 비교할 줄기(조사·어미를 한 번 떼고, 두 글자 아래로는 줄이지 않는다). */
export function stem(word: string): string {
  const clean = word.replace(/[^가-힣]/gu, "");
  for (const ending of ENDINGS) {
    if (clean.length - ending.length >= 2 && clean.endsWith(ending)) return clean.slice(0, -ending.length);
  }
  return clean;
}

/** 자막의 내용어 줄기들(두 글자 이상, 멈춤말 제외) */
export function contentStems(text: string): string[] {
  return text
    .split(/\s+/u)
    .map(stem)
    .filter((s) => [...s].length >= 2 && !STOP.has(s));
}

/** 줄기가 원문에 있는가: 그대로, 또는 끝 한 글자를 뗀 앞부분(두 글자 이상)이 원문에 있으면 뒷받침된 것으로 본다(활용형 차이). */
function supported(stemText: string, source: string): boolean {
  if (source.includes(stemText)) return true;
  const chars = [...stemText];
  return chars.length >= 3 && source.includes(chars.slice(0, -1).join(""));
}

export interface CaptionDraft {
  id: string;
  lines: string[];
  emphasis: string | null;
}

export function checkScene(
  draft: CaptionDraft,
  sources: readonly SourceSentence[],
  check: CheckText,
  context: CheckContext,
): SceneCheck {
  const problems: string[] = [];
  const lines = draft.lines.map((l) => l.trim()).filter((l) => l !== "");
  if (lines.length < 1 || lines.length > 2) problems.push("자막은 1~2줄로 써 주세요.");
  for (const line of lines) {
    const n = [...line].length;
    if (n < LINE_CHARS[0] || n > LINE_CHARS[1])
      problems.push(`한 줄은 공백 포함 ${LINE_CHARS[0]}~${LINE_CHARS[1]}자로 써 주세요(“${line}”은 ${n}자).`);
  }
  const total = [...lines.join("")].length;
  if (total > SCENE_MAX_CHARS)
    problems.push(`장면 자막 합계는 공백 포함 ${SCENE_MAX_CHARS}자 이하로 써 주세요(지금 ${total}자).`);
  for (const line of lines) {
    const result = check(line, { ...context, place: draft.id });
    for (const v of result.violations) if (v.severity === "hard") problems.push(v.message);
  }
  const source = sources.map((s) => s.text).join(" ");
  const caption = lines.join(" ");
  const stems = contentStems(caption);
  const hits = stems.filter((s) => supported(s, source)).length;
  const support = stems.length === 0 ? 1 : hits / stems.length;
  const unsupported = [...new Set([...caption.matchAll(JUDGMENT)].map((m) => m[0]))].filter(
    (w) => !source.includes(w),
  );
  if (support < SUPPORT_MIN)
    problems.push(
      `자막의 낱말 가운데 원문에 없는 말이 많아요(원문 낱말 비율 ${Math.round(support * 100)}%). 원문 문장의 말을 줄여서 써 주세요.`,
    );
  const jargon = [...new Set([...caption.matchAll(JARGON)].map((m) => m[0]))];
  if (jargon.length > 0)
    problems.push(`명리 용어(${jargon.join(", ")})는 자막에서 쉬운 말로 풀어 써 주세요.`);
  if (unsupported.length > 0)
    problems.push(`원문에 없는 판단을 더했어요(${unsupported.join(", ")}). 원문에 있는 말로만 써 주세요.`);
  if (draft.emphasis !== null && !caption.includes(draft.emphasis))
    problems.push("강조 낱말은 자막에 그대로 있는 말 하나로 골라 주세요.");
  return {
    id: draft.id,
    ok: problems.length === 0,
    support: Math.round(support * 100) / 100,
    unsupported,
    problems,
  };
}

/** 두 글의 내용어 줄기 겹침 비율(내용어가 적은 쪽 기준, 0~1) */
export function stemOverlap(a: string, b: string): number {
  const left = new Set(contentStems(a));
  const right = new Set(contentStems(b));
  const small = Math.min(left.size, right.size);
  if (small === 0) return 0;
  let shared = 0;
  for (const s of left) if (right.has(s)) shared += 1;
  return shared / small;
}

/** 앞 장면과 거의 같은 자막(글자 비율)이거나 같은 내용어를 절반 넘게 되풀이하면 true */
export function duplicateOf(caption: string, earlier: readonly string[]): boolean {
  return earlier.some(
    (e) => sequenceRatio(caption, e) >= DUPLICATE_RATIO || stemOverlap(caption, e) >= OVERLAP_RATIO,
  );
}
