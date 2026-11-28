import { elementWord, toneGroupOfKey } from "@paseo/saju-core";
import { describe, expect, it } from "vitest";
import { buildBookPlan, type ChapterId, totalLength } from "../src/book-plan.ts";
import { buildCards } from "../src/cards.ts";
import type { Concern } from "../src/concern.ts";
import { goodElement, windowFacts } from "../src/facts.ts";
import {
  buildStoryboard,
  CAPTION_LINE_CHARS,
  CAPTION_SCENE_MAX_CHARS,
  VIDEO_MAX_SECONDS,
  VIDEO_TARGET_SECONDS,
} from "../src/storyboard.ts";
import {
  CONCERNS,
  goldenReadings,
  HAN,
  particleProblems,
  ruleProblems,
  sentenceProblems,
} from "./content-helpers";

const readings = goldenReadings();
const label = (concern: Concern) =>
  concern ? `${concern.kind}${concern.hasText ? "" : " (종류만)"}` : "없음";

describe("storyboard over every golden input", () => {
  it.each(CONCERNS.map((concern) => [label(concern), concern] as const))("고민 %s", (_label, concern) => {
    for (const { id, reading } of readings) {
      const board = buildStoryboard(reading, concern);
      expect(board, id).not.toBeNull();
      if (!board) continue;
      const ids = board.scenes.map((s) => s.id);

      // 길이: 장면 + 전환 ≤ 60초(목표 58초)
      expect(board.totalSeconds, id).toBeLessThanOrEqual(VIDEO_MAX_SECONDS);
      expect(board.totalSeconds, id).toBeLessThanOrEqual(VIDEO_TARGET_SECONDS);
      // 첫 3초 훅, 맺음은 마지막, 장면 id는 한 번씩
      expect(ids[0], id).toBe("hook");
      expect(board.scenes[0]?.seconds, id).toBeLessThanOrEqual(3);
      expect(ids.at(-1), id).toBe("ritual");
      expect(new Set(ids).size, id).toBe(ids.length);
      // 고민 장면은 무거운 짐 바로 뒤, 고민이 없으면 평안한 들판
      if (concern) {
        expect(ids.indexOf("concern"), id).toBe(ids.indexOf("burden") + 1);
        expect(ids, id).not.toContain("meadow");
      } else {
        expect(ids, id).not.toContain("concern");
        expect(ids, id).toContain("meadow");
      }
      // 세 문 장면 = 세 절기 수
      const windows = windowFacts(reading);
      const doors = board.scenes.find((s) => s.id === "doors");
      if (windows.length === 0) expect(doors, id).toBeUndefined();
      else expect(doors?.caption.mustInclude, id).toEqual(windows.map((w) => w.name));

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
        // 재료: 한자 0자, 숫자는 자막 허용 연도(네 자리)만, 도움 카드의 달은 넣지 않음
        const material = scene.material.join("\n");
        expect(material, where).not.toMatch(HAN);
        expect(particleProblems(material), where).toEqual([]);
        for (const run of material.match(/\d+/g) ?? []) {
          expect(run, where).toMatch(/^\d{4}$/);
          expect(board.captionYears, where).toContain(Number(run));
        }
        if (board.helpCard) expect(material, where).not.toContain(board.helpCard.months);
        // P11: 공유되는 영상의 자막 재료에는 고민 글을 쓰지 않는다(종류만).
        expect(material, where).not.toMatch(/고민 글|요지/);
      }
      expect(board.scenes[0]?.caption.lines, id).toEqual([1, 1]);
      expect(board.scenes[0]?.caption.maxChars, id).toBeLessThanOrEqual(CAPTION_LINE_CHARS[1]);

      // 만나는 기운 = 카드 3의 좋은 기운 = 도움 카드 오행
      const good = goodElement(reading);
      expect(board.helpCard?.element, id).toBe(good.primary);
      const meeting = board.scenes.find((s) => s.id === "meeting");
      expect(meeting?.caption.mustInclude, id).toEqual([elementWord(good.primary)]);
      expect(buildCards(reading, concern)[2]?.body.join(" "), id).toContain(
        `보태면 좋은 기운은 ${elementWord(good.primary)}`,
      );
    }
  });

  it("allows only this year, the current or first decade, and the hardship and peace decades as caption years", () => {
    for (const { id, reading } of readings) {
      const board = buildStoryboard(reading);
      const { cast } = reading;
      const expected = new Set([Number(reading.story.referenceDate.slice(0, 4))]);
      const current = reading.luck.currentDecade ?? reading.luck.nextDecade;
      if (current) {
        expected.add(Number(current.transitionDate.slice(0, 4))).add(Number(current.endDate.slice(0, 4)));
      }
      for (const d of [cast?.hardship, cast?.peace]) if (d) expected.add(d.startYear).add(d.endYear);
      expect(board?.captionYears, id).toEqual([...expected].sort((a, b) => a - b));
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
});
