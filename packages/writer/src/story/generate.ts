// 영상 B 계획 만들기(P23): 책 → 원문 문장 → 장면 틀(코드) → 자막(AI, 최대 2번: 쓰기 + 걸린 장면만 고치기) → 검증 → 시간.
// 고쳐도 원문으로 뒷받침되지 않는 장면은 뺀다(근거 없는 표현을 남기지 않음). 남은 장면이 너무 적으면 실패 — 책·영상 A는 그대로다.
import { buildBookPlan, type Concern, type FullReading } from "@paseo/content";
import type { CheckContext } from "../check/types.ts";
import { attemptRecord, issueFeedback, sendRequest } from "../generate/attempt.ts";
import { toProviderSchema } from "../generate/json-schema.ts";
import { computedValues } from "../generate/material.ts";
import type { ThinkingLevel } from "../generate/provider.ts";
import type { AttemptRecord, BookPartResult, WriterDeps } from "../generate/types.ts";
import { bookFocus, planScenes } from "./plan.ts";
import { STORY_SYSTEM, storyPrompt, storyResponseSchema } from "./prompt.ts";
import { bookSource } from "./source.ts";
import { fitTiming, TARGET_SECONDS, TRANSITION_SECONDS, totalSeconds } from "./timing.ts";
import type {
  BookPartKey,
  PlannedScene,
  SceneCheck,
  StoryPlan,
  StoryResult,
  StoryScenePlan,
  StoryValidation,
} from "./types.ts";
import { type CaptionDraft, checkScene, duplicateOf, stem } from "./validate.ts";

/** 남아야 하는 장면 수(이보다 적으면 이야기가 되지 않는다) */
export const MIN_STORY_SCENES = 5;
/** 영상 B 한 판의 AI 요청 상한(쓰기 1 + 고치기 1) */
export const STORY_ATTEMPTS = 2;
/** 영상 B 추론 깊이: 1차 쓰기는 low로 토큰·지연을 줄이고, 검사에 걸린 2차 고치기만 medium으로 높인다. */
export const STORY_THINKING: Record<"write" | "repair", ThinkingLevel> = {
  write: "low",
  repair: "medium",
};

export interface StoryInput {
  reading: FullReading;
  concern: Concern;
  /** 풀이 id(책은 풀이마다 하나) */
  bookId: string;
  parts: { part: BookPartKey; result: BookPartResult }[];
}

type Drafts = Map<string, CaptionDraft>;

function captionContext(reading: FullReading, concern: Concern): CheckContext {
  return {
    mode: "caption",
    allowedNumbers: [],
    concernKind: concern?.kind ?? null,
    concernText: null,
    glossedTerms: [],
    computed: computedValues(reading),
    priorActions: [],
  };
}

function readDrafts(json: unknown, ids: readonly string[]): { drafts: Drafts; problems: string[] } {
  const parsed = storyResponseSchema(ids).safeParse(json);
  if (!parsed.success) return { drafts: new Map(), problems: issueFeedback(parsed.error) };
  const drafts: Drafts = new Map();
  for (const scene of parsed.data.scenes) {
    // 강조 낱말은 조사를 뗀 줄기로(색을 입힐 범위) — 뗀 줄기가 자막에 없으면 받은 그대로
    const raw = scene.emphasis.trim();
    const bare = stem(raw);
    const emphasis = bare.length >= 2 && scene.lines.some((l) => l.includes(bare)) ? bare : raw;
    drafts.set(scene.id, {
      id: scene.id,
      lines: scene.lines.map((l) => l.trim()),
      emphasis: emphasis === "" ? null : emphasis,
    });
  }
  const missing = ids.filter((id) => !drafts.has(id));
  return {
    drafts,
    problems:
      missing.length > 0 ? [`장면 ${missing.join(", ")}의 자막이 없어요. 장면마다 하나씩 내 주세요.`] : [],
  };
}

export async function writeBookStory(input: StoryInput, deps: WriterDeps): Promise<StoryResult> {
  const { reading, concern } = input;
  const attempts: AttemptRecord[] = [];
  const source = bookSource(input.parts);
  if (source.chapters.length === 0)
    return { status: "failed", plan: null, failure: "no-book", halted: false, validation: null, attempts };
  const book = buildBookPlan(reading, concern);
  const focus = bookFocus(source, concern);
  const { scenes: planned, conflicts } = planScenes(reading, book, source, focus);
  const validation: StoryValidation = {
    scenes: [],
    dropped: [],
    bookConflicts: conflicts,
    duplicates: [],
    totalSeconds: 0,
  };
  if (planned.length < MIN_STORY_SCENES)
    return { status: "failed", plan: null, failure: "too-few-scenes", halted: false, validation, attempts };

  const context = captionContext(reading, concern);
  const accepted = new Map<string, CaptionDraft>();
  const checks = new Map<string, SceneCheck>();
  let pending: PlannedScene[] = [...planned];
  let feedback: string[] = [];
  let halted = false;
  let failure: StoryResult["failure"] = null;

  for (let attempt = 1; attempt <= STORY_ATTEMPTS && pending.length > 0; attempt++) {
    const ids = pending.map((s) => s.id);
    const schema = storyResponseSchema(ids);
    const thinking = attempt === 1 ? STORY_THINKING.write : STORY_THINKING.repair;
    const outcome = await sendRequest(deps, {
      system: STORY_SYSTEM,
      prompt: storyPrompt(pending, feedback),
      schema: toProviderSchema(schema),
      thinking,
    });
    if (outcome.kind === "budget") {
      failure = "budget";
      break;
    }
    if (outcome.kind === "error") {
      attempts.push(attemptRecord(attempt, ids, outcome, [], attempt === 1 ? "write" : "repair"));
      failure = "provider";
      if (outcome.error.halts) {
        halted = true;
        break;
      }
      continue;
    }
    const { drafts, problems } = readDrafts(outcome.json, ids);
    const nextFeedback: string[] = [...problems];
    const stillPending: PlannedScene[] = [];
    for (const scene of pending) {
      const draft = drafts.get(scene.id);
      if (!draft) {
        stillPending.push(scene);
        continue;
      }
      const result = checkScene(draft, scene.sources, deps.check, context);
      checks.set(scene.id, result);
      if (result.ok) accepted.set(scene.id, draft);
      else {
        stillPending.push(scene);
        nextFeedback.push(
          ...result.problems
            .slice(0, 4)
            .map((p) => `[${scene.id}] ${p} 지난 자막: “${draft.lines.join(" / ")}”`),
        );
      }
    }
    attempts.push(attemptRecord(attempt, ids, outcome, nextFeedback, attempt === 1 ? "write" : "repair"));
    pending = stillPending;
    feedback = nextFeedback;
    failure = pending.length > 0 ? "check" : null;
  }

  // 고쳐도 통과하지 못한 장면은 뺀다(근거 없는 자막을 남기지 않는다)
  for (const scene of pending)
    validation.dropped.push({ id: scene.id, reason: "자막이 검증을 통과하지 못함" });
  // 같은 뜻이 겹치는 장면은 뒤의 것을 뺀다
  const kept: (PlannedScene & { draft: CaptionDraft })[] = [];
  for (const scene of planned) {
    const draft = accepted.get(scene.id);
    if (!draft) continue;
    const caption = draft.lines.join(" ");
    if (
      duplicateOf(
        caption,
        kept.map((k) => k.draft.lines.join(" ")),
      )
    ) {
      validation.duplicates.push(scene.id);
      validation.dropped.push({ id: scene.id, reason: "앞 장면과 같은 뜻" });
      continue;
    }
    kept.push({ ...scene, draft });
  }
  validation.scenes = planned.map((s) => checks.get(s.id)).filter((c): c is SceneCheck => c !== undefined);

  if (halted || kept.length < MIN_STORY_SCENES) {
    return {
      status: "failed",
      plan: null,
      failure: halted ? "provider" : kept.length < MIN_STORY_SCENES ? (failure ?? "too-few-scenes") : failure,
      halted,
      validation,
      attempts,
    };
  }

  const timing = fitTiming(
    kept.map((s) => ({
      id: s.id,
      role: s.role,
      visual: s.visual,
      lines: s.draft.lines,
      optional: s.optional,
    })),
  );
  for (const id of timing.dropped) validation.dropped.push({ id, reason: "60초를 넘겨 뺀 덜 중요한 장면" });
  const scenes: StoryScenePlan[] = kept
    .filter((s) => timing.seconds.has(s.id))
    .map((s) => ({
      id: s.id,
      role: s.role,
      sources: s.sources,
      visual: s.visual,
      action: s.action,
      emotion: s.emotion,
      mood: s.mood,
      plate: s.plate,
      optional: s.optional,
      topic: s.topic,
      lines: s.draft.lines,
      emphasis: s.draft.emphasis,
      seconds: timing.seconds.get(s.id) ?? 0,
    }));
  validation.totalSeconds = totalSeconds(scenes.map((s) => s.seconds));
  const plan: StoryPlan = {
    type: "book_story",
    bookId: input.bookId,
    bookHash: source.bookHash,
    parts: source.parts,
    targetSeconds: TARGET_SECONDS,
    focus,
    transitionSeconds: TRANSITION_SECONDS,
    scenes,
    validation,
    attempts,
  };
  return { status: "done", plan, failure: null, halted: false, validation, attempts };
}
