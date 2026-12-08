// 완성된 책(BookPartResult)에서 영상 B의 원문 문장을 뽑는다. 책의 구조화된 데이터(장·문단·칸)를 그대로 쓴다(HTML을 긁지 않는다).
// 같은 책이면 같은 문장·같은 해시가 나온다(정렬된 JSON의 SHA-256).
import { createHash } from "node:crypto";
import type { ChapterId } from "@paseo/content";
import { actionGroup, classifyAction } from "../generate/action-kinds.ts";
import { sentenceSpans } from "../generate/repair.ts";
import type { BookPartResult, WrittenChapter } from "../generate/types.ts";
import type { BookPartKey, BookSource, SourceSentence } from "./types.ts";

/** 영상에 쓸 수 있는 칸(행동·기조·고를 것). 멈춤 칸은 영상 메시지로 쓰지 않는다. */
const STORY_FIELDS = new Set(["choice", "doOne", "keep", "stance", "asIs", "growing"]);

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonical((value as Record<string, unknown>)[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value ?? null);
}

/** 연도(1900~2199) 하나. 여럿이면 처음 것. */
function yearOf(text: string): number | null {
  const m = /(?<![\d])((?:19|20|21)\d{2})년/u.exec(text);
  return m ? Number(m[1]) : null;
}

function fieldSentences(part: BookPartKey, chapter: WrittenChapter): SourceSentence[] {
  const out: SourceSentence[] = [];
  const walk = (key: string, value: unknown, path: string[]) => {
    if (typeof value === "string") {
      if (!STORY_FIELDS.has(key)) return;
      const text = value.trim();
      if (text === "") return;
      out.push({
        ref: { part, chapter: chapter.id, where: "field", at: path.join("."), sentence: 0 },
        text,
        lead: false,
        field: key,
        actionKind: actionGroup(key) === "do" ? classifyAction(text) : null,
        year: yearOf(text),
      });
      return;
    }
    if (Array.isArray(value)) {
      value.forEach((item, i) => {
        walk(key, item, [...path, String(i)]);
      });
      return;
    }
    if (value && typeof value === "object") {
      // 해·구간 칸은 그 해를 문장의 연도로 삼는다(years[i].year, keyYears[i].year)
      const year = (value as { year?: unknown }).year;
      for (const [k, v] of Object.entries(value)) {
        const before = out.length;
        walk(k, v, [...path, k]);
        if (typeof year === "number") for (const s of out.slice(before)) s.year ??= year;
      }
    }
  };
  for (const [key, value] of Object.entries(chapter.fields)) walk(key, value, [key]);
  return out;
}

/** 책 편들(기본편, 있으면 심화편) → 원문 문장 목록 + 내용 해시. */
export function bookSource(parts: { part: BookPartKey; result: BookPartResult }[]): BookSource {
  const sentences: SourceSentence[] = [];
  const chapters: ChapterId[] = [];
  const hashed: unknown[] = [];
  for (const { part, result } of parts) {
    for (const chapter of result.chapters) {
      const content = chapter.content;
      if (chapter.status !== "done" || !content) continue;
      chapters.push(content.id);
      hashed.push({
        part,
        id: content.id,
        title: content.title,
        paragraphs: content.paragraphs,
        fields: content.fields,
      });
      content.paragraphs.forEach((paragraph, p) => {
        const spans = sentenceSpans(paragraph);
        const lastParagraph = p === content.paragraphs.length - 1;
        spans.forEach((span, s) => {
          const text = paragraph.slice(span.start, span.end).trim();
          if (text === "") return;
          sentences.push({
            ref: { part, chapter: content.id, where: "paragraph", at: p, sentence: s },
            text,
            lead: p === 0 && s === 0,
            tail: lastParagraph && s === spans.length - 1,
            field: null,
            actionKind: null,
            year: yearOf(text),
          });
        });
      });
      sentences.push(...fieldSentences(part, content));
    }
  }
  const bookHash = createHash("sha256").update(canonical(hashed), "utf8").digest("hex").slice(0, 32);
  return { parts: parts.map((p) => p.part), bookHash, sentences, chapters };
}

/** 원문 위치를 사람이 읽는 꼴로: "basic/question ¶1-2", "deep/new-decade years.1.doOne". */
export function refLabel(ref: SourceSentence["ref"]): string {
  return ref.where === "paragraph"
    ? `${ref.part}/${ref.chapter} ¶${ref.at}-${ref.sentence}`
    : `${ref.part}/${ref.chapter} ${ref.at}`;
}
