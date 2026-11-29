import { categoryOfElement, elementWord, toneGroupOfKey } from "@paseo/saju-core";
import { describe, expect, it } from "vitest";
import { buildBookPlan, CHAPTER_FOCUS, type ChapterId, totalLength } from "../src/book-plan.ts";
import { buildCards } from "../src/cards.ts";
import type { Concern } from "../src/concern.ts";
import {
  goodElement,
  goodFacts,
  LENS_ORDER,
  lifeStage,
  nowDecade,
  windowFacts,
  windowRelative,
} from "../src/facts.ts";
import { computeReading } from "../src/reading.ts";
import {
  BURDEN_HEAVY,
  BURDEN_ROLE_NOTES,
  buildStoryboard,
  CAPTION_LINE_CHARS,
  CAPTION_SCENE_MAX_CHARS,
  DECADE_TERM,
  doorActions,
  monthsSceneName,
  SAME_BURDEN_MEETING,
  storyDecade,
  VERDICT_SHORT,
  VIDEO_MAX_SECONDS,
  VIDEO_TARGET_SECONDS,
} from "../src/storyboard.ts";
import { CATEGORY_LIFE, elementMeaning, TONE_ACTIONS, TONE_BADGES, TONE_MONTH_WORDS } from "../src/words.ts";
import {
  CONCERNS,
  DECADE_WORD,
  goldenReadings,
  HAN,
  particleProblems,
  ruleProblems,
  SOLAR_TERM,
  SOLAR_TERM_NAMES,
  sentenceProblems,
} from "./content-helpers";

const readings = goldenReadings();
const label = (concern: Concern) =>
  concern ? `${concern.kind}${concern.hasText ? "" : " (종류만)"}` : "없음";
/** 자막 재료에서 대운(10년)을 가리키는 말 — 지금의 대운 장면에만 있어야 한다(P15). */
const DECADE_MENTION = /대운|십\s?년|열\s?해|10\s?년/u;
const SUPPORT = ["support", "lean_support"];

describe("storyboard over every golden input", () => {
  it.each(CONCERNS.map((concern) => [label(concern), concern] as const))("고민 %s", (_label, concern) => {
    for (const { id, reading } of readings) {
      const board = buildStoryboard(reading, concern);
      expect(board, id).not.toBeNull();
      if (!board) continue;
      const ids = board.scenes.map((s) => s.id);
      const windows = windowFacts(reading);

      // 장면 구성(P15): 고민이 있으면 8개, 없으면 7개(세 절기가 있을 때). 평안한 들판·갈림길 장면은 없다.
      expect(ids, id).toEqual([
        "hook",
        "nature",
        "burden",
        ...(concern ? ["concern" as const] : []),
        "meeting",
        "decade",
        ...(windows.length > 0 ? ["months" as const] : []),
        "ritual",
      ]);
      if (windows.length === 3) expect(ids.length, id).toBe(concern ? 8 : 7);
      // 길이: 장면 + 전환 ≤ 60초(목표 58초), 첫 3초 훅
      expect(board.totalSeconds, id).toBeLessThanOrEqual(VIDEO_MAX_SECONDS);
      expect(board.totalSeconds, id).toBeLessThanOrEqual(VIDEO_TARGET_SECONDS);
      expect(board.scenes[0]?.seconds, id).toBeLessThanOrEqual(3);
      // 달마다 할 일 = 세 절기 수. 자막이 꼭 넣을 말은 '이번 달', 문마다 날짜와 할 일 낱말(카드 5 배지와 같은 뜻)
      const months = board.scenes.find((s) => s.id === "months");
      if (windows.length === 0) expect(months, id).toBeUndefined();
      else {
        expect(months?.caption.mustInclude, id).toEqual(["이번 달"]);
        expect(months?.name, id).toBe(monthsSceneName(windows.length));
        const actions = doorActions(windows.map((w) => w.toneKey));
        expect(board.doors, id).toEqual(
          windows.map((w, i) => ({ name: w.name, startDate: w.startDate, action: actions[i] })),
        );
        // 이웃한 문이 같은 낱말을 그리지 않는다(Grok — 같은 배지가 이어지면 '달마다 다르다'를 못 보여 준다)
        for (let i = 1; i < board.doors.length; i += 1)
          expect(board.doors[i]?.action, id).not.toBe(board.doors[i - 1]?.action);
      }

      for (const scene of board.scenes) {
        const where = `${id}/${scene.id}`;
        const { caption } = scene;
        // 자막 계획 제약: 1~2줄, 장면 44자 이하, 줄당 12~22자, 꼭 넣을 낱말이 상한 안에 들어감
        expect(caption.lines[0], where).toBeGreaterThanOrEqual(1);
        expect(caption.lines[1], where).toBeLessThanOrEqual(2);
        expect(caption.maxChars, where).toBeLessThanOrEqual(CAPTION_SCENE_MAX_CHARS);
        expect(caption.lineChars, where).toEqual(CAPTION_LINE_CHARS);
        expect(caption.maxChars, where).toBeGreaterThanOrEqual(caption.lineChars[0] * caption.lines[0]);
        expect(caption.maxChars, where).toBeLessThanOrEqual(caption.lineChars[1] * caption.lines[1]);
        const needed = caption.mustInclude.reduce((sum, word) => sum + [...word].length + 1, 0);
        expect(needed, where).toBeLessThanOrEqual(caption.maxChars);
        // 재료: 한자 0자, 숫자 0자(연도·날짜는 화면이 그린다 — P15), 도움 카드의 달은 넣지 않음
        const material = scene.material.join("\n");
        expect(material, where).not.toMatch(HAN);
        expect(material, where).not.toMatch(/\p{Nd}/u);
        expect(particleProblems(material), where).toEqual([]);
        if (board.helpCard) expect(material, where).not.toContain(board.helpCard.months);
        // 대운은 지금의 대운 장면에만, 늘 '대운'으로(P15). 그 장면만 '대운'을 꼭 넣는다(W21 decade-scene).
        expect(caption.decade, where).toBe(scene.id === "decade" ? "required" : "forbidden");
        expect(caption.mustInclude, where).not.toContain(DECADE_TERM);
        if (scene.id === "decade") expect(material, where).toContain(DECADE_TERM);
        else expect(material, where).not.toMatch(DECADE_MENTION);
        // 5단계 독자 피드백: 자막 재료에 '열 해'·'십 년'·절기 이름·'절기'라는 말이 없다. 꼭 넣을 말에도 없다.
        expect(material, where).not.toMatch(DECADE_WORD);
        expect(material, where).not.toMatch(/십\s?년/u);
        expect(material, where).not.toMatch(SOLAR_TERM);
        for (const name of [...SOLAR_TERM_NAMES, "절기"]) {
          expect(material, where).not.toContain(name);
          expect(caption.mustInclude, where).not.toContain(name);
        }
        // P11: 공유되는 영상의 자막 재료에는 고민 글을 쓰지 않는다(종류만).
        expect(material, where).not.toMatch(/고민 글|요지/);
      }
      expect(board.scenes[0]?.caption.lines, id).toEqual([1, 1]);
      expect(board.scenes[0]?.caption.maxChars, id).toBeLessThanOrEqual(CAPTION_LINE_CHARS[1]);

      // 나를 돕는 기운 = 카드 3의 좋은 기운 = 도움 카드 오행
      const good = goodElement(reading);
      expect(board.helpCard?.element, id).toBe(good.primary);
      const meeting = board.scenes.find((s) => s.id === "meeting");
      const burdenScene = board.scenes.find((s) => s.id === "burden");
      const same = reading.cast?.burden === good.primary;
      expect(meeting?.name, id).toBe(same ? SAME_BURDEN_MEETING.meetingName : "나를 돕는 기운");
      expect(burdenScene?.name, id).toBe(same ? SAME_BURDEN_MEETING.burdenName : "무거운 짐");
      expect(meeting?.caption.mustInclude, id).toEqual([elementWord(good.primary)]);
      expect(buildCards(reading, concern)[2]?.body.join(" "), id).toContain(
        `보태면 좋은 기운은 ${elementWord(good.primary)}`,
      );

      // 기운 장면(2·3·5)에는 생활의 뜻이 재료와 그림 글에 모두 있다
      const cast = reading.cast;
      if (!cast) throw new Error(id);
      const meaning = (element: typeof cast.element) => elementMeaning(cast.element, element);
      const text = (sceneId: string) => board.scenes.find((s) => s.id === sceneId)?.material.join("\n") ?? "";
      for (const element of cast.companions) expect(text("nature"), id).toContain(meaning(element).long);
      expect(text("burden"), id).toContain(meaning(cast.burden).long);
      expect(text("meeting"), id).toContain(meaning(good.primary).long);
      const counts = reading.chart.elementCounts;
      const role = (Object.entries(reading.story.force.roles).find(
        ([, r]) => r.element === cast.burden,
      )?.[0] ?? "한신") as keyof typeof BURDEN_ROLE_NOTES;
      expect(board.meanings, id).toEqual({
        companions: [meaning(cast.companions[0]).short, meaning(cast.companions[1]).short],
        burden: meaning(cast.burden).short,
        meeting: same ? SAME_BURDEN_MEETING.meetingMeaning : meaning(good.primary).short,
        counts: {
          companions: [counts[cast.companions[0]], counts[cast.companions[1]]],
          burden: counts[cast.burden],
        },
        verdict: VERDICT_SHORT[reading.story.force.verdict],
        burdenNote: BURDEN_ROLE_NOTES[role],
        burdenIsMeeting: same,
      });
      expect(board.decade, id).toEqual(storyDecade(reading));
    }
  });

  it("maps companions to 비겁·인성 and the burden to 관성, with plain life meanings", () => {
    for (const { id, reading } of readings) {
      const cast = reading.cast;
      if (!cast) continue;
      expect(categoryOfElement(cast.element, cast.companions[0]), id).toBe("비겁");
      expect(categoryOfElement(cast.element, cast.companions[1]), id).toBe("인성");
      expect(categoryOfElement(cast.element, cast.burden), id).toBe("관성");
    }
    expect(elementMeaning("화", "금")).toEqual({ category: "재성", ...CATEGORY_LIFE.재성 });
    expect(elementMeaning("화", "토").long).toBe("표현·재능·하고 싶은 일");
    expect(elementMeaning("목", "금").long).toBe("책임·규칙·남의 기대");
    for (const { short, long } of Object.values(CATEGORY_LIFE)) {
      expect([...short].length).toBeLessThanOrEqual(8);
      expect(long).not.toMatch(HAN);
      expect(short).not.toMatch(HAN);
    }
  });

  it("draws the decade years as start..start+9 and a calmer next decade only when it is calmer and not in old age", () => {
    const seen = { calmer: 0, notCalmer: 0 };
    for (const { id, reading } of readings) {
      const now = nowDecade(reading);
      const drawn = storyDecade(reading);
      const material =
        buildStoryboard(reading)
          ?.scenes.find((s) => s.id === "decade")
          ?.material.join(" ") ?? "";
      if (now.kind === "after") {
        expect(drawn, id).toEqual({ title: "지나온 대운", years: null, calmerNextYear: null });
        continue;
      }
      expect(drawn.years, id).toEqual([now.decade.startYear, now.decade.startYear + 9]);
      expect(drawn.title, id).toBe(now.kind === "now" ? "지금의 대운" : "곧 시작될 첫 대운");
      const next = now.kind === "now" ? now.next : null;
      const calmer =
        next !== null &&
        !SUPPORT.includes(now.decade.toneKey) &&
        SUPPORT.includes(next.toneKey) &&
        lifeStage(next.startAge) !== "elder";
      expect(drawn.calmerNextYear, id).toBe(calmer ? next?.startYear : null);
      expect(material.includes("다음 대운"), id).toBe(calmer);
      expect(material, id).toContain(TONE_BADGES[now.decade.toneKey]);
      if (calmer) seen.calmer += 1;
      else seen.notCalmer += 1;
    }
    expect(seen.calmer).toBeGreaterThan(0);
    expect(seen.notCalmer).toBeGreaterThan(0);
  });

  it("never shows a decade with its end year in cards, captions material or the deep teaser", () => {
    const range = /\d{4}\s*~\s*\d{4}|\d{4}년부터\s*\d{4}년까지/u;
    for (const concern of CONCERNS) {
      for (const { id, reading } of readings) {
        for (const card of buildCards(reading, concern)) {
          expect([...card.body, card.evidence, card.headline].join(" "), id).not.toMatch(range);
        }
        const board = buildStoryboard(reading, concern);
        for (const scene of board?.scenes ?? []) expect(scene.material.join(" "), id).not.toMatch(range);
        expect(buildBookPlan(reading, concern).deepTeaser, id).not.toMatch(range);
      }
    }
  });
});

// 기본편 분량: 고민 상태별 / 심화편 분량: 6장 형태별
const BASIC_TOTALS: Record<string, [number, number]> = {
  none: [1950, 2700],
  "kind-other": [1950, 2700],
  kind: [2750, 3800],
  "text-other": [3150, 4300],
  text: [3950, 5400],
};
function basicKey(concern: Concern): string {
  if (!concern) return "none";
  const other = concern.kind === "other" ? "-other" : "";
  return (concern.hasText ? "text" : "kind") + other;
}

describe("plain words for a general reader (5단계 피드백)", () => {
  it("labels windows relative to today: this month, then next, and the new year's first month", () => {
    expect(windowRelative(0, "2026-11-07", null)).toBe("이번 달");
    expect(windowRelative(1, "2026-12-07", "2026-11-07")).toBe("다음 달");
    expect(windowRelative(2, "2027-01-05", "2026-12-07")).toBe("새해 첫 달");
    expect(windowRelative(2, "2027-02-04", "2027-01-05")).toBe("그다음 달");
    const december = computeReading(
      {
        calendar: "solar",
        year: 1995,
        month: 3,
        day: 15,
        isLeapMonth: false,
        hour: 10,
        minute: 30,
        gender: "female",
      },
      "2026-12-20",
    );
    expect(windowFacts(december).map((w) => w.relative)).toEqual(["이번 달", "새해 첫 달", "그다음 달"]);
    for (const { id, reading } of readings) {
      const relatives = windowFacts(reading).map((w) => w.relative);
      expect(relatives[0], id).toBe("이번 달");
      expect(new Set(relatives).size, id).toBe(relatives.length);
    }
  });

  it("never writes '열 해' in any book plan text and lets every call say '10년' and the window dates", () => {
    for (const concern of CONCERNS) {
      for (const { id, reading } of readings) {
        const plan = buildBookPlan(reading, concern);
        const texts = [
          plan.deepTeaser,
          plan.contrast.title,
          plan.contrast.missingLine ?? "",
          plan.newDecade.title,
          ...plan.offers,
          ...plan.chapters.flatMap((c) => [c.title, c.focus ?? "", ...c.materials, ...c.guide]),
        ];
        for (const text of texts) expect(text, id).not.toMatch(DECADE_WORD);
        for (const call of plan.calls) {
          expect(call.allowedNumbers, id).toContain(10);
          for (const w of windowFacts(reading)) {
            expect(call.allowedNumbers, id).toContain(Number(w.startDate.slice(5, 7)));
            expect(call.allowedNumbers, id).toContain(Number(w.startDate.slice(8, 10)));
          }
        }
      }
    }
  });
});

describe("book plan over every golden input", () => {
  it.each(CONCERNS.map((concern) => [label(concern), concern] as const))("고민 %s", (_label, concern) => {
    for (const { id, reading } of readings) {
      const plan = buildBookPlan(reading, concern);
      const ids = plan.chapters.map((c) => c.id);
      const has = (chapter: ChapterId) => ids.includes(chapter);

      expect(totalLength(plan.chapters, "basic"), id).toEqual(BASIC_TOTALS[basicKey(concern)]);
      expect(totalLength(plan.chapters, "deep"), id).toEqual(
        plan.contrast.mode === "both" ? [4000, 5400] : [3800, 5200],
      );
      expect(has("question"), id).toBe(concern?.hasText === true);
      expect(has("theme"), id).toBe(concern !== null && concern.kind !== "other");
      expect(plan.focusAxes.length > 0, id).toBe(!has("theme"));
      expect(plan.focusAxes.length, id).toBeLessThanOrEqual(2);

      // 호출: 기본편 1~2번 + 심화편 2번, 장은 모두 어느 호출에 속하고 호출 분량은 장의 합
      const basicCalls = has("question") || has("theme") ? 2 : 1;
      expect(
        plan.calls.map((c) => c.call),
        id,
      ).toEqual(Array.from({ length: basicCalls + 2 }, (_, i) => i + 1));
      for (const call of plan.calls) {
        const inCall = plan.chapters.filter((c) => c.call === call.call);
        expect(inCall.length, id).toBeGreaterThan(0);
        expect(new Set(inCall.map((c) => c.part)).size, id).toBe(1);
        expect(call.sendsConcernText, id).toBe(call.part === "basic" && concern?.hasText === true);
        expect(call.allowedNumbers, id).toContain(10);
        expect(call.allowedNumbers, id).toContain(reading.luck.annualYear);
      }
      if (has("question")) expect(plan.calls[0]?.chapters, id).toEqual(["intro", "question"]);
      expect(
        plan.chapters.filter((c) => c.floor > c.length[0]),
        id,
      ).toEqual([]);
      for (const chapter of plan.chapters.filter((c) => c.id === "question" || c.id === "theme")) {
        expect(chapter.safety.includes("money"), id).toBe(concern?.kind === "money");
      }
      if (!concern) expect(plan.offers.join(" "), id).toContain("1장");
    }
  });

  it("picks the full hardship and peace decades for chapter 6 and allows their numbers", () => {
    const modes = new Set<string>();
    for (const { id, reading } of readings) {
      const plan = buildBookPlan(reading);
      const { contrast } = plan;
      modes.add(contrast.mode);
      expect(contrast.hardship !== null, id).toBe(reading.cast?.hardship != null);
      expect(contrast.peace !== null, id).toBe(reading.cast?.peace != null);
      const call = plan.calls.find((c) => c.chapters.includes("contrast-times"));
      for (const decade of [contrast.hardship, contrast.peace]) {
        if (!decade) continue;
        expect(["burden", "lean_burden", "support", "lean_support"], id).toContain(decade.toneKey);
        for (const n of [decade.startYear, decade.endYear, decade.startAge, decade.endAge]) {
          expect(call?.allowedNumbers, id).toContain(n);
        }
      }
      if (contrast.hardship) expect(toneGroupOfKey(contrast.hardship.toneKey), id).toBe("burden");
      if (contrast.peace) expect(toneGroupOfKey(contrast.peace.toneKey), id).toBe("support");
      expect(contrast.missingLine ?? "", id).not.toContain("지금까지");
      if (contrast.missingLine) expect(sentenceProblems(contrast.missingLine), id).toEqual([]);
    }
    expect(modes).toContain("both");
    expect(modes).toContain("hardship-only");
    expect(modes).toContain("neither");
  });

  it("plans chapter 7 as a stance, three or four turning years and three segments", () => {
    const modes = new Set<string>();
    for (const { id, reading } of readings) {
      const plan = buildBookPlan(reading);
      const fresh = plan.newDecade;
      modes.add(fresh.mode);
      expect(fresh.mode === "remaining", id).toBe(reading.luck.newDecade === null);
      expect(fresh.years, id).toHaveLength(10);
      for (const year of fresh.years) {
        expect(
          reading.luck.annualOutlook.some((row) => row.year === year),
          id,
        ).toBe(true);
      }
      expect(fresh.keyYears.length, id).toBeGreaterThanOrEqual(3);
      expect(fresh.keyYears.length, id).toBeLessThanOrEqual(4);
      const call = plan.calls.find((c) => c.chapters.includes("new-decade"));
      // 재료가 보여 주는 새 대운 연도 범위(시작~끝 날짜의 연도)는 그 호출의 허용 숫자다
      if (fresh.decade) {
        expect(call?.allowedNumbers, id).toContain(fresh.decade.startYear);
        expect(call?.allowedNumbers, id).toContain(fresh.decade.endYear);
      }
      for (const year of fresh.keyYears) {
        expect(fresh.years, id).toContain(year);
        expect(call?.allowedNumbers, id).toContain(year);
      }
      expect(
        fresh.segments.map((s) => [s.from, s.to]),
        id,
      ).toEqual([
        [fresh.years[0], fresh.years[2]],
        [fresh.years[3], fresh.years[6]],
        [fresh.years[7], fresh.years[9]],
      ]);
      expect(ruleProblems(plan.deepTeaser), id).toEqual([]);
      expect(sentenceProblems(plan.deepTeaser), id).toEqual([]);
    }
    expect([...modes].sort()).toEqual(["fresh", "next", "remaining"]);
  });

  it("tells chapter 6 to frame past childhood decades as environment and elder decades gently", () => {
    const seen = new Set<string>();
    for (const { id, reading } of readings) {
      const plan = buildBookPlan(reading);
      const guide = plan.chapters.find((c) => c.id === "contrast-times")?.guide.join(" ") ?? "";
      for (const decade of [plan.contrast.hardship, plan.contrast.peace]) {
        if (!decade) continue;
        expect(decade.lifeStage, id).toBe(lifeStage(decade.startAge));
        if (decade.when === "now") continue;
        if (decade.lifeStage === "childhood") {
          seen.add("childhood");
          expect(guide, id).toContain("어린 시절의 환경·배경");
          expect(guide, id).toContain("버텨 낸 일");
        }
        if (decade.lifeStage === "elder") {
          seen.add("elder");
          expect(guide, id).toContain("수명을 가정하지 않고");
        }
      }
      const staged = [plan.contrast.hardship, plan.contrast.peace].filter((d) => d && d.when !== "now");
      if (staged.every((d) => d?.lifeStage === "adult")) expect(guide, id).toBe("");
      // 권유 문장에는 어른 시절 대운만 내세운다
      for (const decade of [plan.contrast.hardship, plan.contrast.peace]) {
        if (decade && decade.lifeStage !== "adult") {
          expect(plan.deepTeaser, id).not.toContain(`${decade.startYear}년부터의 10년`);
        }
      }
    }
    expect([...seen].sort()).toEqual(["childhood", "elder"]);
  });

  it("gives chapters that share a decade distinct focuses, and none when nothing is shared", () => {
    let shared = 0;
    for (const concern of [null, { kind: "money" as const, hasText: true }]) {
      for (const { id, reading } of readings) {
        const plan = buildBookPlan(reading, concern);
        const focus = (chapter: ChapterId) => plan.chapters.find((c) => c.id === chapter)?.focus ?? null;
        const now = reading.luck.currentDecade?.transitionDate;
        const freshIsNow = plan.newDecade.mode === "fresh";
        const contrastKeys = [plan.contrast.hardship, plan.contrast.peace]
          .concat(plan.contrast.mode !== "both" ? [plan.contrast.current] : [])
          .flatMap((d) => (d ? [d.transitionDate] : []));
        if (freshIsNow && now && contrastKeys.includes(now)) {
          shared += 1;
          expect(focus("contrast-times"), id).toBe(CHAPTER_FOCUS["contrast-times"]);
          expect(focus("new-decade"), id).toBe(CHAPTER_FOCUS["new-decade"]);
          if (concern) expect(focus("question"), id).toBe(CHAPTER_FOCUS.question);
        }
        const focuses = plan.chapters.flatMap((c) => (c.focus ? [c.focus] : []));
        expect(new Set(focuses).size, id).toBe(focuses.length);
        for (const chapter of ["intro", "months", "years", "contrast-life", "classics", "ritual"] as const) {
          expect(focus(chapter), id).toBeNull();
        }
        if (!concern && !contrastKeys.includes(plan.newDecade.decade?.transitionDate ?? "-")) {
          expect(focuses, id).toEqual([]);
        }
      }
    }
    expect(shared).toBeGreaterThan(0);
  });
});

// 6단계 리뷰 C1·C2·C3: '좋은 기운'·'무거운 짐'·'나를 돕는 기운'이 서로 어긋나지 않고, 기운 장면이 사람마다 갈린다.
describe("good element, burden and companions are coherent and person-specific (6단계 리뷰)", () => {
  const WANTED = { force: "적천수 억부", season: "궁통보감 조후", structure: "자평진전 격국" } as const;

  it("keeps the selection rule and states each element's lens facts exactly as computed", () => {
    let avoided = 0;
    for (const { id, reading } of readings) {
      const facts = goodFacts(reading);
      const { synthesis, force } = reading.story;
      // 선정 규칙은 그대로(02b 정답 대조): 좋은 기운 = cast.meeting
      expect(facts.primary, id).toBe(reading.cast?.meeting);
      expect(facts.stances[0]?.element, id).toBe(facts.primary);
      for (const stance of facts.stances) {
        for (const lens of LENS_ORDER)
          expect(stance.wantedBy.includes(lens), `${id}/${stance.element}/${lens}`).toBe(
            synthesis.wanted[WANTED[lens]].includes(stance.element),
          );
        const isAvoided = [force.roles.기신.element, force.roles.구신.element].includes(stance.element);
        expect(stance.avoidedByForce, id).toBe(isAvoided);
        // 힘의 균형이 찾는 기운과 덜어 낼 기운은 겹치지 않는다
        if (stance.avoidedByForce) expect(stance.wantedBy, id).not.toContain("force");
      }
      if (facts.primaryAvoided) {
        avoided += 1;
        // 좋은 기운을 힘의 균형이 덜어 낼 때는 늘 부딪힘(conflict)이고, 상황에 따라 돕는 기운이 함께 있다
        expect(reading.story.crossing.kind, id).toBe("conflict");
        expect(facts.secondary, id).not.toBeNull();
      }
    }
    // 정답 데이터에 실제로 있는 경우(리뷰 집계 약 13%)
    expect(avoided).toBeGreaterThan(100);
  });

  it("never lets a scene call the same element only heavy and only helpful", () => {
    const seen = { same: 0, secondary: 0, heavy: 0 };
    for (const { id, reading } of readings) {
      const board = buildStoryboard(reading, { kind: "money", hasText: false });
      const cast = reading.cast;
      if (!board || !cast) continue;
      const facts = goodFacts(reading);
      const text = (sceneId: string) => board.scenes.find((s) => s.id === sceneId)?.material.join("\n") ?? "";
      const burden = text("burden");
      const meeting = text("meeting");
      const same = cast.burden === facts.primary;
      const secondary = !same && cast.burden === facts.secondary;
      // '무겁기만 하다'는 말은 그 기운이 어느 쪽으로도 돕지 않을 때만
      const { roles } = reading.story.force;
      const heavyRole = roles.기신.element === cast.burden || roles.구신.element === cast.burden;
      expect(burden.includes(BURDEN_HEAVY), id).toBe(!same && !secondary && heavyRole);
      if (same) {
        seen.same += 1;
        expect(burden, id).toContain("아직은 무겁게 느껴지는");
        expect(meeting, id).toContain("나를 세우는 힘이 된다");
        expect(board.meanings.burdenIsMeeting, id).toBe(true);
      } else {
        expect(burden, id).not.toContain("아직은 무겁게 느껴지는");
        expect(meeting, id).not.toContain("나를 세우는 힘이 된다");
      }
      if (secondary) {
        seen.secondary += 1;
        expect(burden, id).toContain("나를 돕는 기운이기도 해요");
        expect(meeting, id).toContain("앞의 무거운 짐 장면과 같은 기운");
      }
      if (burden.includes(BURDEN_HEAVY)) seen.heavy += 1;
      // 좋은 기운을 힘의 균형이 덜어 낼 때 영상도 '많을수록 좋다'고 하지 않는다
      expect(meeting.includes("알맞게 채우는 쪽"), id).toBe(facts.primaryAvoided);
    }
    expect(seen.same).toBeGreaterThan(500);
    expect(seen.secondary).toBeGreaterThan(0);
    expect(seen.heavy).toBeGreaterThan(0);
  });

  it("gives the nature and burden scenes facts that differ between people", () => {
    const natures = new Set<string>();
    const burdens = new Set<string>();
    for (const { id, reading } of readings) {
      const board = buildStoryboard(reading, null);
      if (!board) continue;
      const nature = board.scenes.find((s) => s.id === "nature")?.material.join("\n") ?? "";
      const burden = board.scenes.find((s) => s.id === "burden")?.material.join("\n") ?? "";
      // 이 사주에 실제로 몇 개 있는지, 힘의 균형 판정 — 숫자 없이(자막 재료)
      expect(nature, id).toContain(`힘의 균형: ${VERDICT_SHORT[reading.story.force.verdict]}`);
      expect(nature, id).toMatch(/이 사주(?: 겉에는 없어요|에 (?:하나|둘|셋|넷|다섯|여섯|일곱|여덟))/u);
      expect(burden, id).toMatch(/힘의 균형으로 보면: /u);
      expect(nature, id).not.toContain("예:");
      natures.add(
        nature
          .split("\n")
          .filter((l) => !l.startsWith("타고난 기질"))
          .join("\n"),
      );
      burdens.add(burden);
    }
    // 배역(비겁·인성 / 관성)은 같아도 재료는 사람마다 갈린다
    expect(natures.size).toBeGreaterThan(200);
    expect(burdens.size).toBeGreaterThan(100);
  });

  it("swaps a repeated door word for the flow word on the second door only", () => {
    expect(doorActions(["mixed", "mixed", "mixed"])).toEqual([
      TONE_ACTIONS.mixed,
      TONE_MONTH_WORDS.mixed,
      TONE_ACTIONS.mixed,
    ]);
    expect(doorActions(["support", "even"])).toEqual([TONE_ACTIONS.support, TONE_ACTIONS.even]);
    for (const word of Object.values(TONE_MONTH_WORDS)) expect([...word].length).toBeLessThanOrEqual(8);
  });
});

describe("help card person line", () => {
  it("always describes what kind of person carries the helping element", async () => {
    const { buildStoryboard, ELEMENT_PERSON } = await import("../src/index.ts");
    const { goldenReadings } = await import("./content-helpers.ts");
    for (const { id, reading } of goldenReadings().slice(0, 400)) {
      const board = buildStoryboard(reading, null);
      if (!board) continue;
      expect(board.helpCard, id).not.toBeNull();
      expect(board.helpCard?.person, id).toBe(ELEMENT_PERSON[board.helpCard?.element ?? "목"]);
      const meeting = board.scenes.find((s) => s.id === "meeting");
      expect(meeting?.material.join("\n"), id).toContain("도와주는 사람:");
    }
  });
});
