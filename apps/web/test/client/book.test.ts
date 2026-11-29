import { SAFETY_NOTES } from "@paseo/content";
import type { BookChapterView } from "@paseo/contract";
import { describe, expect, it } from "vitest";
import { AI_NOTICE, bookLayout, buildBookHtml, escapeHtml, readerChapters } from "@/lib/client/book";

const chapter = (id: string, status: BookChapterView["status"] = "done"): BookChapterView => ({
  id,
  title: `${id} 제목`,
  status,
  paragraphs: status === "done" ? [`${id} 첫 문단이에요.`] : [],
  actions: status === "done" ? [{ label: "해 볼 일", text: "하나만 정해 보세요." }] : [],
});

const book = {
  basic: {
    status: "done" as const,
    chapters: [chapter("intro"), chapter("question"), chapter("theme")],
    error: null,
  },
  deep: {
    status: "running" as const,
    chapters: [chapter("contrast-life"), chapter("classics", "pending")],
    error: null,
  },
};

describe("book layout (display order only)", () => {
  it("puts the question first and folds the intro under it when a concern text exists", () => {
    const layout = bookLayout(readerChapters(book, null));
    expect(layout.lead.map((c) => `${c.id}:${c.label}`)).toEqual(["question:1장"]);
    expect(layout.folded?.label).toBe("들어가며");
    expect(layout.rest.map((c) => `${c.part}:${c.id}`)).toEqual([
      "basic:theme",
      "deep:contrast-life",
      "deep:classics",
    ]);
  });

  it("keeps the written order without a question chapter (no concern text)", () => {
    const noQuestion = { ...book, basic: { ...book.basic, chapters: [chapter("intro"), chapter("theme")] } };
    const chapters = readerChapters(noQuestion, null);
    expect(bookLayout(chapters)).toEqual({ lead: chapters, folded: null, rest: [] });
  });
});

describe("book reader", () => {
  it("numbers only the chapters that appear, intro first", () => {
    const chapters = readerChapters(book, null);
    expect(chapters.map((c) => `${c.part}:${c.label}`)).toEqual([
      "basic:들어가며",
      "basic:1장",
      "basic:2장",
      "deep:3장",
      "deep:4장",
    ]);
  });

  it("adds fixed safety notes under the question and theme chapters", () => {
    const chapters = readerChapters(book, { kind: "money", text: "병원비 때문에 걱정이에요" });
    const question = chapters.find((c) => c.id === "question");
    expect(question?.safety).toEqual([SAFETY_NOTES.money, SAFETY_NOTES.health]);
    expect(chapters.find((c) => c.id === "intro")?.safety).toEqual([]);
  });

  it("prefers the server's fixed notes when present", () => {
    const withNotes = {
      ...book,
      basic: { ...book.basic, chapters: [{ ...chapter("question"), notes: ["서버 문장이에요."] }] },
    };
    expect(readerChapters(withNotes, { kind: "money", text: null })[0]?.safety).toEqual(["서버 문장이에요."]);
  });

  it("escapes HTML and exports only finished chapters, without birth data", () => {
    expect(escapeHtml(`<script>"a" & 'b'</script>`)).toBe(
      "&lt;script&gt;&quot;a&quot; &amp; &#39;b&#39;&lt;/script&gt;",
    );
    const html = buildBookHtml({
      nickname: "하루<b>",
      chapters: readerChapters(book, null),
      evidence: ["네 기둥: 태어난 해 을해"],
    });
    expect(html).toContain("하루&lt;b&gt; 님의 사주 책");
    expect(html).toContain("contrast-life 첫 문단이에요.");
    expect(html).not.toContain("classics 제목");
    expect(html).toContain(AI_NOTICE);
    expect(html).not.toMatch(/\d{4}-\d{2}-\d{2}/);
  });
});
