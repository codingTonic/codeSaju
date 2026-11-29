import { describe, expect, it } from "vitest";
import {
  CATEGORY_WORDS,
  CLASSIC_WORDS,
  CROSSING_WORDS,
  DAY_STEM_GLOSS,
  LUCK_SIDE_WORDS,
  luckSides,
  plainClimate,
  plainLuck,
  plainReview,
  plainStructureNotes,
  plainStructureVerdict,
  READING_WORDS,
  ROLE_WORDS,
  STAR_GLOSS,
  STRUCTURE_GLOSS,
  starGlosses,
  structureGloss,
  TEN_GOD_WORDS,
  tieLine,
  VERDICT_WORDS,
} from "../src/plain.ts";
import { goldenReadings, HAN } from "./content-helpers";

const readings = goldenReadings();
/** 재료에 새면 안 되는 이름표(W10)와 합·충 이름 끝 글자(W09) */
const LABELS =
  /원국|용신|희신|기신|구신|한신|억부|조후|격국|지장간|신강|신약|십신|천간|지지|월령|파격|성격 조건/u;
const PAIR_NAME = /[갑을병정무기경신임계자축인묘진사오미유술해]{2}(?:합|충|형|파)/u;

function problems(text: string): string[] {
  const found: string[] = [];
  if (HAN.test(text)) found.push(`han: ${text}`);
  if (LABELS.test(text)) found.push(`label: ${text}`);
  if (PAIR_NAME.test(text)) found.push(`pair-name: ${text}`);
  return found;
}

describe("plain words for AI material", () => {
  it("keeps the fixed word tables free of hanja and chart labels", () => {
    const tables = [
      CATEGORY_WORDS,
      CLASSIC_WORDS,
      CROSSING_WORDS,
      READING_WORDS,
      ROLE_WORDS,
      TEN_GOD_WORDS,
      VERDICT_WORDS,
      DAY_STEM_GLOSS,
      STRUCTURE_GLOSS,
      STAR_GLOSS,
      ...Object.values(LUCK_SIDE_WORDS),
    ];
    for (const table of tables) {
      for (const text of Object.values(table)) {
        // 고전 이름의 괄호 안 렌즈 이름만 허용(이름표 아님)
        expect(problems(text.replace(/^(적천수|궁통보감|자평진전)/u, ""))).toEqual([]);
      }
    }
  });

  it("turns every decade, year and month of every golden reading into plain words", () => {
    for (const { id, reading } of readings) {
      const { story, luck, chart } = reading;
      const pillars = [
        ...story.decades.map((d) => d.ganZhi),
        ...luck.annualOutlook.slice(0, 2).map((r) => r.ganZhi),
        ...chart.monthly.slice(0, 3).map((m) => m.ganzhi),
      ];
      for (const ganZhi of pillars) {
        const plain = plainLuck(reading, ganZhi);
        const text = [
          plain.tone,
          plain.readings,
          ...plain.sides.support,
          ...plain.sides.burden,
          plain.climate ?? "",
          plain.tie ?? "",
          ...plain.ties,
        ].join("\n");
        expect(problems(text), `${id}/${ganZhi}`).toEqual([]);
        // P21: 재료 말에 '겉기운·속기운'·'위 글자·아래 글자'가 없다
        expect(text, `${id}/${ganZhi}`).not.toMatch(/겉기운|속기운|위\s?글자|아래\s?글자/u);
      }
      const structure = [
        plainStructureVerdict(story.structure.verdict) ?? "",
        ...plainStructureNotes(story.structure.notes),
        ...plainReview(story.force.review),
      ].join("\n");
      expect(problems(structure), id).toEqual([]);
      expect(plainStructureVerdict(story.structure.verdict), id).not.toBeNull();
      expect(plainStructureNotes(story.structure.notes).length, id).toBe(story.structure.notes.length);
      expect(plainReview(story.force.review).length, id).toBe(story.force.review.length);
    }
  });

  it("maps every engine climate phrase and drops an empty one", () => {
    expect(plainClimate("")).toBeNull();
    expect(plainClimate("찬 원국을 덥히는 운")).toBe("차가운 바탕을 덥혀 주는 흐름");
    for (const { reading } of readings.slice(0, 300)) {
      for (const d of reading.story.decades) {
        if (d.climate !== "") expect(plainClimate(d.climate), d.climate).not.toBeNull();
      }
    }
  });

  it("describes ties by meaning, merging the stem and branch relations of one seat", () => {
    const sample = readings.find(({ reading }) => reading.story.decades.some((d) => d.relations.length >= 2));
    expect(sample).toBeDefined();
    if (!sample) return;
    const decade = sample.reading.story.decades.find((d) => d.relations.length >= 2);
    const ties = plainLuck(sample.reading, decade?.ganZhi ?? "");
    expect(ties.ties.length).toBeGreaterThan(0);
    for (const tie of ties.ties) expect(tie).toMatch(/관계$/u);
  });
});

describe("luck sides, tie meanings and glosses (P21)", () => {
  it("names what supports and what weighs by life area, from the pillar's roles", () => {
    // 병화 일간: 甲(나무) = 인성, 申(쇠) = 재성
    expect(luckSides("화", "甲申", ["용신", "기신"])).toEqual({
      support: [LUCK_SIDE_WORDS.인성.support],
      burden: [LUCK_SIDE_WORDS.재성.burden],
    });
    // 같은 쪽·같은 무리면 한 번만, 한신은 말하지 않음
    expect(luckSides("화", "庚申", ["희신", "용신"])).toEqual({
      support: [LUCK_SIDE_WORDS.재성.support],
      burden: [],
    });
    expect(luckSides("화", "甲申", ["한신", "한신"])).toEqual({ support: [], burden: [] });
  });

  it("fixes one meaning per tie, clash first, and drops 형·파·해 and seats", () => {
    expect(tieLine([])).toBeNull();
    expect(tieLine([{ name: "자축합", with: "month" }])).toMatch(/^사람이나 일과 단단히 엮이기 쉬운 때/u);
    expect(
      tieLine([
        { name: "자축합", with: "year" },
        { name: "자오충", with: "month" },
      ]),
    ).toBe("계획이나 일정이 흔들리기 쉬운 때");
    expect(
      tieLine([
        { name: "인사형(해 겸함)", with: "day" },
        { name: "자유파", with: "time" },
      ]),
    ).toBeNull();
    expect(tieLine([{ name: "신자진삼합", with: "chart" }])).toMatch(/엮이기/u);
  });

  it("has a gloss for every day stem, structure name and star in the golden readings", () => {
    for (const { id, reading } of readings) {
      const { dayMaster, structure, encyclopedia } = reading.story;
      expect(DAY_STEM_GLOSS[dayMaster.stemKo], id).toBeTruthy();
      expect(structureGloss(structure.name), `${id} ${structure.name}`).not.toBeNull();
      const names = encyclopedia.stars.map((s) => s.name);
      expect(starGlosses(names).length, id).toBe(new Set(names).size);
    }
  });
});
