// 영상 B "내 인생 이야기"(P23) 계획의 형식. 완성된 책(BookPartResult)이 유일한 해석 원본이다.
// - 장면 고르기·그림·시간은 코드가 정한다(같은 책 → 같은 장면·같은 원문). AI는 고른 원문 문장을 자막 길이로 줄이기만 한다.
// - 장면마다 원문 위치(편·장·문단/칸·문장)와 원문을 남기고, 자막이 원문으로 뒷받침되는지 검사한 기록을 함께 둔다.
import type { ChapterId, Mood } from "@paseo/content";
import type { ActionKindId } from "../generate/action-kinds.ts";
import type { AttemptRecord } from "../generate/types.ts";

export type BookPartKey = "basic" | "deep";

export type StoryRole = "hook" | "trait" | "now" | "focus" | "change" | "advice" | "closing";

export type StoryVisual =
  | "intro"
  | "trait"
  | "burden"
  | "crossroads"
  | "path"
  | "door"
  | "book"
  | "rest"
  | "together"
  | "coins"
  | "calendar"
  | "seed"
  | "closing";

export type StoryAction = "stand" | "walk" | "pause" | "carry" | "sit" | "cheer";
export type StoryEmotion = "smile" | "calm" | "soft" | "strained";

/** 책의 주제(장면 구성을 정하는 데 쓴다). */
export type StoryTopic = "work" | "money" | "relation" | "change" | "growth" | "rest" | "self";

/** 원문 위치: 편·장·문단 번호·문장 번호, 또는 칸 경로(예: "years.1.doOne"). */
export interface SourceRef {
  part: BookPartKey;
  chapter: ChapterId;
  /** paragraph: 본문 문단, field: 행동·기조 칸 */
  where: "paragraph" | "field";
  /** 문단 번호(0부터) 또는 칸 경로 */
  at: number | string;
  /** 문단 안 문장 번호(0부터). 칸이면 0 */
  sentence: number;
}

/** 책에서 뽑은 문장 하나(원문 그대로). */
export interface SourceSentence {
  ref: SourceRef;
  text: string;
  /** 장의 첫 문단 첫 문장(결론 문장 — P21 '결론 먼저') */
  lead: boolean;
  /** 장의 마지막 문단 마지막 문장(여운·정리 문장 — 맺음 슬롯 가산) */
  tail?: boolean;
  /** 칸이면 칸 이름(doOne·choice·stance·keep …) */
  field: string | null;
  /** 권하는 행동 칸이면 그 종류(P22 action-kinds) */
  actionKind: ActionKindId | null;
  /** 문장에 든 연도(계산이 준 값 — 그림 글판으로만 쓴다) */
  year: number | null;
}

export interface BookSource {
  parts: BookPartKey[];
  /** 쓴 장의 제목·문단·칸의 정렬된 JSON SHA-256 앞 32자(같은 책이면 같은 값) */
  bookHash: string;
  sentences: SourceSentence[];
  /** 있는 장(편 순서) */
  chapters: ChapterId[];
}

/** 책 전체에서 센 주제의 무게(높은 순). */
export interface BookFocus {
  topics: { topic: StoryTopic; score: number }[];
  primary: StoryTopic;
  secondary: StoryTopic | null;
  /** 장면 순서를 정한 이야기 틀 */
  arc: "question-first" | "change-first" | "trait-first";
}

/** 코드가 정한 장면 틀(자막을 쓰기 전). */
export interface PlannedScene {
  id: string;
  role: StoryRole;
  /** 장면의 바탕 문장(1~2개, 원문 그대로) */
  sources: SourceSentence[];
  visual: StoryVisual;
  action: StoryAction;
  emotion: StoryEmotion;
  mood: Mood;
  /** 그림 위 작은 글판(연도 등). 없으면 null */
  plate: string | null;
  /** 시간이 넘치면 먼저 빼는 장면 */
  optional: boolean;
  /** 이 장면이 다루는 주제(없으면 null) */
  topic: StoryTopic | null;
}

/** 장면 하나의 검증 결과. */
export interface SceneCheck {
  id: string;
  ok: boolean;
  /** 원문에 있는 내용어 비율(0~1) */
  support: number;
  /** 원문에 없는 '판단 낱말'(시기·좋고 나쁨·명리 용어 등) */
  unsupported: string[];
  problems: string[];
}

export interface StoryScenePlan extends PlannedScene {
  lines: string[];
  emphasis: string | null;
  seconds: number;
}

export interface StoryValidation {
  scenes: SceneCheck[];
  /** 빼 버린 장면과 까닭 */
  dropped: { id: string; reason: string }[];
  /** 책 문장이 계산값과 어긋난 곳(이 문장은 영상에 쓰지 않았다 — 원본 쪽에서 고칠 일) */
  bookConflicts: { ref: SourceRef; text: string; claim: string }[];
  /** 같은 뜻으로 겹쳐 뺀 장면 */
  duplicates: string[];
  totalSeconds: number;
}

/** 영상 B 계획(DB story.current/next.plan에 저장 — 운영자 기록). */
export interface StoryPlan {
  type: "book_story";
  /** 풀이 id(책은 풀이마다 하나) */
  bookId: string;
  bookHash: string;
  parts: BookPartKey[];
  targetSeconds: number;
  focus: BookFocus;
  transitionSeconds: number;
  scenes: StoryScenePlan[];
  validation: StoryValidation;
  /** AI 요청 기록(시도·모델·토큰·지연) */
  attempts: AttemptRecord[];
}

export interface StoryResult {
  status: "done" | "failed";
  plan: StoryPlan | null;
  /** 실패 까닭(운영자용) */
  failure: "budget" | "provider" | "check" | "too-few-scenes" | "no-book" | null;
  halted: boolean;
  /** 실패했을 때도 남기는 검증 기록 */
  validation: StoryValidation | null;
  attempts: AttemptRecord[];
}
