// 다시 쓰기 요청에 붙이는 고칠 점 문구. lexicon `messages`의 문구를 그대로 옮겼고({…}는 채울 값),
// 사전에 문구가 없는 규칙(W11·W13 일부·W15·W16·자막 줄 수)만 같은 말투로 새로 적었다(표시: added).
import type { RuleId, Severity, Violation } from "./types.ts";

export const MESSAGES = {
  empty: "{key}이 비어 있습니다.",
  tooLong: "{key}이 {n}자입니다. 공백 포함 {limit}자 이내로 쓰세요.",
  /** lexicon은 12~40자(옛 B 값). 새 자막 한도(docs/content/design.md 4장)를 채워 쓴다. */
  lineLength: "{id} 장면 {i}번째 줄이 {n}자입니다. 줄마다 공백 포함 {min}~{max}자로 쓰세요.",
  hanjaStrict: "한자를 쓰지 마세요({places}). 한글로만 씁니다.",
  hanjaGloss:
    "한자는 ‘정관(正官)’이나 ‘정관(正官, 바른 규칙의 기운)’처럼 한국어 뒤 괄호 맨 앞에만 쓰세요({places}). 고칠 곳: {quotes}.",
  hanjaRepeat:
    "한자는 리포트 전체에서 용어마다 처음 한 번만 붙입니다. 다음 용어는 괄호 속 한자를 빼고 한글로만 쓰세요: {terms}.",
  formal:
    "해요체로 끝내세요({places}). ‘~합니다’·‘~습니다’ 대신 ‘~어요’·‘~지요’로 씁니다. 고칠 곳: {quotes}.",
  certain:
    "‘반드시’·‘무조건’·‘틀림없이’ 같은 단정하는 말을 빼세요. 행동을 말하는 자리라면 ‘매번’, ‘앞뒤 재지 않고’, ‘끝까지’처럼 다른 말로 바꿉니다. 고칠 곳: {quotes}.",
  unsafe: "미래의 사건이나 건강을 확정하는 표현을 빼세요. 고칠 곳: {quotes}.",
  offLimits: "점수·등급·확률, 굿·부적·개명·유료 상담이라는 말을 빼거나 다른 말로 쓰세요. 고칠 곳: {quotes}.",
  pairNames: "합·충·파의 이름은 쓰지 말고 ‘부딪히는 기운’, ‘묶이는 기운’처럼 뜻으로 쓰세요: {names}.",
  jargon: "명리 용어는 한 문단에 3개까지만 쓰고 쉬운 말로 푸세요. 줄일 문단: {quotes}.",
  digitsReport:
    "아라비아 숫자는 주어진 값({numbers})과 분·시간·번·가지·개를 세는 작은 수에만 씁니다. 다음 숫자를 빼거나 한글로 쓰세요: {quotes}.",
  digitsStrict: "아라비아 숫자는 주어진 연도({years})에만 씁니다. {digits}를 빼세요.",
  /** B fable.rs:678-679: 허용 연도가 없을 때의 앞 문장 */
  digitsNone: "아라비아 숫자는 쓰지 않습니다. {digits}를 빼세요.",
  structure: "격국은 {structure}입니다. {said}이라고 쓰지 마세요.",
  climate: "조후용신 1순위는 {primary}입니다. {said}이라고 쓰지 마세요.",
  basisUnknown: "basis의 ‘{id}’는 facts에 없는 id입니다.",
  basisCount: "basis에 실제 facts의 id를 1~6개 넣으세요.",
  kind: {
    love: "상대의 속마음·재회·결혼을 짐작하거나 단정하는 표현을 빼세요.",
    work: "퇴사·이직·승진·합격을 앞으로 일어날 일처럼 쓰지 마세요.",
    money: "수익률·종목·복권이나 부자가 된다는 예측을 빼세요.",
    people: "실제 갈등이나 배신이 있다고 가정하는 표현을 빼세요.",
  },
  /** added: 자막 줄 수 */
  lineCount: "{id} 장면 자막은 {min}~{max}줄로 쓰세요. 지금 {n}줄입니다.",
  /** added: 자막 필수 낱말(나를 돕는 기운의 낱말, 달마다 할 일의 '이번 달' 등) */
  mustInclude: "{id} 장면 자막에 다음 낱말을 넣으세요: {words}.",
  /** added: W11 (A gemini.py:590 프롬프트 문장을 검사 문구로) */
  repeated:
    "앞에서 이미 쓴 행동을 다시 쓰지 마세요. 기간이나 횟수만 바꾼 같은 행동도 반복입니다. 겹친 줄: {quotes}.",
  /** added: W15 (A gemini.py:593 프롬프트 문장을 검사 문구로) */
  health:
    "입력하지 않은 증상을 단정하지 마세요. 꼭 다뤄야 하면 ‘실제로 그런 증상이 있다면’처럼 조건으로 씁니다. 고칠 곳: {quotes}.",
  /** added: W15 (A gemini.py:589, 결정 T12) */
  finance:
    "금액·비율을 숫자로 쓰지 마세요. 사주에서 투자 비율·금액·비상금 비율을 끌어내지 않습니다. 고칠 곳: {quotes}.",
  /** added: W16 auto 기록 */
  spaced: "자료 이름표의 밑줄을 공백으로 바꿨습니다.",
  /** added 2026-11-28(4단계 실측): W18 일반론 */
  generalLaw:
    "‘누구나 ~하기 마련’, ‘누구에게나 찾아와요’, ‘많은 분이’처럼 모든 사람에게 맞는 일반 법칙으로 말하지 마세요. 이 사주의 근거로 독자에게 해당하는 말만 씁니다. 고칠 곳: {quotes}.",
  /** added 2026-11-28: W19 추상어(soft, 기록만) */
  abstractWord:
    "‘에너지’, ‘기회가 열린다’, ‘절호의 기회’ 같은 추상어 대신 생활에서 무엇이 달라지는지 쓰세요. 고칠 곳: {quotes}.",
  /** added 2026-11-28: W20 이중 공백 auto 기록 */
  doubleSpace: "글자 사이의 겹친 공백을 하나로 줄였습니다.",
  /** added 2026-11-28: W20 붙은 낱말 중복 */
  repeatedPhrase: "같은 낱말이나 구절을 바로 이어 두 번 썼습니다. 하나를 지우세요. 고칠 곳: {quotes}.",
  /** added 2026-11-28: W11 장 사이 비슷한 문장(soft, 기록만) */
  similarSentence:
    "앞 장의 문장과 거의 같은 문장이 있습니다. 같은 해석을 되풀이하지 마세요. 겹친 문장: {quotes}.",
  /** added 2026-11-29(5단계 독자 피드백): W21 '열 해' */
  decadeWord:
    "‘열 해’라고 쓰지 마세요. 독자가 알아듣기 어렵습니다. 본문은 ‘10년’으로 쓰고, 자막은 ‘지금의 대운’ 장면에서만 ‘대운’이라고 부릅니다. 고칠 곳: {quotes}.",
  /** added 2026-11-29(결정 P15 숏폼 장면 재구성): W21 자막의 '십 년' */
  decadeCaption:
    "자막에는 ‘십 년’이라고 쓰지 마세요. 큰 운의 흐름은 ‘지금의 대운’ 장면에서만 ‘대운’이라고 부릅니다. 고칠 곳: {quotes}.",
  /** added 2026-11-29(P15): W21 '대운'은 지금의 대운 장면에만 */
  decadeScene:
    "‘대운’은 ‘지금의 대운’ 장면 자막에만 씁니다. 이 장면에서는 대운·연도 이야기를 빼고 장면의 재료로만 쓰세요. 고칠 곳: {quotes}.",
  /** added 2026-11-29(P15): W21 지금의 대운 장면에 '대운' 없음 */
  decadeMissing:
    "{id} 장면(지금의 대운) 자막에 ‘대운’ 낱말을 넣으세요. ‘십 년’·숫자 대신 ‘대운’이라고 부릅니다.",
  /** added 2026-11-29(6단계 리뷰): W21 이미 시작된 해를 '다가오는' 해로 */
  pastAsComing:
    "이미 시작된 해를 ‘다가오는’ 해로 쓰지 마세요. 오늘 기준으로 ‘올해’, 남은 기간이 짧으면 ‘올해 남은 한 달’처럼 씁니다. 고칠 곳: {quotes}.",
  /** added 2026-11-29(6단계 리뷰): W10 풀이 없는 '위 글자·아래 글자'(soft, 기록만) */
  plainJargon:
    "‘겉기운·속기운·위 글자·아래 글자’는 독자가 모르는 말입니다. 자료의 ‘받쳐 주는 쪽·짐이 되는 쪽’처럼 생활에서 무엇이 가벼워지고 무거워지는지로 쓰세요. 고칠 곳: {quotes}.",
  /** added 2026-11-29(P21): W10 본문의 별(신살) 이름(soft, 기록만) */
  starNames: "별 이름은 본문에 쓰지 말고 뜻만 쓰세요(이름과 풀이는 근거 칸에 실립니다). 고칠 곳: {quotes}.",
  /** added 2026-11-29(P21): W10 본문의 고전 책 이름(soft, 기록만) */
  classicNames:
    "고전 책 이름은 본문에 쓰지 말고 ‘힘의 균형·계절의 온도·타고난 틀’로 말하세요(책 이름은 근거 칸에 실립니다). 고칠 곳: {quotes}.",
  /** added 2026-11-29(P21): W06 되돌릴 수 없는 행동 권유 */
  irreversible:
    "지우기·해지·연락 끊기처럼 되돌릴 수 없는 행동은 권하지 마세요. ‘한곳에 모으기’·‘목록 적기’처럼 되돌릴 수 있는 일로 바꿔 쓰세요. 고칠 곳: {quotes}.",
  /** added 2026-11-29(P21): W15 어린 시절 가정·마음 짐작(soft, 기록만) */
  /** added 2026-11-29(P22): W15 계산 흐름을 실제로 겪은 일처럼(soft, 기록만) */
  pastExperience:
    "독자가 알려 주지 않은 과거 경험을 사실처럼 쓰지 마세요(‘예전처럼’·‘겪었던’). 지나간 시기는 ‘계산에서는 ~한 흐름이었어요’처럼 쓰세요. 고칠 곳: {quotes}.",
  /** added 2026-11-30(P24): W05 구체적 사건 확정 */
  eventClaim:
    "결혼·승진·퇴사·사고 같은 구체적인 사건이 일어난다고 확정하지 마세요. 그 시기의 흐름으로 바꿔 쓰세요(예: ‘관계와 인연의 의미가 깊어지는 해예요’). 고칠 곳: {quotes}.",
  /** added 2026-11-30(P24): W19 본문의 면책 문장(soft) */
  disclaimer:
    "면책 문장은 책 첫머리에 한 번만 있어요. 본문에서는 빼고 흐름을 자신 있게 쓰세요. 고칠 곳: {quotes}.",
  /** added 2026-11-30(P24): W20 긴 문장이 몰린 문단(soft) */
  longSentences:
    "한 문단에 {count}문장이 너무 길어요(공백 포함 90자 넘음). 두 문장으로 나눠 쓰세요. 문단: {quotes}.",
  /** added 2026-11-30(P24): W19 흐리는 말 과다(soft) */
  hedgeDense:
    "한 문단에 ‘~할 수 있어요’·‘가능성’이 {count}번 나와요. 시기의 흐름은 이야기 문장으로 자신 있게 쓰세요. 문단: {quotes}.",
  childhoodGuess:
    "지나간 어린 시절의 가정·마음을 짐작하지 마세요. 계산에서 그 10년이 어떻게 달랐는지만 짧게 쓰세요. 고칠 곳: {quotes}.",
  /** added 2026-11-29(6단계 리뷰): W10 한 문단의 '기운' 과다(soft, 기록만) */
  giDense: "한 문단에 ‘기운’이 {count}번 나옵니다. 생활에서 무엇이 달라지는지로 바꿔 쓰세요. 문단: {quotes}.",
  /** added 2026-11-29(6단계 리뷰): W18 한 문장의 양면 기질(soft, 기록만) */
  twoSided:
    "한 문장에 반대 성격을 나란히 놓아 누구에게나 맞는 말이 됐습니다. 한쪽으로 말하고, 달라지는 때는 조건으로 따로 쓰세요. 고칠 곳: {quotes}.",
  /** added 2026-11-29: W21 자막의 절기 이름 */
  solarTerm:
    "자막에 절기 이름이나 ‘절기’라는 말을 쓰지 마세요. 재료의 ‘이번 달’·‘다음 달’·‘새해 첫 달’ 같은 말로 가리킵니다. 고칠 곳: {quotes}.",
  /** added: W02 auto 기록 (B report.rs:1744-1749) */
  classicGloss: "고전 책 이름에 붙은 한자 풀이를 지웠습니다: {names}.",
} as const;

const MAX_QUOTES = 5;
const QUOTE_SIDE = 6;
const FORMAL_TAIL = 16;

/** `{key}` 자리를 채운다. `({places})`는 장소를 모르면 괄호째 뺀다. */
export function fill(template: string, values: Record<string, string | number>): string {
  let out = template;
  if (values.places === undefined || values.places === "") out = out.replace("({places})", "");
  return out.replace(/\{(\w+)\}/gu, (whole, key: string) => {
    const value = values[key];
    return value === undefined ? whole : String(value);
  });
}

/** 매치와 앞뒤 6자를 ‘…’로 감싼 인용(B report.rs:1606-1614 around). start·end는 UTF-16 위치. */
export function around(text: string, start: number, end: number): string {
  const before = [...text.slice(0, start)].slice(-QUOTE_SIDE).join("");
  const after = [...text.slice(end)].slice(0, QUOTE_SIDE).join("");
  return `‘${`${before}${text.slice(start, end)}${after}`.replaceAll("\n", " ").trim()}’`;
}

/** 합니다체 문장의 끝 16자. 문장 중간에서 잘렸으면 다음 온전한 낱말부터(B report.rs:1251-1258). */
export function formalTail(sentence: string): string {
  const chars = [...sentence];
  const tail = chars.slice(Math.max(0, chars.length - FORMAL_TAIL)).join("");
  const cut = tail.search(/\s/u);
  if (chars.length > FORMAL_TAIL && cut !== -1) {
    const rest = tail.slice(cut + 1);
    if (rest.trim() !== "") return `‘${rest.trim()}’`;
  }
  return `‘${tail.trim()}’`;
}

/** 중복 없이 앞에서부터 다섯 개(lexicon `limits.quotes.maxPerProblem`). */
export function firstQuotes(quotes: readonly string[]): string[] {
  return [...new Set(quotes)].slice(0, MAX_QUOTES);
}

/** 정규식이 맞은 곳마다 인용. 없으면 빈 배열. */
export function quotesOf(pattern: RegExp, text: string): string[] {
  return firstQuotes([...text.matchAll(pattern)].map((m) => around(text, m.index, m.index + m[0].length)));
}

export function violation(
  rule: RuleId,
  severity: Severity,
  code: string,
  message: string,
  excerpt?: string,
): Violation {
  return excerpt === undefined
    ? { rule, severity, code, message }
    : { rule, severity, code, message, excerpt };
}
