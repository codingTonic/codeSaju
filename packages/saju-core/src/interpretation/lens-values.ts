// 계산 대조표(15문항 claims 전용). 02 문서 10.4절. 값은 모두 Story의 같은 이름 필드에서 조립한다.
import type { Chart, Pillar } from "../types.ts";
import { relationNames, TONES } from "./luck-lens.ts";
import { natalOf } from "./natal.ts";
import { tenGodSeats } from "./skeleton.ts";
import { ELEMENTS, type Position, stemName, unique } from "./tables.ts";
import type { LuckLens, Story } from "./types.ts";

export type LensValues = Record<string, Record<string, string>>;

const EMPTY = "없음";
const ROLE_NAMES = ["용신", "희신", "기신", "구신", "한신"] as const;
/** 무리마다 대조표에 싣는 대운 수 */
const DECADES_PER_GROUP = 3;

const join = (items: readonly string[]) => unique(items).join("·") || EMPTY;
const byPosition = (prefix: string, values: { [P in Position]?: string }) =>
  Object.fromEntries(Object.entries(values).map(([position, value]) => [`${prefix}_${position}`, value]));

function decadeGroups(story: Story): Record<string, string> {
  const groups: Record<"burden" | "support", string[]> = { burden: [], support: [] };
  for (const decade of story.decades) {
    // 지난 대운은 뺀다(90세 뒤 대운은 지도에 이미 없다)
    if (decade.endDate < story.referenceDate) continue;
    const period = `${decade.startYear}~${decade.endYear}년 ${decade.ganZhiKo} 대운`;
    if (decade.toneKey === "burden" || decade.toneKey === "lean_burden") groups.burden.push(period);
    else if (decade.toneKey === "support" || decade.toneKey === "lean_support") groups.support.push(period);
  }
  return Object.fromEntries(
    Object.entries(groups).flatMap(([kind, periods]) =>
      periods.slice(0, DECADES_PER_GROUP).map((period, index) => [`${kind}_${index + 1}`, period]),
    ),
  );
}

/** 글이 인용할 수 있는 짧은 계산값. 값이 "없음"인 칸은 뺀다. */
export function lensValues(chart: Chart, story: Story): LensValues {
  const { skeleton, structure, season, force, encyclopedia, synthesis } = story;
  const seats = tenGodSeats(natalOf(chart));
  const agreed = ELEMENTS.filter((element) => synthesis.agree[element] !== undefined);
  const lenses: LensValues = {
    skeleton: {
      day_master: stemName(story.dayMaster.stem),
      month_ten_god: skeleton.monthTenGod,
      stem_ten_gods: join(seats.stems.map((seat) => seat.tenGod)),
      main_ten_gods: join(seats.mains.map((seat) => seat.tenGod)),
      hidden_only: join(skeleton.hiddenOnly),
      missing: join(skeleton.missing),
      spouse_star: skeleton.spouse.star,
      spouse_palace_ten_god: skeleton.spouse.palace_ten_god,
      ...byPosition("stage", skeleton.twelveStages),
    },
    structure: { name: structure.name, mode: structure.mode, verdict: structure.verdict },
    season: {
      season: season.label,
      primary: stemName(season.primaryStem),
      supporting: join(season.supporting.map(stemName)),
    },
    force: {
      verdict: force.verdict,
      side: force.side,
      deukryeong: force.deukryeong ? "득령" : "실령",
      deukji: force.deukji ? "득지" : "실지",
      deukse: force.deukse ? "득세" : "실세",
      ...Object.fromEntries(ROLE_NAMES.map((role) => [role, force.roles[role].category])),
      ...Object.fromEntries(ROLE_NAMES.map((role) => [`${role}_오행`, force.roles[role].element])),
    },
    encyclopedia: {
      stars: join(encyclopedia.stars.map((star) => star.name)),
      void: encyclopedia.void.branches,
      ...byPosition("nayin", encyclopedia.nayin),
    },
    relations: { names: join(story.relations.map((relation) => relation.name)) },
    synthesis: {
      agree: join(agreed),
      all_three: join(synthesis.allThree),
      ...Object.fromEntries(
        agreed.map((element) => [`agree_${element}`, (synthesis.agree[element] ?? []).join("·")]),
      ),
    },
  };

  const values: LensValues = {
    center: { label: story.dayMaster.label, gan_element: stemName(story.dayMaster.stem) },
  };
  const pillars: [Position, Pillar | null][] = [
    ["year", chart.pillars.year],
    ["month", chart.pillars.month],
    ["day", chart.pillars.day],
    ["time", chart.pillars.hour],
  ];
  for (const [position, pillar] of pillars) {
    if (!pillar) continue;
    values[position] = {
      gan_zhi_ko: pillar.ganzhiKo,
      stem_ten_god: pillar.ganTenGod,
      branch_main_ten_god: pillar.zhiTenGod,
    };
  }
  for (const [fact, fields] of Object.entries(lenses)) {
    values[fact] = Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== EMPTY));
  }
  if (chart.luck.decades.length > 0) values.decade_map = decadeGroups(story);
  return values;
}

/** 운 항목 하나의 대조값. 관계가 없으면 `lens.relations`를 넣지 않는다. */
export function luckLensValues(lens: LuckLens): Record<string, string> {
  const values: Record<string, string> = {
    "lens.force": lens.readings.force,
    "lens.season": lens.readings.season,
    "lens.structure": lens.readings.structure,
    "lens.tone": TONES[lens.toneKey],
  };
  if (lens.relations.length > 0) values["lens.relations"] = relationNames(lens);
  return values;
}
