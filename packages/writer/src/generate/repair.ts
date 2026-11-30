// 문장 단위 위치 찾기와 고치기.
// - 고칠 점 인용: 검사기 문구(사전 문구, 앞뒤 6자 인용)는 그대로 두고, 걸린 문장 전체를 따로 붙인다.
// - 문장 고치기(2번째 시도): 장에 남은 hard 문제가 모두 '문장 안에서 끝나는' 낱말 문제면 장 전체 대신
//   걸린 문장만 다시 받아 끼우고 장 전체를 다시 검사한다(T14: 시도 수·예산은 그대로).
//   분량·하한·문단 수·칸 채움(W12·W13), 행동 반복(W11), 용어 밀도(W10, 문단 단위), 계산값 단정(W08)은
//   장 맥락이 필요해 장 다시 쓰기로 둔다.
import { z } from "zod";
import type { CheckContext, CheckText, Violation } from "../check/types.ts";

/** 글 안의 위치(UTF-16). */
export interface Span {
  start: number;
  end: number;
}

/**
 * 문장 안에서 끝나는 hard 규칙(규칙:코드). 검사기 정규식이 낱말·어미·숫자 하나를 보는 것들.
 * W01 해요체, W02 한자, W04 단정어, W05 사건·건강 확정, W06 점수·부적 등, W07 숫자, W09 관계 이름,
 * W14 고민 종류별 금지 표현, W15 증상 단정·금액 숫자, W18 일반론, W20 붙은 낱말 중복, W21 '열 해'·자막의 절기 이름.
 */
export const SENTENCE_LOCAL: ReadonlySet<string> = new Set([
  "W01:formal-ending",
  "W02:hanja",
  "W04:certain-word",
  "W05:unsafe-prediction",
  "W06:off-limits",
  // P22: 되돌릴 수 없는 행동 권유(P21에서 hard로 넣었으나 여기 빠져 있어 장 다시 쓰기로 갔다)
  "W06:irreversible",
  // P24: 구체적 사건 확정·지어낸 과거 경험 — 문장 하나만 흐름 문장으로 바꾼다
  "W05:event-claim",
  "W15:past-experience",
  "W07:digits",
  "W09:pair-name",
  // P22: 근거 없이 되풀이한 행동 종류 — 행동 칸 한 문장만 그 장 재료 안의 행동으로 바꾼다
  "W11:action-kind-ungrounded",
  "W14:kind-forbidden",
  "W15:health-symptom",
  "W15:finance-number",
  "W18:general-law",
  "W20:repeated-phrase",
  "W21:decade-word",
  "W21:solar-term",
]);

export function isSentenceLocal(violation: Violation): boolean {
  return SENTENCE_LOCAL.has(`${violation.rule}:${violation.code}`);
}

/** 문장 끝: 문장부호 묶음 + 닫는 따옴표·괄호, 뒤가 공백이거나 글 끝. 줄바꿈도 경계. */
const SENTENCE_END = /[.!?…]+["'”’)\]」』]*(?=\s|$)|\n/gu;

function trimmed(text: string, start: number, end: number): Span | null {
  let s = start;
  let e = end;
  while (s < e && /\s/u.test(text.charAt(s))) s++;
  while (e > s && /\s/u.test(text.charAt(e - 1))) e--;
  return e > s ? { start: s, end: e } : null;
}

/** 문장 위치(앞뒤 공백 제외). 문장부호 없는 글(제목·짧은 칸)은 글 전체가 한 문장. */
export function sentenceSpans(text: string): Span[] {
  const spans: Span[] = [];
  let cursor = 0;
  for (const match of text.matchAll(SENTENCE_END)) {
    const end = match[0] === "\n" ? match.index : match.index + match[0].length;
    const span = trimmed(text, cursor, end);
    if (span) spans.push(span);
    cursor = match.index + match[0].length;
  }
  const last = trimmed(text, cursor, text.length);
  if (last) spans.push(last);
  return spans;
}

/** hard 문제 하나와, 그 문제를 혼자서도 다시 일으키는 문장들. */
export interface Located {
  violation: Violation;
  spans: Span[];
}

/**
 * 글 조각의 hard 문제마다 걸린 문장을 찾는다: 문장을 하나씩 같은 맥락으로 다시 검사해
 * 같은 규칙·코드가 나오는 문장. 못 찾으면(문단 단위 규칙, 문장 경계를 넘는 매치) spans가 빈다.
 */
export function locate(
  check: CheckText,
  text: string,
  context: CheckContext,
  hard: readonly Violation[],
): Located[] {
  if (hard.length === 0) return [];
  const spans = sentenceSpans(text);
  const perSentence = spans.map((span) => ({
    span,
    hard: check(text.slice(span.start, span.end), context).violations.filter((v) => v.severity === "hard"),
  }));
  return hard.map((violation) => ({
    violation,
    spans: perSentence
      .filter((s) => s.hard.some((h) => h.rule === violation.rule && h.code === violation.code))
      .map((s) => s.span),
  }));
}

// ── 인용 ─────────────────────────────────────────────────────

/** 인용 문장의 최대 길이(코드포인트). 넘으면 걸린 곳 둘레를 낱말 단위로 자른다. */
export const EXCERPT_MAX = 90;
const QUOTE_MARKS = /^[‘'“"]+|[’'”"]+$/gu;

/** 검사기 인용(‘…앞뒤 6자…’)에서 따옴표·말줄임을 벗긴 핵심. */
function coreOf(violation: Violation): string {
  return (violation.excerpt ?? "").replace(QUOTE_MARKS, "").replaceAll("…", "").trim();
}

/**
 * 문장 하나를 인용용으로 다듬는다: 공백을 하나로, 길면 걸린 곳(core)이 든 낱말을 가운데 두고
 * 낱말 단위로 넓혀 EXCERPT_MAX 안에서 자른다(낱말 중간에서 자르지 않음). 잘린 쪽에는 '…'.
 */
export function sentenceExcerpt(sentence: string, core = ""): string {
  const text = sentence.replace(/\s+/gu, " ").trim();
  if ([...text].length <= EXCERPT_MAX) return text;
  const words = text.split(" ");
  const at = core === "" ? -1 : text.indexOf(core);
  let center = 0;
  if (at !== -1) {
    const middle = at + Math.floor(core.length / 2);
    let offset = 0;
    center = words.findIndex((word) => {
      offset += word.length + 1;
      return middle < offset;
    });
    if (center === -1) center = 0;
  }
  const size = (from: number, to: number) => [...words.slice(from, to).join(" ")].length;
  let from = center;
  let to = center + 1;
  for (let grew = true; grew; ) {
    grew = false;
    if (to < words.length && size(from, to + 1) <= EXCERPT_MAX) {
      to++;
      grew = true;
    }
    if (from > 0 && size(from - 1, to) <= EXCERPT_MAX) {
      from--;
      grew = true;
    }
  }
  return `${from > 0 ? "…" : ""}${words.slice(from, to).join(" ")}${to < words.length ? "…" : ""}`;
}

const SENTENCES_PER_PROBLEM = 3;

/** 걸린 문장 인용(최대 세 문장). */
export function locatedSentences(text: string, located: Located): string[] {
  const core = coreOf(located.violation);
  return located.spans
    .slice(0, SENTENCES_PER_PROBLEM)
    .map((span) => sentenceExcerpt(text.slice(span.start, span.end), core));
}

/**
 * P03 고칠 점 한 줄: [어디] + 사전 문구 + 걸린 문장 전체.
 * 문장을 못 찾은 문제(문단 단위 등)는 검사기 인용을 그대로 붙인다.
 */
export function problemLine(where: string, text: string, located: Located): string {
  const sentences = locatedSentences(text, located);
  if (sentences.length > 0) {
    return `[${where}] ${located.violation.message} 걸린 문장: ${sentences.map((s) => `“${s}”`).join(" / ")}`;
  }
  const core = coreOf(located.violation);
  return `[${where}] ${located.violation.message}${core ? ` (“${core}”)` : ""}`;
}

// ── 문장 고치기 ─────────────────────────────────────────────────

/** 다시 받을 문장 하나. */
export interface RepairItem {
  id: string;
  /** 사람이 읽는 위치(장 이름) */
  where: string;
  sentence: string;
  /** 이 문장의 고칠 점(사전 문구) */
  fixes: string[];
  /** 흐름을 맞추라고 주는 앞뒤 문장(참고만) */
  before: string | null;
  after: string | null;
}

export function repairSchema(ids: readonly string[]) {
  const [first, ...rest] = ids;
  if (first === undefined) throw new Error("repair schema: no sentences");
  return z.object({
    repairs: z
      .array(z.object({ id: z.enum([first, ...rest]), sentence: z.string().min(1) }))
      .length(ids.length),
  });
}

/** 응답의 문장들 → id별 새 문장. id가 빠지거나 겹치면 null. */
export function readRepairs(
  ids: readonly string[],
  repairs: readonly { id: string; sentence: string }[],
): Map<string, string> | null {
  const out = new Map<string, string>();
  for (const repair of repairs) {
    if (out.has(repair.id)) return null;
    out.set(repair.id, repair.sentence);
  }
  return ids.every((id) => out.has(id)) ? out : null;
}

const TERMINAL = /[.!?…]+["'”’)\]」』]*$/u;

/**
 * 새 문장을 끼울 모양으로: 줄바꿈·연속 공백은 공백 하나로(문단 구조 보존), 원래 문장에 문장부호가 있었는데
 * 새 문장에 없으면 원래 끝 부호를 붙인다.
 */
export function fitReplacement(original: string, replacement: string): string {
  const text = replacement.replace(/\s+/gu, " ").trim();
  const ending = TERMINAL.exec(original)?.[0];
  return ending && !TERMINAL.test(text) ? `${text}${ending}` : text;
}

/** 위치마다 바꿔 끼운다(뒤에서부터 — 앞 위치가 밀리지 않게). 겹치는 위치는 받지 않는다. */
export function splice(text: string, edits: readonly { span: Span; text: string }[]): string {
  const sorted = [...edits].sort((a, b) => b.span.start - a.span.start);
  let out = text;
  let limit = Number.POSITIVE_INFINITY;
  for (const edit of sorted) {
    if (edit.span.end > limit) throw new Error("splice: overlapping spans");
    out = `${out.slice(0, edit.span.start)}${edit.text}${out.slice(edit.span.end)}`;
    limit = edit.span.start;
  }
  return out;
}
