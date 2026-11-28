// ② 숏폼 자막 생성: 호출 한 번(최대 2번 시도). 구조(장면 id·순서·줄 수·글자 수·꼭 넣을 낱말)는 여기서,
// 글쓰기 규칙은 주입받은 검사기(자막 모드)로 본다. 실패하면 가짜 글 없이 실패로 남긴다(T15).
import { buildStoryboard, type FullReading, type ScenePlan } from "@paseo/content";
import {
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
import { CAPTION_SYSTEM, videoPrompt } from "./prompts.ts";
import { locate, locatedSentences } from "./repair.ts";
import { videoResponseSchema } from "./schemas.ts";
import {
  type CallRecord,
  type ConcernInput,
  resolveConcern,
  type TraceViolation,
  type VideoScene,
  type VideoScriptResult,
  type WriterDeps,
} from "./types.ts";

/** 고칠 점의 '어디를': "타고난 모습 장면", "첫 장면" */
function sceneWhere(scene: ScenePlan): string {
  return scene.name.endsWith("장면") ? scene.name : `${scene.name} 장면`;
}

interface Evaluated {
  scenes: VideoScene[] | null;
  problems: string[];
  notes: string[];
  violations: TraceViolation[];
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
  const missing = caption.mustInclude.filter((word) => !joined.includes(word));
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
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    return { scenes: null, problems: issueFeedback(parsed.error), notes: [], violations: [] };
  }
  const got = parsed.data.scenes;
  const order = scenes.map((s) => s.id);
  if (got.map((s) => s.id).join(",") !== order.join(",")) {
    return {
      scenes: null,
      problems: [`장면은 계획 순서 그대로 한 번씩 써 주세요: ${order.join(", ")}.`],
      notes: [],
      violations: [],
    };
  }
  const problems: string[] = [];
  const notes: string[] = [];
  const violations: TraceViolation[] = [];
  const priorActions = [...context.priorActions];
  const out: VideoScene[] = [];
  scenes.forEach((scene, index) => {
    const lines: string[] = [];
    for (const raw of got[index]?.lines ?? []) {
      if (raw.trim() === "") continue;
      const lineContext = { ...context, priorActions: [...priorActions] };
      const checked = checkFragment(deps.check, raw, lineContext);
      const located = locate(deps.check, raw, lineContext, checked.hard);
      problems.push(...violationFeedback(sceneWhere(scene), raw, located));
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
    problems.push(...sceneProblems(scene, lines));
    out.push({ id: scene.id, lines });
  });
  return { scenes: problems.length === 0 ? out : null, problems, notes, violations };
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
  let feedback: string[] = [];
  let halted = false;

  for (let attempt = 1; attempt <= maxAttempts(deps); attempt++) {
    const prompt = videoPrompt({ board, concern, material, shown, feedback });
    const outcome = await sendRequest(deps, { system: CAPTION_SYSTEM, prompt, schema: jsonSchema });
    if (outcome.kind === "budget") {
      call.failure = "budget";
      break;
    }
    if (outcome.kind === "error") {
      const record = attemptRecord(attempt, ["video"], outcome, [UNREADABLE_FEEDBACK]);
      call.attempts.push(record);
      deps.trace?.({ call: "video", record, draft: null, repairs: null, violations: [], lengths: [] });
      if (outcome.error.halts) {
        halted = true;
        call.failure = "provider";
        break;
      }
      call.failure = "provider";
      feedback = [UNREADABLE_FEEDBACK];
      continue;
    }
    const result = evaluate(outcome.json, board.scenes, deps, context, schema);
    const record = attemptRecord(attempt, ["video"], outcome, result.problems);
    call.attempts.push(record);
    deps.trace?.({
      call: "video",
      record,
      draft: outcome.json,
      repairs: null,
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
  }
  call.status = "failed";
  return { status: "failed", script: null, storyboard: board, call, halted };
}
