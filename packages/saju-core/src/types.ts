// 만세력(원국·대운·세운·월운) 계산 결과 형식.
// docs/rules/01-calendar.md 0절의 정답 데이터 형식과 같다. 정답(fixtures/golden/calendar.jsonl)과 그대로 대조한다.
// 키 순서도 정답과 같게 유지한다(대조는 깊은 비교지만, 직렬화 결과를 맞출 때 필요).

export type Element = "목" | "화" | "토" | "금" | "수";
export type Polarity = "양" | "음";
export type TenGod = "비견" | "겁재" | "식신" | "상관" | "편재" | "정재" | "편관" | "정관" | "편인" | "정인";

export interface BirthInput {
  calendar: "solar" | "lunar";
  year: number;
  month: number;
  day: number;
  isLeapMonth: boolean;
  /** null이면 태어난 시각을 모름 */
  hour: number | null;
  minute: number | null;
  gender: "male" | "female";
}

export interface HiddenStem {
  gan: string;
  ganKo: string;
  element: Element;
  tenGod: TenGod;
  main: boolean;
}

export interface Pillar {
  ganzhi: string;
  ganzhiKo: string;
  gan: string;
  ganKo: string;
  ganElement: Element;
  ganPolarity: Polarity;
  /** 일주 천간만 "일간" */
  ganTenGod: TenGod | "일간";
  zhi: string;
  zhiKo: string;
  zhiElement: Element;
  zhiPolarity: Polarity;
  /** 지지 본기(첫 지장간)의 십신 */
  zhiTenGod: TenGod;
  /** 첫 칸이 본기 */
  hiddenStems: HiddenStem[];
  /** 시간 모름이라 절입일 경계가 불확실한 연·월주 */
  estimated: boolean;
}

export interface Flow {
  ganzhi: string;
  ganzhiKo: string;
  ganTenGod: TenGod;
  zhiTenGod: TenGod;
}

export interface Decade extends Flow {
  startYear: number;
  endYear: number;
  startAge: number;
  endAge: number;
  startDate: string;
  endDate: string;
}

export interface Boundary {
  /** 한글 절기 이름, 예: "입동" */
  name: string;
  /** 한국 표준시 "YYYY-MM-DD HH:MM:SS" */
  datetime: string;
}

export interface AnnualFlow extends Flow {
  year: number;
}

export interface MonthlyFlow extends Flow {
  start: Boundary;
  end: Boundary;
}

export interface SpecialDate {
  group: 0 | 1 | 2 | 3 | 4;
  date: string;
  ganzhi: string;
  tenGod: TenGod;
}

export interface Chart {
  id: string;
  /** "YYYY-MM-DD HH:MM:SS" 한국 표준시 벽시계. 시간 모름이면 12:00:00 */
  solarBirth: string;
  lunarBirth: { year: number; month: number; day: number; isLeapMonth: boolean };
  timeKnown: boolean;
  pillars: { year: Pillar; month: Pillar; day: Pillar; hour: Pillar | null };
  dayMaster: { gan: string; ganKo: string; element: Element; polarity: Polarity };
  elementCounts: { 목: number; 화: number; 토: number; 금: number; 수: number };
  /** 8, 시간 모름이면 6 */
  elementCountTotal: number;
  luck: {
    forward: boolean;
    direction: "순행" | "역행";
    start: { years: number; months: number; days: number; date: string; estimated: boolean };
    /** 항상 11개 */
    decades: Decade[];
  };
  /** 기준 해와 다음 해 */
  annual: AnnualFlow[];
  /** 12개, 기준일이 든 달부터 */
  monthly: MonthlyFlow[];
  specialDates: SpecialDate[];
}

/** 입력을 받아들일 수 없을 때(정답 데이터의 {id, error} 줄과 같은 메시지). */
export class BirthInputError extends Error {
  override name = "BirthInputError";
}
