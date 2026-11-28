// 생성기 입력·의존성·결과 형식. 결과는 장(장면)마다 상태를 남겨, 실패해도 "이어서 쓰기"가 되게 한다(T15·P11).
import {
  type ChapterId,
  type Concern,
  type ConcernKind,
  checkConcernText,
  type Part,
  type SafetyNote,
  type SceneId,
  type Storyboard,
} from "@paseo/content";
import type { CheckText, RuleId, Severity } from "../check/types.ts";
import type { CallBudget } from "./budget.ts";
import type { Provider, ProviderErrorKind, ThinkingLevel, Usage } from "./provider.ts";

/** 고민 입력. 글은 비어 있으면 '종류만'(design.md 1.1). 고민이 없으면 null. */
export interface ConcernInput {
  kind: ConcernKind;
  text?: string | null;
}

export interface ResolvedConcern {
  concern: Concern;
  /** 앞뒤 공백을 자른 고민 글(10~600자일 때만) */
  text: string | null;
}

/** 입력 검사는 앞단에서 끝났다고 보고, 길이가 어긋난 글은 프로그램 오류로 던진다. */
export function resolveConcern(input: ConcernInput | null): ResolvedConcern {
  if (!input) return { concern: null, text: null };
  const text = (input.text ?? "").trim();
  const state = checkConcernText(text);
  if (state === "too-short" || state === "too-long") {
    throw new RangeError(`concern text must be empty or 10~600 code points (got ${state})`);
  }
  return state === "ok"
    ? { concern: { kind: input.kind, hasText: true }, text }
    : { concern: { kind: input.kind, hasText: false }, text: null };
}

export interface WriterDeps {
  provider: Provider;
  /** 글쓰기 검사(03 W01~W16·W18~W20). 생성기는 구현을 모르고 이 함수만 부른다. */
  check: CheckText;
  /** 풀이 하나의 요청 상한. 영상·책이 같이 쓸지는 부르는 쪽이 정한다. */
  budget: CallBudget;
  /** 생략하면 공급자 기본 모델 */
  model?: string;
  /** 호출 하나의 최대 시도. 기본 2(T14) */
  maxAttempts?: number;
  /** 영상 자막 호출의 추론 깊이. 생략하면 video.ts CAPTION_THINKING("low"), null이면 모델 기본값 */
  captionThinking?: ThinkingLevel | null;
  /** 진단용: 시도마다 초안·검사 결과를 받는다(견본 스크립트·운영 점검). 결과 형식에는 남기지 않는다. */
  trace?: (event: AttemptTrace) => void;
}

// ── 운영자 기록(P10: 화면·API 응답에 내보내지 않는다) ─────────────────

export interface AttemptRecord {
  attempt: number;
  /** write: 장(장면) 전체를 씀 · repair: 걸린 문장(책)이나 걸린 장면(영상)만 다시 받아 끼움 */
  mode: "write" | "repair";
  /** 이 시도에서 요청한 장 id(영상은 "video", 장면 고치기면 그 장면 id) */
  requested: string[];
  model: string | null;
  usage: Usage | null;
  /** 요청을 보내고 답(또는 오류)을 받기까지(ms). 예산이 없어 보내지 않았으면 null */
  latencyMs: number | null;
  /** 이 시도 뒤 남은 고칠 점(다음 시도 프롬프트에 붙는다) */
  problems: string[];
  error: { kind: ProviderErrorKind; message: string } | null;
}

/** 진단용 검사 결과 한 건. */
export interface TraceViolation {
  /** 장·장면 id */
  part: string;
  rule: RuleId;
  code: string;
  severity: Severity;
  message: string;
  /** 걸린 문장 전체(찾았을 때) */
  sentences: string[];
}

/** 진단용 장 분량. */
export interface TraceLength {
  id: string;
  length: number;
  floor: number;
  passed: boolean;
}

/** 진단용 문장 고치기 한 건. */
export interface TraceRepair {
  id: string;
  part: string;
  sentence: string;
  fixes: string[];
  replacement: string | null;
}

/** 시도 하나의 진단 기록(WriterDeps.trace). 공급자 응답 원문을 담으므로 운영자 저장소 밖으로 내보내지 않는다(P10). */
export interface AttemptTrace {
  call: string;
  record: AttemptRecord;
  /** write: 받은 JSON 그대로(형식 검사 전) */
  draft: unknown;
  /** repair: 보낸 문장과 받은 문장 */
  repairs: TraceRepair[] | null;
  violations: TraceViolation[];
  lengths: TraceLength[];
}

/**
 * - check: 마지막 시도 뒤에도 hard 문제·형식 오류·하한 미달이 남음
 * - budget: 요청 상한을 다 씀
 * - provider: 공급자 오류(halts면 작업 전체가 멈춤)
 * - blocked: 앞 호출이 실패·정지해 이 호출을 보내지 않음(이어서 쓰기 대상)
 */
export type FailureReason = "check" | "budget" | "provider" | "blocked";

export interface CallRecord {
  /** "video" 또는 책 호출 번호("book-1"…) */
  key: string;
  status: "done" | "failed" | "pending";
  attempts: AttemptRecord[];
  failure: FailureReason | null;
  /** soft 문제·권장 분량 미달 같은 운영자 메모 */
  notes: string[];
}

// ── 숏폼 ─────────────────────────────────────────────────────

export interface VideoScene {
  id: SceneId;
  lines: string[];
}

export interface VideoScript {
  /** 훅 장면 자막(제목 겸용, design.md 4장) */
  title: string;
  scenes: VideoScene[];
  /** 맺음(오늘의 작은 의식 장면 자막) */
  closing: string;
}

export interface VideoScriptResult {
  /** unavailable: 배역 계산 실패로 영상을 만들 수 없음(카드만 남음, T15) */
  status: "done" | "failed" | "unavailable";
  script: VideoScript | null;
  storyboard: Storyboard | null;
  call: CallRecord;
  /** 공급자가 작업 정지 오류를 냈다(이후 요청을 보내지 말 것) */
  halted: boolean;
}

// ── 책 ──────────────────────────────────────────────────────

export interface ActionPair {
  doOne: string;
  stopCondition: string;
}

/** 장마다 문단과 따로 받는 칸(Q3·Q4). 장에 해당하는 칸만 채워진다(design.md 5.1). */
export interface ChapterFields {
  choice?: string;
  doOne?: string;
  doNot?: string;
  stopCondition?: string;
  flipCondition?: string;
  windows?: ({ term: string } & ActionPair)[];
  years?: ({ year: number } & ActionPair)[];
  asIs?: string;
  growing?: string;
  hardship?: ActionPair;
  peace?: ActionPair;
  now?: { doOne: string };
  steady?: ActionPair;
  stance?: string;
  keyYears?: { year: number; doOne: string }[];
  segments?: { keep: string }[];
  rituals?: { when: string; doOne: string }[];
}

export interface WrittenChapter {
  id: ChapterId;
  title: string;
  /** 검사기 auto 수정을 거친 문단 */
  paragraphs: string[];
  evidenceIds: string[];
  fields: ChapterFields;
  /** 문단 합계 글자 수(공백 포함, 코드포인트) */
  length: number;
  /** 심화편에 넘기는 요지 한 줄(첫 문장) */
  gist: string;
  /** 이 장의 행동 줄(W11 — 뒤 호출의 이미 쓴 줄) */
  actions: string[];
  /** 이 장에서 처음 괄호 풀이를 붙인 용어(W03 — 뒤 호출로 이어짐) */
  newGlossedTerms: string[];
}

export interface ChapterResult {
  id: ChapterId;
  /** 설계 번호(서두 0, 1~9) */
  number: number;
  /** 계획의 장 제목(AI 제목은 content.title) */
  plannedTitle: string;
  status: "done" | "failed" | "pending";
  content: WrittenChapter | null;
  /** 장 아래 서버가 고정으로 그리는 안전 문장 */
  safety: SafetyNote[];
}

/** 뒤 호출·뒤 층으로 넘기는 것(W03·W11). */
export interface CarryState {
  glossedTerms: string[];
  actions: string[];
}

export interface BookPartResult {
  part: Part;
  /** complete: 모든 장 완료 · partial: 일부 완료(이어서 쓰기) · failed: 완료된 장 없음 */
  status: "complete" | "partial" | "failed";
  chapters: ChapterResult[];
  calls: CallRecord[];
  /** 완료된 장까지의 W03·W11 상태(심화편이 이어받는다) */
  carry: CarryState;
  halted: boolean;
}
