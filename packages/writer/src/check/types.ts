// 글쓰기 검사의 공용 형식. 규칙: docs/rules/03-writing.md (W01~W16, 4단계 실측 뒤 추가 W18~W20, 5단계 독자 피드백 뒤 추가 W21), 사전: fixtures/golden/writing-lexicon.json.
// 검사기(check/)와 생성기(generate/)가 이 형식으로 만난다. 생성기는 검사 함수를 주입받는다.
import type { ConcernKind } from "@paseo/content";

export type RuleId =
  | "W01"
  | "W02"
  | "W03"
  | "W04"
  | "W05"
  | "W06"
  | "W07"
  | "W08"
  | "W09"
  | "W10"
  | "W11"
  | "W12"
  | "W13"
  | "W14"
  | "W15"
  | "W16"
  | "W18"
  | "W19"
  | "W20"
  | "W21";

/** hard: 다시 쓰게 한다. soft: 기록만. auto: 검사기가 고쳤다(고친 글은 CheckResult.text). */
export type Severity = "hard" | "soft" | "auto";

export interface Violation {
  rule: RuleId;
  severity: Severity;
  /** 기계가 읽는 세부 코드, 예: "formal-ending", "certain-word" */
  code: string;
  /** 다시 쓰기 요청에 그대로 붙일 한국어 고칠 점(lexicon messages 기반) */
  message: string;
  /** 걸린 글 조각 */
  excerpt?: string;
}

/** 자막 모드: 숏폼 제목·자막·맺음(한자 0자, 숫자는 허용 연도만). 본문 모드: 책형(첫 언급 괄호 한자). */
export type TextMode = "caption" | "body";

export interface CheckContext {
  mode: TextMode;
  /** 자막 모드: 허용 네 자리 연도. 본문 모드: 계산이 준 허용 숫자(대운 연도·나이·10·올해/다음 해·절기 구간 날짜 등) */
  allowedNumbers: readonly number[];
  /** W14: 고민 종류별 금지 표현 */
  concernKind: ConcernKind | null;
  /** 본문 모드에서 고민 글에 적힌 숫자는 허용(W07). 자막 모드에서는 쓰지 않는다. */
  concernText: string | null;
  /** W03: 앞 호출에서 이미 괄호 풀이를 붙인 용어(한글) */
  glossedTerms: readonly string[];
  /** W08: 본문이 단정한 계산값과 대조할 값 */
  computed: {
    /** 계산 격국 이름, 예: "건록격" */
    structureName: string;
    /** 조후 1순위 천간+오행 한글, 예: "병화" */
    climatePrimary: string;
  };
  /** W11: 앞 장·앞 층에서 이미 쓴 행동 줄 */
  priorActions: readonly string[];
  /** W11 확장(soft): 앞 장들의 글(문단·문장 — 검사기가 문장으로 나눈다). 없으면 장 사이 문장 비교를 하지 않는다. */
  priorSentences?: readonly string[];
  /** 고칠 점 문구에 넣을 장소 이름(예: "1장", "meeting 장면"). 없으면 문구의 장소 괄호를 뺀다. */
  place?: string;
  /** 자막 제목(첫 장면 훅 겸용): W01 해요체 검사에서 뺀다(B fable.rs:651). */
  isTitle?: boolean;
  /**
   * 자막 모드: 이 줄이 속한 장면의 '대운' 규칙(CaptionRule.decade). "forbidden"이면 '대운'을 쓸 수 없다(W21 decade-scene).
   * 주지 않으면 장면을 모르는 낱줄로 보고 보지 않는다.
   */
  decade?: "required" | "forbidden";
  /**
   * 본문 모드: 기준일의 달력 연도(6단계 리뷰 뒤 추가). 주면 이 연도와 그 앞의 해를 '다가오는 해'로 쓴 곳을 잡는다(W21 past-as-coming).
   */
  referenceYear?: number;
  /** 글 전체가 행동 칸(doOne·doNot·stopCondition 등): 목록 줄이 아니어도 W11 행동 줄로 본다. */
  isAction?: boolean;
}

export interface CheckResult {
  /** auto 규칙(W03 두 번째 풀이 제거, W16 밑줄 등)을 적용한 글 */
  text: string;
  violations: Violation[];
  /** 이 글에서 새로 괄호 풀이를 붙인 용어(다음 호출의 glossedTerms에 더한다) */
  newGlossedTerms: string[];
  /** 이 글의 행동 줄(다음 호출의 priorActions에 더한다) */
  actions: string[];
}

export type CheckText = (text: string, context: CheckContext) => CheckResult;

export function hardViolations(result: CheckResult): Violation[] {
  return result.violations.filter((v) => v.severity === "hard");
}
