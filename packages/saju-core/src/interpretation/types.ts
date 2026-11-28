// 해석층 결과 형식. docs/rules/02-interpretation.md "정답 데이터 형식"의 story.jsonl · luck.jsonl 한 줄과 같다.
import type { Element, Polarity, TenGod } from "../types.ts";
import type { Category, Position } from "./tables.ts";

export type Side = "신강" | "신약";
export type ForceVerdict =
  | "매우 강한 신강"
  | "신강"
  | "중화에 가까운 신강"
  | "중화에 가까운 신약"
  | "신약"
  | "매우 약한 신약";
export type RoleName = "용신" | "희신" | "기신" | "구신" | "한신";
export interface Role {
  element: Element;
  category: Category;
}

export interface Root {
  position: Position;
  /** 지지의 한글 읽기 */
  branch: string;
  depth: "본기" | "지장간";
}

export interface Force {
  side: Side;
  verdict: ForceVerdict;
  /** 내부 값. 화면·영상에 점수로 내보내지 않는다. */
  ratio: number;
  byCategory: Record<Category, number>;
  lean: number;
  deukryeong: boolean;
  deukji: boolean;
  deukse: boolean;
  cause: Category;
  useful: Role;
  roles: Record<RoleName, Role>;
  yongsinPresence: string;
  roots: Root[];
  elementRank: Element[];
  absentElements: Element[];
  flow: Element[];
  review: string[];
}

export type ClimateNeed = "warm" | "cool" | null;

export interface Season {
  label: string;
  season: "봄" | "여름" | "가을" | "겨울";
  weather: string;
  needs: ClimateNeed;
  primaryStem: string;
  primaryElement: Element;
  primaryPresent: boolean;
  primaryHidden: boolean;
  primaryPresence: string;
  supporting: string[];
  warmers: string[];
  coolers: string[];
}

export type StructureRule = "정관" | "칠살" | "재" | "인수" | "식신" | "상관" | "양인" | "록겁";
export type StructureMode = "순용" | "역용" | "별도 취용";

export interface StructureCheck {
  target: TenGod | Category;
  visible: boolean;
  presence: string;
}

export interface Structure {
  name: string;
  rule: StructureRule;
  mode: StructureMode;
  revealed: boolean;
  verdict: string;
  helpers: StructureCheck[];
  breakers: StructureCheck[];
  notes: string[];
}

export type ByPosition<T> = { [P in Position]?: T };

export interface Skeleton {
  monthTenGod: TenGod;
  hiddenOnly: TenGod[];
  missing: TenGod[];
  categoryPresence: Record<Category, string>;
  twelveStages: ByPosition<string>;
  // 정답 데이터의 키 이름 그대로(snake_case).
  spouse: { palace_ten_god: TenGod; palace_stage: string; star: "재성" | "관성"; star_presence: string };
}

export interface Star {
  name: string;
  basis: "일간 기준" | "일지 기준" | "연지 기준" | "일주 간지";
  positions: string[];
}

export interface Encyclopedia {
  nayin: ByPosition<string>;
  stars: Star[];
  void: { branches: string; positions: string[] };
}

export interface NatalRelation {
  scope: "천간" | "지지";
  name: string;
  element: Element | null;
  positions: Position[];
  adjacent: boolean;
}

export type LensName = "억부" | "조후" | "격국";
export type WantedKey = "적천수 억부" | "궁통보감 조후" | "자평진전 격국";

export interface Synthesis {
  wanted: Record<WantedKey, Element[]>;
  /** 정확히 두 렌즈가 찾는 오행(목화토금수 순서) */
  agree: Partial<Record<Element, LensName[]>>;
  allThree: Element[];
}

export interface Crossing {
  kind: "agree" | "conflict" | "partial" | "apart";
  agree: Element[];
  conflict: { lens: "조후" | "격국"; element: Element } | null;
}

export type Reading = "도움" | "부담" | "엇갈림" | "중립";
export type ToneKey = "support" | "lean_support" | "burden" | "lean_burden" | "mixed" | "even";
export interface Readings {
  force: Reading;
  season: Reading;
  structure: Reading;
}

/** 운 기둥과 원국의 관계. `with`는 원국 자리, 삼합·방합 완성이면 `chart`. */
export interface LuckRelation {
  name: string;
  with: Position | "chart";
  label: string;
}

/** 운 기둥 하나를 세 렌즈로 읽은 것(10절). */
export interface LuckLens {
  readings: Readings;
  /** [천간 역할, 지지 역할] */
  roles: [RoleName, RoleName];
  climate: string;
  relations: LuckRelation[];
  toneKey: ToneKey;
  /** TONES 문구 */
  tone: string;
}

export type When = "past" | "now" | "later";

export interface StoryDecade {
  ganZhi: string;
  ganZhiKo: string;
  startYear: number;
  endYear: number;
  startAge: number;
  endAge: number;
  transitionDate: string;
  endDate: string;
  readings: Readings;
  roles: [RoleName, RoleName];
  climate: string;
  relations: string[];
  toneKey: ToneKey;
  when: When;
}

export interface StorySpecialDate {
  group: 0 | 1 | 2 | 3 | 4;
  date: string;
  ganZhi: string;
  tenGod: TenGod;
}

export interface Story {
  id: string;
  referenceDate: string;
  timeKnown: boolean;
  scope: "여덟 글자 기준" | "시주를 뺀 여섯 글자 기준";
  dayMaster: { stem: string; stemKo: string; element: Element; polarity: Polarity; label: string };
  monthCommand: { branch: string; element: Element; mainStem: string; mainTenGod: TenGod };
  season: Season;
  force: Force;
  structure: Structure;
  skeleton: Skeleton;
  encyclopedia: Encyclopedia;
  relations: NatalRelation[];
  synthesis: Synthesis;
  crossing: Crossing;
  decades: StoryDecade[];
  specialDates: StorySpecialDate[];
}

export interface LuckRow {
  ganZhi: string;
  readings: Readings;
  roles: [RoleName, RoleName];
  climate: string;
  relations: { name: string; with: Position | "chart" }[];
  toneKey: ToneKey;
}

export interface DecadeRef {
  ganZhi: string;
  transitionDate: string;
  endDate: string;
  startAge: number;
  toneKey: ToneKey;
}

export type ToneGroup = "support" | "burden" | "mixed";

export interface Luck {
  id: string;
  elementCountsEstimated: boolean;
  uncertainPillars: Position[];
  currentDecade: DecadeRef | null;
  nextDecade: DecadeRef | null;
  newDecade: DecadeRef | null;
  newDecadeYears: number[];
  annualYear: number;
  annualOutlook: ({ year: number } & LuckRow)[];
  monthly: ({ start: string; startDate: string } & LuckRow)[];
  summaryPick: { strong: boolean; toneGroup: ToneGroup };
}

export interface InterpretOptions {
  gender: "male" | "female";
  /** 기준일 "YYYY-MM-DD" (Asia/Seoul). 차트의 세운·월운을 계산한 날과 같아야 한다. */
  referenceDate: string;
}
