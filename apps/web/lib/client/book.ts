// 책 읽기 화면의 장 차례·안전 문장과 HTML 내려받기. 장 번호는 실제로 나온 장만 차례로 매긴다(design.md 5.1).
import { type ConcernKind, SAFETY_NOTES, safetyNotesFor } from "@paseo/content";
import type { BookChapterView, BookPartState } from "@paseo/contract";

export interface ReaderChapter extends BookChapterView {
  part: "basic" | "deep";
  /** "들어가며" · "1장" · "2장" … */
  label: string;
  /** 장 아래 서버 고정 안전 문장(1·4장, AI 글 밖에 그림 — design.md 5.7) */
  safety: string[];
}

/**
 * AI 생성물 표시 자리(문구는 공개 전 전문가 확인 — 결정 P6). "예측이 아님"은 장마다 쓰지 않고 여기 한 번만 둔다(P21·P24).
 */
export const AI_NOTICE =
  "이 책은 전통 명리학의 계산을 바탕으로 AI가 이야기처럼 풀어 쓴 상징적인 해석이에요. 본문의 미래 이야기는 시기의 흐름을 읽은 것이고, 실제로 어떤 일이 일어날지를 보장하지 않아요.";

const SAFETY_CHAPTERS = new Set(["question", "theme"]);

export function readerChapters(
  book: { basic: BookPartState; deep: BookPartState },
  concern: { kind: ConcernKind; text: string | null } | null,
): ReaderChapter[] {
  const safety = concern
    ? safetyNotesFor(concern.kind, concern.text ?? "").map((key) => SAFETY_NOTES[key])
    : [];
  let number = 0;
  const parts = [
    ["basic", book.basic],
    ["deep", book.deep],
  ] as const;
  return parts.flatMap(([part, state]) =>
    state.chapters.map((chapter) => {
      const label = chapter.id === "intro" ? "들어가며" : `${++number}장`;
      // 서버가 안전 문장(notes)을 붙여 보내면 그것을 쓰고, 없으면 이 탭의 고민으로 같은 규칙(safetyNotesFor)을 쓴다
      const fixed = chapter.notes ?? (SAFETY_CHAPTERS.has(chapter.id) ? safety : []);
      return { ...chapter, part, label, safety: fixed };
    }),
  );
}

export interface BookLayout {
  /** 위에서부터 보여 줄 장 */
  lead: ReaderChapter[];
  /** 접어 두는 '들어가며'(고민 글이 있을 때만, 질문 장 바로 아래) */
  folded: ReaderChapter | null;
  /** 접은 장 아래 이어지는 장 */
  rest: ReaderChapter[];
}

/**
 * 화면 순서만 바꾼다(리뷰 Grok): 고민 글이 있으면(그때만 '마음에 걸린 질문' 장이 있다) 질문 장을 맨 위에, '들어가며'는 그 아래 접어 둔다.
 * 장 번호·내려받기 HTML·글 내용은 그대로다.
 */
export function bookLayout(chapters: readonly ReaderChapter[]): BookLayout {
  const question = chapters.find((c) => c.part === "basic" && c.id === "question");
  const intro = chapters.find((c) => c.part === "basic" && c.id === "intro");
  if (!question || !intro) return { lead: [...chapters], folded: null, rest: [] };
  return {
    lead: [question],
    folded: intro,
    rest: chapters.filter((c) => c !== question && c !== intro),
  };
}

export function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export interface BookHtmlInput {
  nickname: string;
  chapters: ReaderChapter[];
  /** 해석 근거 줄(쉬운 말) */
  evidence: string[];
}

/** 내려받기용 HTML 한 파일. 다 쓴 장만 넣는다. 생년월일·시각·고민 글은 넣지 않는다. */
export function buildBookHtml({ nickname, chapters, evidence }: BookHtmlInput): string {
  const done = chapters.filter((c) => c.status === "done");
  const body = done
    .map((c) => {
      const paragraphs = c.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join("\n");
      const actions =
        c.actions.length === 0
          ? ""
          : `<aside class="actions">${c.actions
              .map((a) => `<p><strong>${escapeHtml(a.label)}</strong> ${escapeHtml(a.text)}</p>`)
              .join("")}</aside>`;
      const safety = c.safety.map((s) => `<p class="safety">${escapeHtml(s)}</p>`).join("");
      return `<section><p class="label">${escapeHtml(c.label)}</p><h2>${escapeHtml(c.title)}</h2>\n${paragraphs}${actions}${safety}</section>`;
    })
    .join("\n");
  const evidenceHtml =
    evidence.length === 0
      ? ""
      : `<section class="evidence"><h2>해석 근거</h2><ul>${evidence.map((e) => `<li>${escapeHtml(e)}</li>`).join("")}</ul></section>`;
  const title = `${escapeHtml(nickname)} 님의 사주 책`;
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>
body{margin:0;background:#f4ede0;color:#131717;font-family:"Noto Serif KR",serif;line-height:1.9}
main{max-width:38rem;margin:0 auto;padding:3rem 1.25rem}
h1{font-size:1.75rem;margin:0 0 .5rem}
h2{font-size:1.3rem;margin:.25rem 0 1rem}
.label{color:#4a4540;font-size:.85rem;margin:0}
section{margin:3rem 0;break-inside:auto}
.actions{border:1px solid #b7a89a;border-radius:1rem;padding:.75rem 1rem;margin:1.25rem 0;font-family:"Noto Sans KR",sans-serif;font-size:.95rem}
.actions p{margin:.25rem 0}
.safety{font-family:"Noto Sans KR",sans-serif;font-size:.9rem;color:#4a4540}
.evidence{font-family:"Noto Sans KR",sans-serif;font-size:.9rem}
.notice{color:#4a4540;font-size:.85rem}
@media print{body{background:none}main{padding:0}}
</style>
</head>
<body>
<main>
<h1>${title}</h1>
<p class="notice">${escapeHtml(AI_NOTICE)}</p>
${body}
${evidenceHtml}
</main>
</body>
</html>
`;
}
