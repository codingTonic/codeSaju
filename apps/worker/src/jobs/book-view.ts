// 생성기 결과(BookPartResult) → 화면용 장(BookChapterView). 운영자 기록(시도·고칠 점·근거 id)은 넘기지 않는다(P10).
// 칸 이름표는 독자용 말로(10년·날짜 먼저, P14).
import {
  daysBetween,
  type FullReading,
  monthDay,
  referenceFacts,
  SAFETY_NOTES,
  windowFacts,
} from "@paseo/content";
import type { BookChapterView } from "@paseo/contract";
import type { ActionPair, BookPartResult, ChapterFields, ChapterResult } from "@paseo/writer";

type Action = BookChapterView["actions"][number];

const pair = (prefix: string, value: ActionPair | undefined): Action[] =>
  value
    ? [
        { label: `${prefix} 해 볼 일`, text: value.doOne },
        { label: `${prefix} 멈출 때`, text: value.stopCondition },
      ]
    : [];

const single = (label: string, text: string | undefined): Action[] => (text ? [{ label, text }] : []);

const SEGMENT_LABELS = ["앞 구간", "가운데 구간", "뒤 구간"];

export function fieldActions(fields: ChapterFields, reading: FullReading): Action[] {
  const windows = windowFacts(reading);
  const today = referenceFacts(reading).date;
  // 이미 시작된 구간은 지난 시작 날짜 대신 "지금부터 끝 날짜까지"(P21 — 11월 29일에 "11월 7일부터 해 볼 일"로 보였다)
  const windowLabel = (term: string) => {
    const found = windows.find((w) => w.name === term);
    if (!found) return term;
    const started = daysBetween(found.startDate, today) > 0 && daysBetween(today, found.endDate) > 0;
    return started
      ? `지금부터 ${monthDay(found.endDate)}까지 (${term})`
      : `${monthDay(found.startDate)}부터 (${term})`;
  };
  return [
    ...single("고를 것", fields.choice),
    ...single("지금 모습", fields.asIs),
    ...single("자라는 모습", fields.growing),
    ...single("마음가짐", fields.stance),
    ...single("해 볼 일", fields.doOne),
    ...single("하지 않을 일", fields.doNot),
    ...single("멈출 때", fields.stopCondition),
    ...single("생각을 바꿀 때", fields.flipCondition),
    ...(fields.windows ?? []).flatMap((w) => pair(windowLabel(w.term), w)),
    ...(fields.years ?? []).flatMap((y) => pair(`${y.year}년`, y)),
    ...pair("고단한 시절", fields.hardship),
    ...pair("평안한 시절", fields.peace),
    ...single("지금 해 볼 일", fields.now?.doOne),
    ...pair("평소", fields.steady),
    ...(fields.keyYears ?? []).map((y) => ({ label: `${y.year}년 해 볼 일`, text: y.doOne })),
    ...(fields.segments ?? []).map((s, i) => ({
      label: `${SEGMENT_LABELS[i] ?? `${i + 1}번째 구간`} 챙길 것`,
      text: s.keep,
    })),
    ...(fields.rituals ?? []).map((r) => ({ label: r.when, text: r.doOne })),
  ];
}

export function chapterView(chapter: ChapterResult, reading: FullReading): BookChapterView {
  const view: BookChapterView = {
    id: chapter.id,
    title: chapter.content?.title ?? chapter.plannedTitle,
    status: chapter.status,
    paragraphs: chapter.content?.paragraphs ?? [],
    actions: chapter.content ? fieldActions(chapter.content.fields, reading) : [],
  };
  return chapter.safety.length > 0
    ? { ...view, notes: chapter.safety.map((key) => SAFETY_NOTES[key]) }
    : view;
}

export function bookChapterViews(result: BookPartResult, reading: FullReading): BookChapterView[] {
  return result.chapters.map((chapter) => chapterView(chapter, reading));
}
