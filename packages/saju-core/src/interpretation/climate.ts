// 궁통보감 · 조후(계절과 온도). 02 문서 2절·4절.
import type { Natal } from "./natal.ts";
import { at, place, stemElement, unique } from "./tables.ts";
import type { Season } from "./types.ts";

const MONTH_ORDER = "寅卯辰巳午未申酉戌亥子丑";

/** 일간별 열두 달(寅..丑) 조후용신. 첫 글자가 1순위, 나머지가 보좌. 보좌는 B 엔진 판본 그대로(결정 T7). */
const CLIMATE_NEED: Record<string, readonly string[]> = {
  甲: [
    "丙癸",
    "庚丙丁戊己",
    "庚丁壬",
    "癸丁庚",
    "癸丁庚",
    "癸丁庚",
    "庚丁壬",
    "庚丁丙",
    "庚甲丁壬癸",
    "庚丁丙戊",
    "丁庚丙",
    "丁庚丙",
  ],
  乙: ["丙癸", "丙癸", "癸丙戊", "癸", "癸丙", "癸丙", "丙癸己", "癸丙丁", "癸辛", "丙戊", "丙", "丙"],
  丙: [
    "壬庚",
    "壬己",
    "壬甲",
    "壬庚癸",
    "壬庚",
    "壬庚",
    "壬戊",
    "壬癸",
    "甲壬",
    "甲戊庚壬",
    "壬戊己",
    "壬甲",
  ],
  丁: [
    "甲庚",
    "庚甲",
    "甲庚",
    "甲庚",
    "壬庚癸",
    "甲壬庚",
    "甲庚丙戊",
    "甲庚丙戊",
    "甲庚戊",
    "甲庚",
    "甲庚",
    "甲庚",
  ],
  戊: [
    "丙甲癸",
    "丙甲癸",
    "甲丙癸",
    "甲丙癸",
    "壬甲丙",
    "癸丙甲",
    "丙癸甲",
    "丙癸",
    "甲丙癸",
    "甲丙",
    "丙甲",
    "丙甲",
  ],
  己: [
    "丙庚甲",
    "甲癸丙",
    "丙癸甲",
    "癸丙",
    "癸丙",
    "癸丙",
    "丙癸",
    "丙癸",
    "甲丙癸",
    "丙甲戊",
    "丙甲戊",
    "丙甲戊",
  ],
  庚: [
    "戊甲壬丙丁",
    "丁甲庚丙",
    "甲丁壬癸",
    "壬戊丙丁",
    "壬癸",
    "丁甲",
    "丁甲",
    "丁甲丙",
    "甲壬",
    "丁丙",
    "丁甲丙",
    "丙丁甲",
  ],
  辛: [
    "己壬庚",
    "壬甲",
    "壬甲",
    "壬甲癸",
    "壬己癸",
    "壬庚甲",
    "壬甲戊",
    "壬甲",
    "壬甲",
    "壬丙",
    "丙戊壬甲",
    "丙壬戊己",
  ],
  壬: [
    "庚丙戊",
    "戊辛庚",
    "甲庚",
    "壬辛庚癸",
    "癸庚辛",
    "辛癸甲",
    "戊丁",
    "甲庚",
    "甲丙",
    "戊丙庚",
    "戊丙",
    "丙丁甲",
  ],
  癸: [
    "辛丙",
    "庚辛",
    "丙辛甲",
    "辛庚",
    "庚辛壬癸",
    "庚辛壬癸",
    "丁甲",
    "辛丙",
    "辛甲壬癸",
    "庚辛戊丁",
    "丙辛",
    "丙丁",
  ],
};

const SEASONS: readonly (readonly [string, Season["season"], string])[] = [
  ["초봄", "봄", "찬 기운이 남은"],
  ["봄 한가운데", "봄", "온화한"],
  ["늦봄", "봄", "습기가 도는"],
  ["초여름", "여름", "더워지는"],
  ["한여름", "여름", "덥고 메마른"],
  ["늦여름", "여름", "덥고 메마른"],
  ["초가을", "가을", "더위가 남은"],
  ["가을 한가운데", "가을", "서늘하고 메마른"],
  ["늦가을", "가을", "메마르고 서늘한"],
  ["초겨울", "겨울", "추워지는"],
  ["한겨울", "겨울", "춥고 습한"],
  ["늦겨울", "겨울", "얼어붙은"],
];

export const WARM_STEMS = "丙丁";
export const COLD_STEMS = "壬癸";
/** 운 판정용 더운·찬 지지 */
export const WARM_BRANCHES = "巳午未";
export const COLD_BRANCHES = "亥子丑";

/** 일간과 월지의 조후용신 글자들(1순위가 먼저). */
export function climateNeed(dayStem: string, monthBranch: string): string[] {
  const row = CLIMATE_NEED[dayStem];
  const month = MONTH_ORDER.indexOf(monthBranch);
  if (row === undefined || month < 0) throw new RangeError(`no climate need for ${dayStem} ${monthBranch}`);
  return [...at(row, month)];
}

/** 그 천간이 원국 어디에 있는지: 드러남 → 지장간(본기 구분 없음) → 없음. */
export function stemPresence(natal: Natal, stem: string): string {
  const seats = natal.otherStems
    .filter((seat) => seat.char === stem)
    .map((seat) => place(seat.position, "간"));
  if (seats.length > 0) return `${seats.join("·")}에 드러남`;
  const hidden = unique(
    natal.hidden.filter((seat) => seat.stem === stem).map((seat) => place(seat.position, "지")),
  );
  return hidden.length > 0 ? `${hidden.join("·")} 지장간에 있음` : "원국에 없음";
}

export function buildSeason(natal: Natal): Season {
  const [primaryStem, ...supporting] = climateNeed(natal.dayStem, natal.monthBranch);
  if (primaryStem === undefined) throw new RangeError("empty climate need");
  const [label, season, weather] = at(SEASONS, MONTH_ORDER.indexOf(natal.monthBranch));
  // 표시용 warmers/coolers는 월지를 빼고 巳午 / 亥子만 본다(未·丑 제외).
  const seats = (stems: string, branches: string) => [
    ...natal.otherStems.filter((seat) => stems.includes(seat.char)).map((seat) => place(seat.position, "간")),
    ...natal.branches
      .filter((seat) => branches.includes(seat.char) && seat.position !== "month")
      .map((seat) => place(seat.position, "지")),
  ];
  const primaryPresence = stemPresence(natal, primaryStem);
  return {
    label,
    season,
    weather,
    needs: season === "겨울" ? "warm" : season === "여름" ? "cool" : null,
    primaryStem,
    primaryElement: stemElement(primaryStem),
    primaryPresent: primaryPresence.includes("드러남") || primaryPresence.includes("본기"),
    primaryHidden: primaryPresence.includes("지장간"),
    primaryPresence,
    supporting,
    warmers: seats(WARM_STEMS, "巳午"),
    coolers: seats(COLD_STEMS, "亥子"),
  };
}
