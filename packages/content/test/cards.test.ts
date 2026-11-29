import { elementWord, type ForceVerdict } from "@paseo/saju-core";
import { describe, expect, it } from "vitest";
import { buildCards, CARD_COUNT } from "../src/cards.ts";
import { CONCERN_KINDS } from "../src/concern.ts";
import { goodElement, nowDecade, referenceYear, windowFacts } from "../src/facts.ts";
import { buildNotices } from "../src/notices.ts";
import { DIRECTIONS, TEMPERAMENTS } from "../src/temperament.ts";
import { DECADE_GLOSS, elementMeaning, monthDay, TONE_BADGES, TONE_WORDS } from "../src/words.ts";
import {
  CONCERNS,
  DECADE_WORD,
  goldenReadings,
  KIND_FORBIDDEN,
  particleProblems,
  ruleProblems,
  sentenceProblems,
} from "./content-helpers";

// 정답 입력 전체(시간 모름·음력·윤달·첫 대운 전·대운이 끝난 고령 포함) × 고민 상태 11가지.
const readings = goldenReadings();

describe("card templates", () => {
  it("has 20 temperament lines and 15 direction templates that pass the writing rules", () => {
    const temperaments = Object.values(TEMPERAMENTS).flat();
    expect(temperaments).toHaveLength(20);
    expect(new Set(temperaments).size).toBe(20);
    for (const line of temperaments) {
      expect(ruleProblems(line), line).toEqual([]);
      expect(sentenceProblems(line), line).toEqual([]);
    }
    let directions = 0;
    for (const kind of CONCERN_KINDS) {
      for (const direction of Object.values(DIRECTIONS[kind])) {
        directions += 1;
        expect(ruleProblems(direction.headline + direction.line), direction.line).toEqual([]);
        expect(sentenceProblems(direction.line), direction.line).toEqual([]);
        expect(direction.line, kind).not.toMatch(KIND_FORBIDDEN[kind] ?? /$^/);
      }
    }
    expect(directions).toBe(15);
    for (const text of [...Object.values(TONE_WORDS), ...Object.values(TONE_BADGES)]) {
      expect(ruleProblems(text), text).toEqual([]);
    }
  });
});

describe("cards over every golden input", () => {
  it.each(
    CONCERNS.map(
      (concern) =>
        [concern ? `${concern.kind}${concern.hasText ? "" : " (종류만)"}` : "없음", concern] as const,
    ),
  )("고민 %s", (_label, concern) => {
    for (const { id, reading } of readings) {
      const cards = buildCards(reading, concern);
      expect(cards, id).toHaveLength(CARD_COUNT);
      expect(
        cards.map((c) => c.key),
        id,
      ).toEqual(["character", "elements", concern ? "direction" : "balance", "decade", "months"]);
      for (const card of cards) {
        const where = `${id}/${card.key}`;
        const text = [
          card.title,
          card.headline,
          ...card.body,
          ...card.badges.flatMap((b) => [b.label, b.text]),
          ...card.notes,
          ...card.terms.flatMap((t) => [t.term, t.meaning]),
          card.evidence,
        ].join("\n");
        expect(ruleProblems(text), where).toEqual([]);
        // 일반 독자가 몰랐던 '열 해'는 어떤 칸에도 없다(5단계 피드백 — 10년으로)
        expect(text, where).not.toMatch(DECADE_WORD);
        expect(text, where).not.toContain("열 해");
        expect(card.body.length, where).toBeGreaterThan(0);
        for (const sentence of [...card.body, ...card.notes]) {
          expect(sentenceProblems(sentence), where).toEqual([]);
        }
      }

      // 카드 3의 좋은 기운 = 영상의 나를 돕는 기운(cast.meeting)
      const third = cards[2];
      const good = goodElement(reading);
      expect(good.primary, id).toBe(reading.cast?.meeting);
      expect(third?.body.join(" "), id).toContain(`보태면 좋은 기운은 ${elementWord(good.primary)}`);
      const conflicted =
        reading.story.crossing.kind === "conflict" || reading.story.crossing.kind === "apart";
      if (!conflicted) expect(good.secondary, id).toBeNull();
      if (good.secondary) {
        expect(good.secondary, id).not.toBe(good.primary);
        expect(third?.body.join(" "), id).toContain(`상황에 따라 ${elementWord(good.secondary)} 기운도`);
      }
    }
  });

  it("card 1 picks one of 20 temperaments by day stem and strength, and notes unknown time", () => {
    for (const { id, reading } of readings) {
      const [character] = buildCards(reading);
      const pair = TEMPERAMENTS[reading.story.dayMaster.stemKo as keyof typeof TEMPERAMENTS];
      expect(character?.body, id).toContain(pair[reading.luck.summaryPick.strong ? 0 : 1]);
      expect(
        character?.notes.some((n) => n.includes("시각의 두 글자(시주)는 빼고")),
        id,
      ).toBe(!reading.chart.timeKnown);
    }
  });

  it("card 2 uses surface counts for text and graph, including hidden-only and empty elements", () => {
    for (const { id, reading } of readings) {
      const elements = buildCards(reading)[1];
      const body = elements?.body.join(" ") ?? "";
      const counts = reading.chart.elementCounts;
      const max = Math.max(...Object.values(counts));
      for (const [element, count] of Object.entries(counts) as [keyof typeof counts, number][]) {
        const word = elementWord(element);
        if (count === max) expect(elements?.headline, id).toContain(word);
        else expect(elements?.headline, id).not.toContain(word);
        if (count > 0) {
          expect(body, id).not.toContain(`${word} 기운은`);
          expect(body.includes(`${word}·`) || body.includes(`·${word}`), id).toBe(false);
        } else if (reading.story.force.absentElements.includes(element)) {
          expect(body, id).toMatch(new RegExp(`${word}[^.]*비어 있어요`));
        } else {
          expect(body, id).toMatch(new RegExp(`${word}[^.]*글자 속에 숨어 있어요`));
        }
      }
      expect(elements?.notes.length ?? 0, id).toBe(reading.luck.elementCountsEstimated ? 1 : 0);
    }
  });

  it("card 3 without a concern follows the six-step verdict, with balanced words near the middle", () => {
    const balanced: ForceVerdict[] = ["중화에 가까운 신강", "중화에 가까운 신약"];
    for (const { id, reading } of readings) {
      const balance = buildCards(reading)[2];
      const middle = balanced.includes(reading.story.force.verdict);
      expect(balance?.headline.includes("비교적 고른"), id).toBe(middle);
    }
  });

  it("card 4 never shows a past start: before the first decade it names a future start, after the last none", () => {
    const kinds = new Set<string>();
    for (const { id, reading } of readings) {
      const decade = buildCards(reading)[3];
      const now = nowDecade(reading);
      kinds.add(now.kind);
      const text = decade?.body.join(" ") ?? "";
      if (now.kind === "first") {
        expect(now.decade.startYear, id).toBeGreaterThanOrEqual(referenceYear(reading));
        expect(text, id).toContain(`${now.decade.startYear}년`);
      } else if (now.kind === "after") {
        expect(text, id).not.toMatch(/\d{4}/);
      } else {
        expect(text, id).toContain(`${now.decade.startYear}년부터`);
        if (!now.next) expect(text, id).toContain("마지막 큰 흐름");
      }
    }
    expect([...kinds].sort()).toEqual(["after", "first", "now"]);
  });

  it("card 4 says '10년' and explains 대운 on the card", () => {
    for (const { id, reading } of readings) {
      const decade = buildCards(reading)[3];
      expect(decade?.title, id).toMatch(/10년 흐름$/u);
      expect(decade?.terms, id).toEqual([{ term: "대운", meaning: DECADE_GLOSS }]);
      expect(decade?.body.join(" "), id).toContain("10년");
      const now = nowDecade(reading);
      if (now.kind === "now") {
        expect(decade?.body[0], id).toBe(`${now.decade.startYear}년부터 이어지는 10년 흐름(대운)이에요.`);
        expect(decade?.evidence, id).toBe(`대운 ${now.decade.ganZhiKo} · ${now.decade.startYear}년부터 10년`);
      }
    }
  });

  it("card 5 leads every line with the start date and keeps the solar term in brackets", () => {
    for (const { id, reading } of readings) {
      const months = buildCards(reading)[4];
      const windows = windowFacts(reading);
      expect(months?.title, id).toBe("다가오는 세 달");
      expect(
        months?.badges.map((b) => b.text),
        id,
      ).toEqual(reading.luck.monthly.slice(0, 3).map((m) => TONE_BADGES[m.toneKey]));
      expect(
        months?.badges.map((b) => b.label),
        id,
      ).toEqual(windows.map((w) => `${monthDay(w.startDate)}부터 (${w.name})`));
      for (const badge of months?.badges ?? [])
        expect(badge.label, id).toMatch(/^\d{1,2}월 \d{1,2}일부터 \(/u);
      // 절기 이름은 괄호 속에만, 큰 글씨·본문은 날짜와 쉬운 말로
      const first = windows[0];
      if (first) expect(months?.headline, id).toBe(`${monthDay(first.startDate)}부터 세 달`);
      for (const text of [months?.headline ?? "", ...(months?.body ?? [])]) {
        for (const w of windows) expect(text, id).not.toContain(w.name);
      }
      expect(
        months?.terms.map((t) => t.term),
        id,
      ).toEqual(["절기"]);
    }
  });
});

describe("cards after the phase 6 review (U2·C10)", () => {
  it("card 1 names the character first with the day stem in brackets and carries the figure", () => {
    for (const { id, reading } of readings) {
      const [character] = buildCards(reading);
      const { cast, story } = reading;
      const dm = story.dayMaster;
      if (cast) {
        expect(character?.body[0], id).toMatch(
          new RegExp(
            `^${story.season.label}에 태어난 ${cast.character}\\(${dm.stemKo}${dm.element}\\)(이에요|예요)\\.$`,
            "u",
          ),
        );
        expect(character?.figure, id).toEqual({
          stemKo: cast.stemKo,
          element: cast.element,
          name: cast.character,
        });
      } else expect(character?.figure, id).toBeNull();
    }
  });

  it("card 3 adds the good element's life meaning, and card 4 puts the flow words in the headline", () => {
    for (const { id, reading } of readings) {
      const cards = buildCards(reading, { kind: "money", hasText: true });
      const good = goodElement(reading);
      const word = elementWord(good.primary);
      const meaning = elementMeaning(reading.story.dayMaster.element, good.primary).short;
      expect(cards[2]?.body, id).toContainEqual(
        expect.stringMatching(new RegExp(`^${word} 기운은 생활에서 ${meaning}`, "u")),
      );
      const now = nowDecade(reading);
      const decade = cards[3];
      if (now.kind !== "after") {
        expect(decade?.headline, id).toBe(TONE_WORDS[now.decade.toneKey]);
        expect(decade?.headline, id).not.toContain("대운");
        expect(decade?.evidence, id).toContain(now.decade.ganZhiKo);
      }
      for (const card of cards.slice(1)) expect(card.figure, id).toBeNull();
    }
  });
});

describe("result notices", () => {
  it("explain time correction, unknown time and uncertain pillars in plain 해요체", () => {
    const seen = new Set<string>();
    for (const { id, reading } of readings) {
      const notices = buildNotices(reading);
      for (const notice of notices) {
        seen.add(notice.id);
        expect(ruleProblems(notice.text.replace(/\d{4}년/g, "")), id).toEqual([]);
        expect(notice.text, id).not.toMatch(/시주를|지장간|열 해/u);
        expect(particleProblems(notice.text), id).toEqual([]);
        expect(sentenceProblems(notice.text), id).toEqual([]);
      }
      const ids = notices.map((n) => n.id);
      expect(ids.includes("time-unknown"), id).toBe(!reading.chart.timeKnown);
      expect(ids.includes("uncertain-pillars"), id).toBe(reading.luck.uncertainPillars.length > 0);
      expect(ids.includes("lmt"), id).toBe(reading.correction.reason === "lmt");
    }
    for (const required of ["dst", "meridian", "lmt", "ambiguous", "time-unknown", "uncertain-pillars"]) {
      expect(seen, required).toContain(required);
    }
  });
});
