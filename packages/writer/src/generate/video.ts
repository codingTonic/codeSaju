// ② 숏폼 자막 생성: 호출 한 번(최대 2번 시도). 구조(장면 id·순서·줄 수·글자 수·꼭 넣을 낱말)는 여기서,
// 글쓰기 규칙은 주입받은 검사기(자막 모드)로 본다. 실패하면 가짜 글 없이 실패로 남긴다(T15).
// - 장면 고치기(2번째 시도): 첫 응답의 형식·장면 순서가 맞고 일부 장면만 걸렸으면 그 장면의 자막만 다시 받아 끼우고
//   영상 전체를 다시 검사한다(책의 문장 고치기와 같은 생각 — 통과한 장면을 다시 흔들지 않는다). T14 시도 수·예산은 그대로.
// - 자막 호출은 추론 깊이를 낮춘다(CAPTION_THINKING). 4단계 실측에서 추론 토큰이 0~8천으로 갈려 지연이 64초까지 갔다.
import { buildStoryboard, DECADE_TERM, type FullReading, type SceneId, type ScenePlan } from "@paseo/content";
import {
  type AttemptOutcome,
  attemptRecord,
  charCount,
  checkFragment,
  issueFeedback,
  maxAttempts,
  sendRequest,
  UNREADABLE_FEEDBACK,
  violationFeedback,
} from "./attempt.ts";
import { toProviderSchema } from "./json-schema.ts";
import { cardLines, videoCheckContext, videoMaterial } from "./material.ts";
import { CAPTION_SYSTEM, videoPrompt, videoRepairPrompt } from "./prompts.ts";
import type { ThinkingLevel } from "./provider.ts";
import { locate, locatedSentences } from "./repair.ts";
import { videoRepairSchema, videoResponseSchema } from "./schemas.ts";
import {
  type AttemptRecord,
  type CallRecord,
  type ConcernInput,
  resolveConcern,
  type TraceRepair,
  type TraceViolation,
  type VideoScene,
  type VideoScriptResult,
  type WriterDeps,
} from "./types.ts";

/** 자막 호출의 추론 깊이 기본값(WriterDeps.captionThinking으로 바꾸거나 null로 끈다). */
export const CAPTION_THINKING: ThinkingLevel = "low";

/** 고칠 점의 '어디를': "타고난 모습 장면", "첫 장면" */
function sceneWhere(scene: ScenePlan): string {
  return scene.name.endsWith("장면") ? scene.name : `${scene.name} 장면`;
}

/** 응답의 장면 하나(검사 전 원문). */
interface RawScene {
  id: SceneId;
  lines: string[];
}

interface Evaluated {
  scenes: VideoScene[] | null;
  problems: string[];
  notes: string[];
  violations: TraceViolation[];
  /** 형식·장면 순서가 맞았을 때의 원문 장면(장면 고치기의 바탕). 아니면 null */
  draft: RawScene[] | null;
  /** 장면별 고칠 점(걸린 장면만) */
  byScene: Map<SceneId, string[]>;
}

function sceneProblems(scene: ScenePlan, lines: string[]): string[] {
  const { caption } = scene;
  const where = sceneWhere(scene);
  const problems: string[] = [];
  if (lines.length < caption.lines[0] || lines.length > caption.lines[1]) {
    const want =
      caption.lines[0] === caption.lines[1]
        ? `${caption.lines[0]}줄`
        : `${caption.lines[0]}~${caption.lines[1]}줄`;
    problems.push(`[${where}] 자막은 ${want}로 써 주세요(지금 ${lines.length}줄).`);
  }
  for (const line of lines) {
    const n = charCount(line);
    if (n < caption.lineChars[0] || n > caption.lineChars[1]) {
      problems.push(
        `[${where}] 자막 한 줄은 공백 포함 ${caption.lineChars[0]}~${caption.lineChars[1]}자로 써 주세요(“${line}”은 ${n}자).`,
      );
    }
  }
  const total = lines.reduce((sum, line) => sum + charCount(line), 0);
  if (total > caption.maxChars) {
    problems.push(
      `[${where}] 장면 자막 합계는 공백 포함 ${caption.maxChars}자 이하로 써 주세요(지금 ${total}자).`,
    );
  }
  const joined = lines.join(" ");
  // 지금의 대운 장면은 '대운'을 꼭 넣는다(W21 decade-scene의 장면 쪽 — 다른 장면의 '대운'은 줄 검사가 막는다).
  const must = caption.decade === "required" ? [...caption.mustInclude, DECADE_TERM] : caption.mustInclude;
  const missing = must.filter((word) => !joined.includes(word));
  if (missing.length > 0) problems.push(`[${where}] 자막에 ‘${missing.join("’, ‘")}’ 낱말을 넣어 주세요.`);
  return problems;
}

function evaluate(
  json: unknown,
  scenes: ScenePlan[],
  deps: WriterDeps,
  context: ReturnType<typeof videoCheckContext>,
  schema: ReturnType<typeof videoResponseSchema>,
): Evaluated {
  const empty = { notes: [], violations: [], draft: null, byScene: new Map<SceneId, string[]>() };
  const parsed = schema.safeParse(json);
  if (!parsed.success) return { ...empty, scenes: null, problems: issueFeedback(parsed.error) };
  const got = parsed.data.scenes;
  const order = scenes.map((s) => s.id);
  if (got.map((s) => s.id).join(",") !== order.join(",")) {
    return {
      ...empty,
      scenes: null,
      problems: [`장면은 계획 순서 그대로 한 번씩 써 주세요: ${order.join(", ")}.`],
    };
  }
  const problems: string[] = [];
  const notes: string[] = [];
  const violations: TraceViolation[] = [];
  const byScene = new Map<SceneId, string[]>();
  const priorActions = [...context.priorActions];
  const out: VideoScene[] = [];
  scenes.forEach((scene, index) => {
    const lines: string[] = [];
    const found: string[] = [];
    for (const raw of got[index]?.lines ?? []) {
      if (raw.trim() === "") continue;
      const lineContext = { ...context, decade: scene.caption.decade, priorActions: [...priorActions] };
      const checked = checkFragment(deps.check, raw, lineContext);
      const located = locate(deps.check, raw, lineContext, checked.hard);
      found.push(...violationFeedback(sceneWhere(scene), raw, located));
      violations.push(
        ...located.map((l) => {
          const { rule, code, severity, message } = l.violation;
          return { part: scene.id, rule, code, severity, message, sentences: locatedSentences(raw, l) };
        }),
        ...checked.soft.map(({ rule, code, severity, message }) => ({
          part: scene.id,
          rule,
          code,
          severity,
          message,
          sentences: [],
        })),
      );
      notes.push(...checked.soft.map((v) => `${scene.id}: ${v.rule} ${v.code}`));
      priorActions.push(...checked.result.actions);
      lines.push(checked.text);
    }
    found.push(...sceneProblems(scene, lines));
    if (found.length > 0) byScene.set(scene.id, found);
    problems.push(...found);
    out.push({ id: scene.id, lines });
  });
  const draft = got.map((s) => ({ id: s.id, lines: [...s.lines] }));
  return { scenes: problems.length === 0 ? out : null, problems, notes, violations, draft, byScene };
}

/** 장면 고치기 응답 → 장면 id별 새 줄. id가 빠지거나 겹치면 null. */
function readSceneRepairs(
  ids: readonly SceneId[],
  scenes: readonly RawScene[],
): Map<SceneId, string[]> | null {
  const out = new Map<SceneId, string[]>();
  for (const scene of scenes) {
    if (out.has(scene.id)) return null;
    out.set(scene.id, scene.lines);
  }
  return ids.every((id) => out.has(id)) ? out : null;
}

/**
 * 숏폼 자막을 쓴다. 고민은 종류만 재료로 쓰고 글은 보내지 않는다(P11).
 * 배역 계산이 실패한 풀이는 요청 없이 unavailable.
 */
export async function writeVideoScript(
  reading: FullReading,
  concernInput: ConcernInput | null,
  deps: WriterDeps,
): Promise<VideoScriptResult> {
  // 고민 글은 검사만 하고 버린다(영상 재료에 넣지 않음).
  const { concern } = resolveConcern(concernInput);
  const call: CallRecord = { key: "video", status: "pending", attempts: [], failure: null, notes: [] };
  const board = buildStoryboard(reading, concern);
  if (!board) return { status: "unavailable", script: null, storyboard: null, call, halted: false };

  const schema = videoResponseSchema(board);
  const jsonSchema = toProviderSchema(schema);
  const context = videoCheckContext(reading, concern, board);
  const material = videoMaterial(board);
  const shown = cardLines(reading, concern);
  const thinking = deps.captionThinking === undefined ? CAPTION_THINKING : deps.captionThinking;
  const planOf = (id: SceneId): ScenePlan => {
    const found = board.scenes.find((s) => s.id === id);
    if (!found) throw new Error(`storyboard has no scene ${id}`);
    return found;
  };
  let feedback: string[] = [];
  let draft: RawScene[] | null = null;
  let byScene = new Map<SceneId, string[]>();
  let halted = false;

  const send = (prompt: string, requestSchema: Record<string, unknown>): Promise<AttemptOutcome> =>
    sendRequest(deps, {
      system: CAPTION_SYSTEM,
      prompt,
      schema: requestSchema,
      ...(thinking === null ? {} : { thinking }),
    });

  for (let attempt = 1; attempt <= maxAttempts(deps); attempt++) {
    // 지난 응답의 형식·순서가 맞고 일부 장면만 걸렸으면 그 장면만 다시 받는다.
    const failing = draft ? board.scenes.map((s) => s.id).filter((id) => byScene.has(id)) : [];
    const mode: AttemptRecord["mode"] =
      draft && failing.length > 0 && failing.length < board.scenes.length ? "repair" : "write";
    let outcome: AttemptOutcome;
    let json: unknown;
    let repairs: TraceRepair[] | null = null;
    let invalid: string[] | null = null;

    if (mode === "repair" && draft) {
      const base = draft;
      const repairSchema = videoRepairSchema(failing);
      const prompt = videoRepairPrompt({
        board,
        concern,
        scenes: failing.map((id) => ({
          scene: planOf(id),
          lines: base.find((s) => s.id === id)?.lines ?? [],
          problems: byScene.get(id) ?? [],
        })),
        kept: base
          .filter((s) => !failing.includes(s.id))
          .map((s) => ({ scene: planOf(s.id), lines: s.lines })),
        shown,
      });
      outcome = await send(prompt, toProviderSchema(repairSchema));
      if (outcome.kind === "ok") {
        const parsed = repairSchema.safeParse(outcome.json);
        const got = parsed.success ? readSceneRepairs(failing, parsed.data.scenes) : null;
        repairs = failing.map((id) => ({
          id,
          part: id,
          sentence: (base.find((s) => s.id === id)?.lines ?? []).join(" / "),
          fixes: byScene.get(id) ?? [],
          replacement: got?.get(id)?.join(" / ") ?? null,
        }));
        if (!parsed.success) invalid = issueFeedback(parsed.error);
        else if (!got)
          invalid = [`응답 형식: 'scenes' 칸에 장면 id(${failing.join(", ")})를 하나씩 모두 넣어 주세요.`];
        else json = { scenes: base.map((s) => ({ id: s.id, lines: got.get(s.id) ?? s.lines })) };
      }
    } else {
      const prompt = videoPrompt({ board, concern, material, shown, feedback });
      outcome = await send(prompt, jsonSchema);
      if (outcome.kind === "ok") json = outcome.json;
    }

    const requested = mode === "repair" ? failing : ["video"];
    if (outcome.kind === "budget") {
      call.failure = "budget";
      break;
    }
    if (outcome.kind === "error") {
      const record = attemptRecord(attempt, requested, outcome, [UNREADABLE_FEEDBACK], mode);
      call.attempts.push(record);
      deps.trace?.({ call: "video", record, draft: null, repairs: null, violations: [], lengths: [] });
      call.failure = "provider";
      if (outcome.error.halts) {
        halted = true;
        break;
      }
      feedback = [UNREADABLE_FEEDBACK];
      draft = null;
      continue;
    }
    if (invalid) {
      // 장면 고치기 응답이 깨졌으면 지난 초안·고칠 점을 그대로 둔다.
      const record = attemptRecord(attempt, requested, outcome, invalid, mode);
      call.attempts.push(record);
      deps.trace?.({ call: "video", record, draft: outcome.json, repairs, violations: [], lengths: [] });
      call.failure = "check";
      continue;
    }
    const result = evaluate(json, board.scenes, deps, context, schema);
    const record = attemptRecord(attempt, requested, outcome, result.problems, mode);
    call.attempts.push(record);
    deps.trace?.({
      call: "video",
      record,
      draft: mode === "write" ? outcome.json : null,
      repairs,
      violations: result.violations,
      lengths: [],
    });
    call.notes.push(...result.notes);
    if (result.scenes) {
      call.status = "done";
      call.failure = null;
      const title = result.scenes[0]?.lines[0] ?? "";
      const closing = result.scenes.at(-1)?.lines.join(" ") ?? "";
      return {
        status: "done",
        script: { title, scenes: result.scenes, closing },
        storyboard: board,
        call,
        halted,
      };
    }
    call.failure = "check";
    feedback = result.problems;
    draft = result.draft;
    byScene = result.byScene;
  }
  call.status = "failed";
  return { status: "failed", script: null, storyboard: board, call, halted };
}
