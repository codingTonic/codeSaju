// W10 명리 용어 밀도: 한 문단(괄호 풀이를 뺀 글)에 서로 다른 용어 3개까지. B report.rs:1449-1542.
import { bare } from "./hanja.ts";
import { fill, MESSAGES, violation } from "./messages.ts";
import { headChars } from "./normalize.ts";
import { JARGON_WORD } from "./patterns.ts";
import type { Violation } from "./types.ts";

export const JARGON_PER_PARAGRAPH = 3;

/** 용어처럼 시작하지만 일상어인 경우의 뒤따르는 말. lexicon `lists.notJargon.followers` */
const NOT_JARGON: Readonly<Record<string, readonly string[]>> = {
  편인: ["데", "지", "가", "걸", "듯", " 만큼", " 사람", " 분", " 것", " 경우"],
  식상: ["한", "하", "해"],
  관성: ["처럼", "적"],
  상관: ["없", " 없", "이 없", "은 없", "도 없", "관계", "하"],
  정인: ["지"],
};
/** '꼼꼼한 편인 하루 님'에서 편인이 용어임을 보여 주는 바로 뒤 글자. lexicon `lists.notJargon.pyeoninDescribedRule` */
const PYEONIN_MARKS = ["(", "이", "가", "을", "를", "은", "는", "과", "와", "의", "도", "’", "”"];

/** 받침이 ㄴ인 한글 음절(한·는·은·운·인). */
function endsWithNieun(char: string | undefined): boolean {
  if (char === undefined) return false;
  const code = char.codePointAt(0) ?? 0;
  return code >= 0xac00 && code <= 0xd7a3 && (code - 0xac00) % 28 === 4;
}

/** 용어 모양인 낱말이 일상어인가(편인데·식상한·관성처럼·상관없이·정인지, ㄴ 꾸밈말 뒤의 '편인'). */
function everydayWord(text: string, start: number, word: string): boolean {
  const rest = text.slice(start + word.length);
  if ((NOT_JARGON[word] ?? []).some((follower) => rest.startsWith(follower))) return true;
  if (word !== "편인") return false;
  const before = text.slice(0, start);
  const described = before.endsWith(" ") && endsWithNieun([...before.slice(0, -1)].at(-1));
  const marked = PYEONIN_MARKS.some((mark) => rest.startsWith(mark));
  return described && !marked;
}

/** 글에 나온 서로 다른 명리 용어(처음 나온 순서). */
export function jargonIn(text: string): string[] {
  const found: string[] = [];
  for (const m of text.matchAll(JARGON_WORD)) {
    const word = m[1] ?? "";
    if (!everydayWord(text, m.index, word) && !found.includes(word)) found.push(word);
  }
  return found;
}

export function checkJargon(text: string, place?: string): Violation[] {
  const plain = bare(text);
  const found = jargonIn(plain);
  if (found.length <= JARGON_PER_PARAGRAPH) return [];
  const quote = `${place ? `${place} ` : ""}‘${headChars(plain, 12)}…’ 문단(${found.join("·")})`;
  return [
    violation("W10", "hard", "jargon-dense", fill(MESSAGES.jargon, { quotes: quote }), found.join("·")),
  ];
}
