// 배역 규칙: Rust 단위 테스트 기대값(fixtures/golden/cast-rust-cases.json)과 경계 사례.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { GOLDEN_DIR } from "@paseo/golden";
import { describe, expect, it } from "vitest";
import { monthlyFlows } from "../src/calendar/flows.ts";
import {
  allowedYears,
  buildCast,
  type Cast,
  type ConcernKind,
  FIFTEEN_SCENE_IDS,
  helperFor,
  kindScene,
  pickParticle,
  referenceYear,
  reportSceneIds,
  reportWindows,
  withWindows,
} from "../src/interpretation/index.ts";
import { build, goldenCases } from "./interpretation.helpers.ts";

type Json = Record<string, unknown>;
interface Expectation {
  path: string;
  equals: unknown;
}
interface CastCase {
  name: string;
  story?: Json;
  template?: Json & { dayMaster: Json };
  rows?: (Json & { stemKo: string; element: string })[];
  expect?: Expectation[];
  keys?: string[];
  isNone?: boolean;
}
interface YearsCase {
  name: string;
  storyRef?: string;
  story?: Json;
  referenceDate?: string;
  excerpts: unknown[];
  equals?: number[];
  contains?: number[];
  excludes?: number[];
}
interface WindowCase {
  name: string;
  dayGan: string;
  reference: string;
  firstItem?: Json & { boundary_start: Json; boundary_end: Json };
  secondReferenceDate?: string;
  items?: [string, string][];
  names?: string[];
  firstName?: string;
}
interface RustCases {
  cast: CastCase[];
  particle: { args: [string, string, string]; equals: string }[];
  allowedYears: YearsCase[];
  kindScenes: { order: ConcernKind[]; equals: string[]; sceneIds: { kind: ConcernKind; equals: string[] } };
  windows: WindowCase[];
  portEdges: {
    allowedYears: (YearsCase & { storyRef: string; referenceDate: string; equals: number[] })[];
    windows: { name: string; profile: { luck: { monthly_flow: Json[] } }; equals: string[] }[];
  };
}

const cases = JSON.parse(readFileSync(resolve(GOLDEN_DIR, "cast-rust-cases.json"), "utf8")) as RustCases;

function at(value: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((current, part) => {
    if (Array.isArray(current)) return current[Number(part)];
    return (current as Json | null | undefined)?.[part];
  }, value);
}

const storyNamed = (name: string): Json => {
  const story = cases.cast.find((item) => item.name === name)?.story;
  if (!story) throw new Error(`no story named ${name}`);
  return story;
};
const castOf = (story: unknown): Cast => {
  const cast = buildCast(story);
  if (!cast) throw new Error("expected a cast");
  return cast;
};

describe("cast (fable.rs)", () => {
  for (const item of cases.cast.filter((c) => c.story)) {
    it(item.name, () => {
      const cast = buildCast(item.story);
      if (item.isNone) {
        expect(cast).toBeNull();
        return;
      }
      expect(cast).not.toBeNull();
      for (const { path, equals } of item.expect ?? []) expect(at(cast, path), path).toEqual(equals);
      if (item.keys) expect(Object.keys(cast ?? {})).toEqual(item.keys);
    });
  }

  for (const item of cases.cast.filter((c) => c.rows)) {
    it(item.name, () => {
      for (const row of item.rows ?? []) {
        const story = structuredClone(item.template);
        if (!story) throw new Error("a row case needs a template");
        Object.assign(story.dayMaster, { stemKo: row.stemKo, element: row.element });
        const cast = castOf(story);
        expect(cast.character).toBe(row.character);
        expect(cast.companions).toEqual(row.companions);
        expect(cast.burden).toBe(row.burden);
      }
    });
  }

  it("고른 대운의 숫자가 정수가 아니면 다음 후보로 넘어가지 않고 null", () => {
    const story = structuredClone(storyNamed("the_cast_follows_the_table_and_the_element_cycle"));
    const decades = story.decades as Json[];
    Object.assign(decades[0] ?? {}, { startAge: 7.5 });
    Object.assign(decades[3] ?? {}, { ganZhiKo: "" });
    const cast = castOf(story);
    expect(cast.hardship).toBeNull();
    expect(cast.now).toBeNull();
    // peace도 지금 대운(정축)을 고른 뒤라, 지난 도움 대운(무인)으로 넘어가지 않는다
    expect(cast.peace).toBeNull();
    // 첫 대운의 나이를 못 읽으면 도우미도 없다
    expect(cast.helper).toBeNull();
  });

  it("만날 오행이 없으면 배역 없음", () => {
    const story = structuredClone(storyNamed("the_cast_follows_the_table_and_the_element_cycle"));
    Object.assign(story, { crossing: { agree: ["?"] }, force: {} });
    expect(buildCast(story)).toBeNull();
    expect(buildCast(null)).toBeNull();
  });

  it("windows는 비어 있지 않을 때만 맨 끝에 붙는다", () => {
    const cast = castOf(storyNamed("the_cast_follows_the_table_and_the_element_cycle"));
    expect(Object.keys(withWindows(cast, ["입동", "대설", "소한"])).at(-1)).toBe("windows");
    expect(withWindows(cast, ["입동"]).windows).toEqual(["입동"]);
    expect("windows" in withWindows(withWindows(cast, ["입동"]), [])).toBe(false);
  });
});

describe("helper", () => {
  it("해는 양력 연도 숫자로만 센다(결정 T6)", () => {
    expect(helperFor("토", 2000)).toEqual({
      element: "토",
      zodiac: ["소", "용", "양", "개"],
      years: [1988, 1991, 1994, 1997, 2000, 2003, 2006, 2009, 2012],
      months: "1·4·7·10월 무렵(계절이 바뀌는 달)",
    });
    expect(helperFor("수", 1984).years).toEqual([1972, 1983, 1984, 1995, 1996]);
  });

  it("정답 2,349건 모두 첫 대운에서 역산한 해가 양력 출생 연도와 같다", () => {
    for (const { input, chart } of goldenCases()) {
      if (!chart) continue;
      const [first] = build(input, chart).story.decades;
      if (!first) throw new Error(`${chart.id}: no decade`);
      expect(first.startYear - first.startAge + 1, chart.id).toBe(Number(chart.solarBirth.slice(0, 4)));
    }
  });
});

describe("particle (fable.rs)", () => {
  it.each(cases.particle)("$args → $equals", ({ args, equals }) => {
    expect(pickParticle(...args)).toBe(equals);
  });
});

describe("allowed_years (fable.rs)", () => {
  const check = (item: YearsCase, story: Json) => {
    const years = allowedYears(story, castOf(story), item.excerpts);
    if (item.equals) expect(years).toEqual(item.equals);
    for (const year of item.contains ?? []) expect(years).toContain(year);
    for (const year of item.excludes ?? []) expect(years).not.toContain(year);
  };

  for (const item of cases.allowedYears) {
    it(item.name, () => check(item, item.story ?? storyNamed(item.storyRef ?? "")));
  }
  for (const item of cases.portEdges.allowedYears) {
    it(`portEdges: ${item.name}`, () => {
      check(item, { ...storyNamed(item.storyRef), referenceDate: item.referenceDate });
    });
  }

  it("기준 연도는 앞 4바이트를 부호 있는 정수로 읽는다", () => {
    expect(referenceYear({ referenceDate: "2026-11-28" })).toBe(2026);
    expect(referenceYear({ referenceDate: "-202" })).toBe(-202);
    expect(referenceYear({ referenceDate: "20a6-11-28" })).toBeNull();
    expect(referenceYear({ referenceDate: 2026 })).toBeNull();
    expect(referenceYear({})).toBeNull();
  });
});

describe("scenes (report_fable.rs)", () => {
  it("kind_scene, scene_ids", () => {
    expect(cases.kindScenes.order.map(kindScene)).toEqual(cases.kindScenes.equals);
    expect(reportSceneIds(cases.kindScenes.sceneIds.kind)).toEqual(cases.kindScenes.sceneIds.equals);
    expect(FIFTEEN_SCENE_IDS).toHaveLength(8);
  });
});

describe("windows (report.rs)", () => {
  /** 원본 프로필의 월운 항목을 세 문이 읽는 모양으로 */
  const items = (flow: Json[]) =>
    flow.map((m) => ({ start: m.boundary_start, end: m.boundary_end, lens: m.lens }));

  for (const item of cases.portEdges.windows) {
    it(`portEdges: ${item.name}`, () => {
      expect(reportWindows(items(item.profile.luck.monthly_flow))).toEqual(item.equals);
    });
  }

  it("셋을 못 채우면 저장분을 버리고 다시 계산한 것을 거른다(셋보다 적을 수 있다)", () => {
    const month = (name: unknown, date: unknown, lens: unknown = {}) => ({
      start: { name, date },
      end: { date: "2027-01-05" },
      lens,
    });
    const stored = [month("입동", "2026-11-07"), month("대설", "2026-12-07")];
    const fresh = [
      month("대설", "2026-12-07"),
      month("소한", "2027-01-05", null),
      month("입춘", "2027-02-04"),
    ];
    expect(reportWindows(stored, () => fresh)).toEqual(["대설", "입춘"]);
    expect(reportWindows(stored, () => null)).toEqual([]);
    expect(reportWindows(null)).toEqual([]);
    // 달력에 없는 날짜와 렌즈가 객체가 아닌 칸은 건너뛴다
    expect(
      reportWindows([
        month("가", "2027-02-30"),
        month("나", "2027-02-04", []),
        month("다", "2027-02-04", "lens"),
        month("라", "2027-02-04"),
        month("마", "2027-03-06"),
        month("바", "2027-04-05"),
        month("사", "2027-05-06"),
      ]),
    ).toEqual(["라", "마", "바"]);
  });

  it("정답 차트의 월운 앞 세 칸이 세 문이다", () => {
    const sample = goldenCases().find((item) => item.chart);
    if (!sample?.chart) throw new Error("no golden chart");
    expect(build(sample.input, sample.chart).cast.windows).toEqual(["입동", "대설", "소한"]);
  });

  // 아래는 만세력층(src/calendar)의 월운 계산을 Rust 기대값과 대조한다.
  const flow = (item: WindowCase) => {
    const [year, month, day] = item.reference.split("-").map(Number);
    return monthlyFlows(item.dayGan, { year: year ?? 0, month: month ?? 0, day: day ?? 0 }).slice(0, 3);
  };
  const date = (boundary: { datetime: string }) => boundary.datetime.slice(0, 10);

  for (const item of cases.windows) {
    it(`${item.name} (${item.reference})`, () => {
      const months = flow(item);
      const [first, second] = months;
      if (!first || !second) throw new Error("monthly flow is empty");
      if (item.firstItem) {
        const want = item.firstItem;
        expect(first.ganzhi).toBe(want.gan_zhi);
        expect(first.ganzhiKo).toBe(want.gan_zhi_ko);
        expect(first.ganTenGod).toBe(want.stem_ten_god);
        expect(first.zhiTenGod).toBe(want.branch_main_ten_god);
        expect(first.start).toEqual({
          name: want.boundary_start.name,
          datetime: want.boundary_start.timestamp,
        });
        expect(first.end).toEqual({ name: want.boundary_end.name, datetime: want.boundary_end.timestamp });
        expect(`${date(first.start)} ~ ${date(first.end)}`).toBe(want.label);
      }
      // 다음 칸의 기준 = 이번 칸의 끝 절기 + 1초
      if (item.secondReferenceDate) expect(date(second.start)).toBe(item.secondReferenceDate);
      if (item.items) {
        expect(
          months.map((m) => [
            m.ganzhi,
            `${m.start.name} ${date(m.start)}부터 ${m.end.name} ${date(m.end)} 전까지`,
          ]),
        ).toEqual(item.items);
      }
      const names = reportWindows(
        months.map((m) => ({
          start: { name: m.start.name, date: date(m.start) },
          end: { date: date(m.end) },
          lens: {},
        })),
      );
      if (item.names) expect(names).toEqual(item.names);
      if (item.firstName) expect(names[0]).toBe(item.firstName);
    });
  }
});
