// ③ 책형 리포트 생성: 기본편(호출 1~2번) → "더 깊이 읽기" 심화편(호출 2번). design.md 5.1·5.2, 03 2장.
// - 호출은 순서대로. 호출마다 최대 2번 시도(T14), 요청 전에 예산 차감(P06).
// - 일부 장만 문제면 그 장만 다시 쓰고(P05), 통과한 장은 그대로 둔다(P08 최선 초안: 통과한 판을 버리지 않음).
// - 다시 쓸 장의 문제가 모두 문장 안의 낱말 문제(단정어·숫자 등)면 장 전체 대신 걸린 문장만 다시 받아 끼운다(repair.ts).
// - 호출이 실패하면 뒤 호출은 보내지 않고 "이어서 쓰기"가 되는 상태로 남긴다(T15·P11). 가짜 글로 채우지 않는다.
// - 뒤 호출은 앞에서 괄호 풀이를 붙인 용어(W03)와 행동 줄(W11), 앞 장의 요지('이미 다룬 해석')를 받는다.
//   같은 10년(대운)을 여러 장이 받으면 계획(ChapterPlan.focus)이 장마다 다른 초점을 준다. 앞 장 문장과 거의 같은 문장은 soft 메모(W11 확장).
// - 장 분량이 권장 최대의 1.3배를 넘으면 장 다시 쓰기, 1.15배를 넘으면 메모(W20).
// - 행동 칸 문장은 뜻 종류(action-kinds.ts)로 나눠 센다(P22, 내부용). 앞 장과 같은 종류인데 이 장 재료에 근거가 없으면
//   예산 여유가 있는 첫 시도에서는 그 문장만 이 장 재료 안의 행동으로 고치고(W11 action-kind-ungrounded hard → 문장 고치기),
//   그 밖에는 기록만 한다(soft). 근거 있는 같은 종류가 세 번째부터는 기록만(action-kind-frequent).
import {
  type BookPlan,
  buildBookPlan,
  type CallPlan,
  type ChapterId,
  type ChapterPlan,
  type Concern,
  type FullReading,
  type Part,
  windowFacts,
} from "@paseo/content";
import { violation } from "../check/messages.ts";
import type { Violation } from "../check/types.ts";
import {
  type ActionGroup,
  type ActionTag,
  actionGroup,
  actionKind,
  classifyAction,
  isGrounded,
  kindSummary,
  priorCount,
} from "./action-kinds.ts";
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
import { bookCheckContext, bookMaterial, cardLines, chapterGrounds } from "./material.ts";
import {
  BODY_SYSTEM,
  bookPrompt,
  type KeptChapter,
  LENGTH_SOFT_RATIO,
  lengthCeiling,
  paragraphTarget,
  repairPrompt,
} from "./prompts.ts";
import {
  fitReplacement,
  isSentenceLocal,
  type Located,
  locate,
  locatedSentences,
  type RepairItem,
  readRepairs,
  repairSchema,
  type Span,
  sentenceSpans,
  splice,
} from "./repair.ts";
import { bookCallSchema } from "./schemas.ts";
import {
  type BookPartResult,
  type CallRecord,
  type CarryState,
  type ChapterFields,
  type ChapterResult,
  type ConcernInput,
  resolveConcern,
  type TraceLength,
  type TraceRepair,
  type TraceViolation,
  type VideoScriptResult,
  type WriterDeps,
  type WrittenChapter,
} from "./types.ts";

export interface BookOptions {
  /** 별명(1~20자). 책 본문에서 부를 이름 — 영상에는 넣지 않는다 */
  nickname?: string | null;
  /** 앞서 실패·정지한 결과. 끝난 장은 다시 쓰지 않고 남은 장만 쓴다(P11) */
  resume?: BookPartResult;
  /**
   * 호출 하나가 끝날 때마다(성공·실패 모두) 그때까지의 결과로 불린다 — 다 쓴 장부터 저장·표시하려고(worker).
   * 아직 보내지 않은 호출의 장은 pending이다. 생성 순서·내용에는 영향이 없다(기다리기만 한다).
   */
  onCallComplete?: (partial: BookPartResult) => void | Promise<void>;
}

export interface DeepOptions extends BookOptions {
  /** 영상 맺음 줄 ↔ 9장 의식의 반복을 막으려고 넘긴다(design.md 6장) */
  video?: VideoScriptResult | null;
}

/** 행동 칸(W11 — 뒤 호출의 '이미 쓴 줄'). */
const ACTION_KEYS = new Set(["doOne", "doNot", "stopCondition", "keep"]);
/** 검사하지 않는 칸(enum·숫자) */
const PLAIN_KEYS = new Set(["term", "year"]);
const COMMON_KEYS = new Set(["title", "paragraphs", "evidenceIds"]);
const GIST_MAX = 80;

interface RawChapter {
  title: string;
  paragraphs: string[];
  evidenceIds: string[];
  [field: string]: unknown;
}

/** 다 쓴 장의 행동 칸 → 종류 꼬리표(P22). 칸 순서 그대로. */
export function chapterTags(chapter: Pick<WrittenChapter, "id" | "fields">): ActionTag[] {
  const tags: ActionTag[] = [];
  const walk = (key: string, value: unknown): void => {
    if (typeof value === "string") {
      const group = actionGroup(key);
      if (group) tags.push({ chapter: chapter.id, group, kind: classifyAction(value), text: value });
      return;
    }
    if (Array.isArray(value)) for (const item of value) walk(key, item);
    else if (typeof value === "object" && value !== null)
      for (const [k, v] of Object.entries(value)) walk(k, v);
  };
  for (const [key, value] of Object.entries(chapter.fields)) walk(key, value);
  return tags;
}

/** 행동 종류 검사의 맥락(P22): 앞 장들의 꼬리표와, 근거 없는 반복을 이번 시도에서 고칠지(hard). */
interface KindContext {
  prior: readonly ActionTag[];
  strict: boolean;
}

/** 이 장 재료의 생활 영역을 고칠 점에 몇 개까지 적을지 */
const AREAS_IN_FIX = 4;

function unique<T>(items: Iterable<T>): T[] {
  return [...new Set(items)];
}

function advance(carry: CarryState, chapters: readonly WrittenChapter[]): CarryState {
  return {
    glossedTerms: unique([...carry.glossedTerms, ...chapters.flatMap((c) => c.newGlossedTerms)]),
    actions: [...carry.actions, ...chapters.flatMap((c) => c.actions)],
  };
}

/** 문단의 첫 문장(80자까지). */
function firstSentence(paragraph: string): string {
  const sentence = paragraph.split(/(?<=[.!?])\s+/u)[0] ?? paragraph;
  const chars = [...sentence];
  return chars.length > GIST_MAX ? `${chars.slice(0, GIST_MAX).join("")}…` : sentence;
}

/** 첫 문단의 첫 문장(80자까지) — 요지 한 줄. */
function gistOf(paragraphs: readonly string[]): string {
  return firstSentence(paragraphs[0] ?? "");
}

/** 요지에서 괄호 한자 풀이를 뺀다(뒤 호출이 다시 풀이를 달지 않게). */
const GLOSS_IN_GIST = /\s*\([^()]*\p{Script=Han}[^()]*\)/gu;

/** '이미 다룬 해석'에 장마다 넣는 문단 첫 문장 수와 전체 상한. */
const COVERED_PER_CHAPTER = 3;
const COVERED_MAX = 24;
/** 고민 글을 받아 쓴 장 — 고민 글을 보내지 않는 호출에는 요지 한 줄만 넘긴다(P02). */
const CONCERN_CHAPTERS: ReadonlySet<ChapterId> = new Set(["question", "theme"]);

/**
 * 앞 장들의 요지(문단 첫 문장 세 개까지). 같은 10년(대운)을 여러 장이 받을 때 앞 장의 해석을 되풀이하지 않게
 * 뒤 호출의 프롬프트에 '이미 다룬 해석'으로 준다. 고민 글을 보내지 않는 호출에는 고민 장의 요지 한 줄만.
 */
export function coveredLines(chapters: readonly WrittenChapter[], sendsConcernText: boolean): string[] {
  const lines = chapters.flatMap((chapter) => {
    const topics =
      CONCERN_CHAPTERS.has(chapter.id) && !sendsConcernText
        ? [chapter.gist]
        : chapter.paragraphs.slice(0, COVERED_PER_CHAPTER).map(firstSentence);
    return unique(topics.map((t) => t.replace(GLOSS_IN_GIST, "").trim()).filter((t) => t !== "")).map(
      (topic) => `${chapter.title}: ${topic}`,
    );
  });
  return lines.slice(-COVERED_MAX);
}

// ── 장 하나 평가 ───────────────────────────────────────────────

type Path = (string | number)[];

/** 장 안의 글 칸 하나(제목·문단·칸 값)와 그 칸의 hard 문제 — 문장 고치기 대상. text는 응답 원문 그대로. */
interface LeafIssue {
  path: Path;
  text: string;
  located: Located[];
}

interface ChapterEvaluation {
  chapter: WrittenChapter | null;
  problems: string[];
  notes: string[];
  violations: TraceViolation[];
  length: number;
  /** 남은 문제가 모두 문장 안에서 끝나는 낱말 문제면 걸린 칸들(문장 고치기), 아니면 null(장 다시 쓰기) */
  repair: LeafIssue[] | null;
}

function coverageProblem(
  where: string,
  what: string,
  got: readonly (string | number)[],
  want: readonly (string | number)[],
) {
  const ok =
    got.length === want.length && new Set(got).size === got.length && want.every((w) => got.includes(w));
  return ok ? [] : [`[${where}] ${what}를 하나씩 모두 채워 주세요: ${want.join(", ")}.`];
}

function traceViolation(part: string, violation: Violation, sentences: string[]): TraceViolation {
  const { rule, code, severity, message } = violation;
  return { part, rule, code, severity, message, sentences };
}

function evaluateChapter(
  plan: ChapterPlan,
  raw: RawChapter,
  bookPlan: BookPlan,
  reading: FullReading,
  deps: WriterDeps,
  context: ReturnType<typeof bookCheckContext>,
  kinds: KindContext = { prior: [], strict: false },
): ChapterEvaluation {
  const where = `${plan.title} 장`;
  const problems: string[] = [];
  const notes: string[] = [];
  const violations: TraceViolation[] = [];
  const leaves: LeafIssue[] = [];
  const glossed: string[] = [];
  const actions: string[] = [];
  let structural = false;
  const structure = (found: string[]) => {
    if (found.length > 0) structural = true;
    problems.push(...found);
  };

  const run = (text: string, path: Path, isAction = false): string => {
    const leafContext = {
      ...context,
      glossedTerms: [...context.glossedTerms, ...glossed],
      priorActions: [...context.priorActions, ...actions],
    };
    const checked = checkFragment(deps.check, text, leafContext);
    const located = locate(deps.check, text, leafContext, checked.hard);
    problems.push(...violationFeedback(where, text, located));
    if (located.length > 0) leaves.push({ path, text, located });
    violations.push(
      ...located.map((l) => traceViolation(plan.id, l.violation, locatedSentences(text, l))),
      ...checked.soft.map((v) => traceViolation(plan.id, v, [])),
    );
    notes.push(...checked.soft.map((v) => `${plan.id}: ${v.rule} ${v.code}`));
    glossed.push(...checked.result.newGlossedTerms.filter((t) => !glossed.includes(t)));
    actions.push(...checked.result.actions);
    if (isAction && checked.text !== "") actions.push(checked.text);
    return checked.text;
  };

  // P22 행동 종류: 앞 장과 같은 종류인데 이 장 재료에 근거가 없는가.
  const grounds = chapterGrounds(reading, bookPlan, plan.id);
  const tags: ActionTag[] = [];
  const kindCheck = (text: string, path: Path, group: ActionGroup) => {
    const kind = classifyAction(text);
    tags.push({ chapter: plan.id, group, kind, text });
    if (kind === null) return;
    const before = priorCount([...kinds.prior, ...tags.slice(0, -1)], group, kind);
    if (before === 0) return;
    const { label } = actionKind(kind);
    if (isGrounded(kind, grounds.tokens)) {
      if (before >= 2) {
        const v = violation(
          "W11",
          "soft",
          "action-kind-frequent",
          `‘${label}’ 종류의 행동이 앞에서 ${before}번 나왔어요(이 장 재료에 근거는 있음).`,
        );
        notes.push(`${plan.id}: W11 action-kind-frequent`);
        violations.push(traceViolation(plan.id, v, [text]));
      }
      return;
    }
    const scope = grounds.areas.slice(0, AREAS_IN_FIX).join(" · ") || "이 장의 자료";
    const hard = kinds.strict && group === "do";
    const v = violation(
      "W11",
      hard ? "hard" : "soft",
      "action-kind-ungrounded",
      `‘${label}’ 종류의 행동은 앞 장에서 이미 ${before}번 나왔고, 이 장의 자료에는 그 근거가 없어요. 이 장 자료가 말하는 쪽(${scope})에서 나온 다른 행동 하나로 바꿔 써 주세요. 자료에 없는 새 조언은 만들지 않아요.`,
    );
    if (!hard) {
      notes.push(`${plan.id}: W11 action-kind-ungrounded`);
      violations.push(traceViolation(plan.id, v, [text]));
      return;
    }
    const located: Located = { violation: v, spans: sentenceSpans(text) };
    problems.push(...violationFeedback(where, text, [located]));
    violations.push(traceViolation(plan.id, v, locatedSentences(text, located)));
    const same = leaves.find(
      (leaf) => JSON.stringify(leaf.path) === JSON.stringify(path) && leaf.text === text,
    );
    if (same) same.located.push(located);
    else leaves.push({ path, text, located: [located] });
  };

  // 칸 값: 글은 검사(행동 칸은 행동 줄로 모음), enum·숫자는 그대로.
  const walk = (key: string, value: unknown, path: Path): unknown => {
    if (typeof value === "string") {
      if (PLAIN_KEYS.has(key)) return value;
      const checked = run(value, path, ACTION_KEYS.has(key));
      const group = actionGroup(key);
      if (group && checked !== "") kindCheck(checked, path, group);
      return checked;
    }
    if (Array.isArray(value)) return value.map((item, i) => walk(key, item, [...path, i]));
    if (typeof value === "object" && value !== null) {
      return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, walk(k, v, [...path, k])]));
    }
    return value;
  };

  const title = run(raw.title, ["title"]);
  const paragraphs = raw.paragraphs.flatMap((p, i) => (p.trim() === "" ? [] : [run(p, ["paragraphs", i])]));
  const fields = Object.fromEntries(
    Object.entries(raw)
      .filter(([key]) => !COMMON_KEYS.has(key))
      .map(([key, value]) => [key, walk(key, value, [key])]),
  ) as ChapterFields;

  if (paragraphs.length < 2) structure([`[${where}] 문단을 두 개 이상으로 나눠 써 주세요.`]);
  const length = paragraphs.reduce((sum, p) => sum + charCount(p), 0);
  const ceiling = lengthCeiling(plan.length);
  if (length > ceiling) {
    structure([
      `[${where}] 문단 합계가 공백 포함 ${length}자로 권장 최대 ${plan.length[1]}자를 크게 넘어요(${ceiling}자를 넘으면 다시 써요). 같은 해석·같은 말을 덜어 내고 공백 포함 ${plan.length[1]}자 안쪽으로 줄여 주세요.`,
    ]);
  } else if (length > Math.round(plan.length[1] * LENGTH_SOFT_RATIO)) {
    notes.push(`${plan.id}: W20 권장 최대의 ${LENGTH_SOFT_RATIO}배 초과(${length} > ${plan.length[1]})`);
  }
  if (length < plan.floor) {
    const target = Math.min(Math.round(plan.length[0] * 1.1), plan.length[1]);
    const want = Math.max(paragraphTarget(plan.length), paragraphs.length + 1);
    structure([
      `[${where}] 문단 합계가 공백 포함 ${length}자로 하한 ${plan.floor}자보다 짧아요. 해요체를 지키면서 같은 말을 되풀이하지 말고 공백 포함 ${target}자 안팎으로 늘려 주세요. 지금 문단 ${paragraphs.length}개 — 새 근거나 생활 장면을 담은 문단을 보태 ${want}개 이상으로 써 주세요.`,
    ]);
  } else if (length < plan.length[0]) {
    notes.push(`${plan.id}: 권장 분량 미달(${length} < ${plan.length[0]})`);
  }
  if (fields.windows) {
    const names = windowFacts(reading).map((w) => w.name);
    structure(
      coverageProblem(
        where,
        "windows의 절기",
        fields.windows.map((w) => w.term),
        names,
      ),
    );
  }
  if (fields.years) {
    const year = reading.luck.annualYear;
    structure(
      coverageProblem(
        where,
        "years의 연도",
        fields.years.map((y) => y.year),
        [year, year + 1],
      ),
    );
  }
  if (fields.keyYears) {
    const want = bookPlan.newDecade.keyYears;
    structure(
      coverageProblem(
        where,
        "keyYears의 연도",
        fields.keyYears.map((y) => y.year),
        want,
      ),
    );
  }
  if (problems.length > 0) {
    const located = leaves.flatMap((leaf) => leaf.located);
    const local = located.every((l) => isSentenceLocal(l.violation) && l.spans.length > 0);
    const repair = !structural && located.length > 0 && local ? leaves : null;
    return { chapter: null, problems, notes, violations, length, repair };
  }
  return {
    chapter: {
      id: plan.id,
      title,
      paragraphs,
      evidenceIds: unique(raw.evidenceIds),
      fields,
      length,
      gist: gistOf(paragraphs),
      actions,
      newGlossedTerms: glossed,
    },
    problems,
    notes,
    violations,
    length,
    repair: null,
  };
}

// ── 문장 고치기 요청 ─────────────────────────────────────────────

/** 문장 고치기 한 번에 보낼 문장 상한. 넘으면 장 다시 쓰기가 낫다. */
const REPAIR_MAX_SENTENCES = 12;

/** 지난 시도의 실패한 장 초안(응답 원문)과 걸린 칸 — 다음 시도가 문장만 고칠 수 있을 때. */
interface RepairDraft {
  raw: RawChapter;
  leaves: LeafIssue[];
}

interface PlacedItem extends RepairItem {
  chapter: ChapterId;
  path: Path;
  span: Span;
}

function repairItems(
  pending: readonly ChapterId[],
  drafts: ReadonlyMap<ChapterId, RepairDraft>,
  chapterPlan: (id: ChapterId) => ChapterPlan,
): PlacedItem[] {
  const items: PlacedItem[] = [];
  for (const chapter of pending) {
    const where = `${chapterPlan(chapter).title} 장`;
    for (const leaf of drafts.get(chapter)?.leaves ?? []) {
      const spans = sentenceSpans(leaf.text);
      const fixes = new Map<number, string[]>();
      for (const located of leaf.located) {
        for (const span of located.spans) {
          const list = fixes.get(span.start) ?? [];
          if (!list.includes(located.violation.message)) list.push(located.violation.message);
          fixes.set(span.start, list);
        }
      }
      spans.forEach((span, index) => {
        const found = fixes.get(span.start);
        if (!found) return;
        const at = (s: Span | undefined) => (s ? leaf.text.slice(s.start, s.end) : null);
        items.push({
          id: `s${items.length + 1}`,
          where,
          sentence: leaf.text.slice(span.start, span.end),
          fixes: found,
          before: at(spans[index - 1]),
          after: at(spans[index + 1]),
          chapter,
          path: leaf.path,
          span,
        });
      });
    }
  }
  return items;
}

function valueAt(root: unknown, path: Path): unknown {
  let node = root;
  for (const key of path) node = (node as Record<string | number, unknown>)[key];
  return node;
}

function setAt(root: unknown, path: Path, value: unknown): void {
  const parent = valueAt(root, path.slice(0, -1)) as Record<string | number, unknown>;
  const key = path.at(-1);
  if (key === undefined) throw new Error("setAt: empty path");
  parent[key] = value;
}

/** 새 문장을 원래 자리에 끼운 장 초안들. 나머지 글은 바이트 그대로. */
function splicedDrafts(
  pending: readonly ChapterId[],
  drafts: ReadonlyMap<ChapterId, RepairDraft>,
  items: readonly PlacedItem[],
  replacements: ReadonlyMap<string, string>,
): Record<string, RawChapter> {
  const data: Record<string, RawChapter> = {};
  for (const chapter of pending) {
    const draft = drafts.get(chapter);
    if (!draft) continue;
    const raw = structuredClone(draft.raw);
    const byPath = new Map<string, PlacedItem[]>();
    for (const item of items.filter((i) => i.chapter === chapter)) {
      const key = JSON.stringify(item.path);
      byPath.set(key, [...(byPath.get(key) ?? []), item]);
    }
    for (const group of byPath.values()) {
      const path = group[0]?.path ?? [];
      const edits = group.map((item) => ({
        span: item.span,
        text: fitReplacement(item.sentence, replacements.get(item.id) ?? item.sentence),
      }));
      setAt(raw, path, splice(String(valueAt(raw, path)), edits));
    }
    data[chapter] = raw;
  }
  return data;
}

// ── 호출 하나 ─────────────────────────────────────────────────

interface CallRun {
  reading: FullReading;
  plan: BookPlan;
  call: CallPlan;
  concern: Concern;
  concernText: string | null;
  nickname: string | null;
  carry: CarryState;
  /** 검사기 W11 비교 대상(카드·영상 맺음 문장) */
  shown: readonly string[];
  /** 프롬프트에 '이미 보여 준 문장'으로 적을 것(첫 호출의 카드, 심화편의 영상 맺음) */
  promptShown: readonly string[];
  /** 앞 호출(기본편 포함)에서 끝난 장 — 이미 다룬 해석·장 사이 비슷한 문장(W11 확장)의 비교 대상 */
  earlier: readonly WrittenChapter[];
  /** 이 호출에서 이미 끝난 장(이어서 쓰기) */
  kept: ReadonlyMap<ChapterId, WrittenChapter>;
  deps: WriterDeps;
  /** 근거 없는 행동 종류 반복을 첫 시도에서 고칠지(P22 — 뒤 호출 몫을 빼고도 예산이 남을 때만) */
  kindRepair?: boolean;
}

interface CallOutcome {
  record: CallRecord;
  written: Map<ChapterId, WrittenChapter>;
  halted: boolean;
}

/** 요청 하나의 결과: 보내지 못함 · 공급자 오류 · 형식 오류 · 장 초안. */
type Requested =
  | { kind: "budget" }
  | { kind: "error"; outcome: AttemptOutcome & { kind: "error" } }
  | {
      kind: "invalid";
      outcome: AttemptOutcome;
      problems: string[];
      draft: unknown;
      repairs: TraceRepair[] | null;
    }
  | {
      kind: "ok";
      outcome: AttemptOutcome;
      data: Record<string, RawChapter>;
      draft: unknown;
      repairs: TraceRepair[] | null;
    };

async function runCall(run: CallRun): Promise<CallOutcome> {
  const { reading, plan, call, deps } = run;
  const key = `book-${call.call}`;
  const record: CallRecord = { key, status: "pending", attempts: [], failure: null, notes: [] };
  const written = new Map(run.kept);
  let pending = call.chapters.filter((id) => !written.has(id));
  let feedback: string[] = [];
  let drafts = new Map<ChapterId, RepairDraft>();
  let halted = false;
  const chapterPlan = (id: ChapterId): ChapterPlan => {
    const found = plan.chapters.find((c) => c.id === id);
    if (!found) throw new Error(`book plan has no chapter ${id}`);
    return found;
  };

  const writeChapters = async (before: CarryState, keptChapters: WrittenChapter[]): Promise<Requested> => {
    const schema = bookCallSchema(pending, plan, reading);
    const prompt = bookPrompt({
      plan,
      call,
      chapters: pending.map(chapterPlan),
      material: bookMaterial({ reading, plan, call, chapters: pending, concernText: run.concernText }),
      concern: run.concern,
      nickname: run.nickname,
      glossedTerms: before.glossedTerms,
      priorActions: before.actions,
      shown: run.promptShown,
      covered: coveredLines(run.earlier, call.sendsConcernText),
      kept: keptChapters.map((c): KeptChapter => ({ title: c.title, gist: c.gist, actions: c.actions })),
      priorKinds: kindSummary([...run.earlier, ...keptChapters].flatMap(chapterTags)),
      groundAreas: Object.fromEntries(pending.map((id) => [id, chapterGrounds(reading, plan, id).areas])),
      feedback,
    });
    const outcome = await sendRequest(deps, {
      system: BODY_SYSTEM,
      prompt,
      schema: toProviderSchema(schema),
    });
    if (outcome.kind === "budget") return { kind: "budget" };
    if (outcome.kind === "error") return { kind: "error", outcome };
    const parsed = schema.safeParse(outcome.json);
    if (!parsed.success) {
      const problems = issueFeedback(parsed.error);
      return { kind: "invalid", outcome, problems, draft: outcome.json, repairs: null };
    }
    const data = parsed.data as Record<string, RawChapter>;
    return { kind: "ok", outcome, data, draft: outcome.json, repairs: null };
  };

  const repairSentences = async (before: CarryState, items: PlacedItem[]): Promise<Requested> => {
    const ids = items.map((i) => i.id);
    const schema = repairSchema(ids);
    const prompt = repairPrompt({
      items,
      concern: run.concern,
      nickname: run.nickname,
      allowedNumbers: call.allowedNumbers,
      glossedTerms: before.glossedTerms,
    });
    const outcome = await sendRequest(deps, {
      system: BODY_SYSTEM,
      prompt,
      schema: toProviderSchema(schema),
    });
    if (outcome.kind === "budget") return { kind: "budget" };
    if (outcome.kind === "error") return { kind: "error", outcome };
    const traced = (got: ReadonlyMap<string, string> | null): TraceRepair[] =>
      items.map((i) => {
        const replacement = got?.get(i.id);
        return {
          id: i.id,
          part: i.chapter,
          sentence: i.sentence,
          fixes: i.fixes,
          replacement: replacement === undefined ? null : fitReplacement(i.sentence, replacement),
        };
      });
    const parsed = schema.safeParse(outcome.json);
    if (!parsed.success) {
      const problems = issueFeedback(parsed.error);
      return { kind: "invalid", outcome, problems, draft: outcome.json, repairs: traced(null) };
    }
    const got = readRepairs(ids, parsed.data.repairs);
    if (!got) {
      const problems = [`응답 형식: 'repairs' 칸에 문장 id(${ids.join(", ")})를 하나씩 모두 넣어 주세요.`];
      return { kind: "invalid", outcome, problems, draft: outcome.json, repairs: traced(null) };
    }
    const data = splicedDrafts(pending, drafts, items, got);
    return { kind: "ok", outcome, data, draft: null, repairs: traced(got) };
  };

  for (let attempt = 1; attempt <= maxAttempts(deps) && pending.length > 0; attempt++) {
    // 같은 호출에서 이미 통과한 장의 풀이·행동은 이번 글의 '앞선 것'으로 본다.
    const keptChapters = call.chapters.flatMap((id) => written.get(id) ?? []);
    const before = advance(run.carry, keptChapters);
    // 지난 시도에서 실패한 장이 모두 문장 안의 낱말 문제뿐이면 그 문장만 다시 받는다.
    const items = pending.every((id) => drafts.has(id)) ? repairItems(pending, drafts, chapterPlan) : [];
    const mode = items.length > 0 && items.length <= REPAIR_MAX_SENTENCES ? "repair" : "write";
    const requested = mode === "repair" ? [...pending] : null;
    const result =
      mode === "repair" ? await repairSentences(before, items) : await writeChapters(before, keptChapters);

    if (result.kind === "budget") {
      record.failure = "budget";
      break;
    }
    if (result.kind === "error") {
      const attemptLog = attemptRecord(attempt, [...pending], result.outcome, [UNREADABLE_FEEDBACK], mode);
      record.attempts.push(attemptLog);
      deps.trace?.({
        call: key,
        record: attemptLog,
        draft: null,
        repairs: null,
        violations: [],
        lengths: [],
      });
      record.failure = "provider";
      if (result.outcome.error.halts) {
        halted = true;
        break;
      }
      feedback = [UNREADABLE_FEEDBACK];
      continue;
    }
    if (result.kind === "invalid") {
      const attemptLog = attemptRecord(attempt, [...pending], result.outcome, result.problems, mode);
      record.attempts.push(attemptLog);
      deps.trace?.({
        call: key,
        record: attemptLog,
        draft: result.draft,
        repairs: result.repairs,
        violations: [],
        lengths: [],
      });
      record.failure = "check";
      // 문장 고치기 응답이 깨졌으면 지난 초안은 그대로 두고, 고칠 점은 지난 초안 것을 유지한다.
      if (mode === "write") feedback = result.problems;
      continue;
    }

    const { data } = result;
    const problems: string[] = [];
    const violations: TraceViolation[] = [];
    const lengths: TraceLength[] = [];
    const nextDrafts = new Map<ChapterId, RepairDraft>();
    let state = before;
    for (const id of call.chapters) {
      const raw = data[id];
      if (!pending.includes(id) || !raw) continue;
      // 장 사이 비슷한 문장(W11 확장 soft): 앞 호출의 장 + 이 호출에서 앞서 통과한 장
      const others = [
        ...run.earlier,
        ...call.chapters.flatMap((c) => (c !== id ? (written.get(c) ?? []) : [])),
      ];
      const context = bookCheckContext({
        reading,
        concern: run.concern,
        call,
        concernText: run.concernText,
        carry: state,
        shown: run.shown,
        priorSentences: others.flatMap((c) => c.paragraphs),
      });
      const chapter = chapterPlan(id);
      const evaluation = evaluateChapter(chapter, raw, plan, reading, deps, context, {
        prior: others.flatMap(chapterTags),
        strict: run.kindRepair === true && attempt === 1,
      });
      record.notes.push(...evaluation.notes);
      problems.push(...evaluation.problems);
      violations.push(...evaluation.violations);
      lengths.push({
        id,
        length: evaluation.length,
        floor: chapter.floor,
        passed: evaluation.chapter !== null,
      });
      if (evaluation.chapter) {
        written.set(id, evaluation.chapter);
        state = advance(state, [evaluation.chapter]);
      } else if (evaluation.repair) {
        nextDrafts.set(id, { raw, leaves: evaluation.repair });
      }
    }
    drafts = nextDrafts;
    pending = pending.filter((id) => !written.has(id));
    const attemptLog = attemptRecord(
      attempt,
      requested ?? call.chapters.filter((id) => data[id]),
      result.outcome,
      problems,
      mode,
    );
    record.attempts.push(attemptLog);
    deps.trace?.({
      call: key,
      record: attemptLog,
      draft: result.draft,
      repairs: result.repairs,
      violations,
      lengths,
    });
    record.failure = pending.length === 0 ? null : "check";
    feedback = problems;
  }
  record.status = pending.length === 0 ? "done" : "failed";
  if (record.status === "done") record.failure = null;
  return { record, written, halted };
}

// ── 편 하나 ───────────────────────────────────────────────────

interface PartRun {
  part: Part;
  reading: FullReading;
  concernInput: ConcernInput | null;
  deps: WriterDeps;
  options: BookOptions;
  carryIn: CarryState;
  shown: string[];
  promptShownFirst: string[];
  promptShownAll: string[];
  /** 이 편 앞에서 끝난 장(심화편이면 기본편 장) */
  previous: WrittenChapter[];
}

function checkResume(resume: BookPartResult | undefined, part: Part, chapters: readonly ChapterPlan[]) {
  if (!resume) return;
  const ids = chapters.map((c) => c.id).join(",");
  if (resume.part !== part || resume.chapters.map((c) => c.id).join(",") !== ids) {
    throw new Error(`resume result does not match the ${part} plan (${ids})`);
  }
}

async function writePart(run: PartRun): Promise<BookPartResult> {
  const { part, reading, deps, options } = run;
  const { concern, text } = resolveConcern(run.concernInput);
  const plan = buildBookPlan(reading, concern);
  const chapters = plan.chapters.filter((c) => c.part === part);
  const calls = plan.calls.filter((c) => c.part === part);
  checkResume(options.resume, part, chapters);

  const done = new Map<ChapterId, WrittenChapter>();
  for (const chapter of options.resume?.chapters ?? []) {
    if (chapter.status === "done" && chapter.content) done.set(chapter.id, chapter.content);
  }
  const failed = new Set<ChapterId>();
  const records: CallRecord[] = [];
  let carry: CarryState = { glossedTerms: [...run.carryIn.glossedTerms], actions: [...run.carryIn.actions] };
  let blocked = false;
  let halted = false;

  /** 지금까지의 결과(끝: 돌려줄 값, 중간: onCallComplete에 넘길 값) */
  const snapshot = (): BookPartResult => {
    const results: ChapterResult[] = chapters.map((c) => {
      const content = done.get(c.id) ?? null;
      return {
        id: c.id,
        number: c.number,
        plannedTitle: c.title,
        status: content ? "done" : failed.has(c.id) ? "failed" : "pending",
        content,
        safety: c.safety,
      };
    });
    const doneCount = results.filter((c) => c.status === "done").length;
    return {
      part,
      status: doneCount === results.length ? "complete" : doneCount === 0 ? "failed" : "partial",
      chapters: results,
      calls: [...records],
      carry,
      halted,
    };
  };

  for (const [index, call] of calls.entries()) {
    const key = `book-${call.call}`;
    let ran = false;
    const missing = call.chapters.filter((id) => !done.has(id));
    if (missing.length === 0) {
      const previous = options.resume?.calls.find((c) => c.key === key);
      records.push(previous ?? { key, status: "done", attempts: [], failure: null, notes: [] });
    } else if (blocked) {
      records.push({ key, status: "pending", attempts: [], failure: "blocked", notes: [] });
      continue;
    } else {
      const kept = new Map(
        call.chapters.flatMap((id) => (done.has(id) ? [[id, done.get(id) as WrittenChapter]] : [])),
      );
      const earlier = [
        ...run.previous,
        ...calls
          .slice(0, index)
          .flatMap((c) => c.chapters)
          .flatMap((id) => done.get(id) ?? []),
      ];
      // 뒤에 남은 호출(이 편의 뒤 호출 + 기본편이면 심화편 호출)마다 한 번씩을 빼고도 한 번 더 보낼 수 있을 때만 행동 고치기
      const laterCalls =
        calls.length -
        index -
        1 +
        (part === "basic" ? plan.calls.filter((c) => c.part === "deep").length : 0);
      const outcome = await runCall({
        reading,
        plan,
        call,
        concern,
        concernText: text,
        nickname: options.nickname?.trim() || null,
        carry,
        shown: run.shown,
        promptShown: index === 0 ? run.promptShownFirst : run.promptShownAll,
        earlier,
        kept: kept as ReadonlyMap<ChapterId, WrittenChapter>,
        deps,
        kindRepair: deps.budget.remaining > laterCalls + 1,
      });
      records.push(outcome.record);
      for (const [id, chapter] of outcome.written) done.set(id, chapter);
      if (outcome.record.status !== "done") {
        blocked = true;
        for (const id of call.chapters) if (!done.has(id)) failed.add(id);
      }
      halted ||= outcome.halted;
      ran = true;
    }
    carry = advance(
      carry,
      call.chapters.flatMap((id) => done.get(id) ?? []),
    );
    if (ran && options.onCallComplete) await options.onCallComplete(snapshot());
  }

  return snapshot();
}

/** 기본편. 첫 호출은 카드 문장을 되풀이 금지 목록으로 받는다(design.md 5.2·6). */
export async function writeBookBasic(
  reading: FullReading,
  concern: ConcernInput | null,
  deps: WriterDeps,
  options: BookOptions = {},
): Promise<BookPartResult> {
  const cards = cardLines(reading, resolveConcern(concern).concern);
  return writePart({
    part: "basic",
    reading,
    concernInput: concern,
    deps,
    options,
    carryIn: { glossedTerms: [], actions: [] },
    shown: cards,
    promptShownFirst: cards,
    promptShownAll: [],
    previous: [],
  });
}

/**
 * 심화편("더 깊이 읽기", P10). 기본편이 모두 끝나야 한다. 기본편의 W03 용어·W11 행동을 이어받고,
 * 앞 장의 요지('이미 다룬 해석')를 받는다. 고민 글은 보내지 않고, 고민 장은 요지 한 줄만 넘긴다(P02).
 */
export async function writeBookDeep(
  reading: FullReading,
  concern: ConcernInput | null,
  deps: WriterDeps,
  basic: BookPartResult,
  options: DeepOptions = {},
): Promise<BookPartResult> {
  if (basic.part !== "basic" || basic.status !== "complete") {
    throw new Error("writeBookDeep needs a complete basic part");
  }
  const cards = cardLines(reading, resolveConcern(concern).concern);
  const closing = options.video?.script?.closing ? [options.video.script.closing] : [];
  return writePart({
    part: "deep",
    reading,
    concernInput: concern,
    deps,
    options,
    carryIn: basic.carry,
    shown: [...cards, ...closing],
    promptShownFirst: closing,
    promptShownAll: closing,
    previous: basic.chapters.flatMap((c) => c.content ?? []),
  });
}
