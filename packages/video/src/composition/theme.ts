// 영상 색: 다크 한 벌(결정 P9, docs/design/theme.md). 라임 강조색은 첫 장면 제목과 맺음 카드에만 쓴다.
// 오행 색은 다크 테마 값, 계절 팔레트는 같은 다크 바탕 위에서 색조만 바꾼다(순흑·순백 없음).
import type { Element } from "@paseo/saju-core";

export const COLORS = {
  bg: "#050606",
  surface: "#141616",
  line: "#2E3232",
  text: "#F5F3EF",
  muted: "#A9A7A2",
  accent: "#C8FF00",
  onAccent: "#050606",
  /** 캐릭터 눈·입 */
  ink: "#1B1D1D",
} as const;

export const ELEMENT_COLORS: Record<Element, string> = {
  목: "#7FB38E",
  화: "#E08A70",
  토: "#D8B65E",
  금: "#C9C8C2",
  수: "#7E9CC4",
};

/**
 * 어두운 자막판(rgba(16,18,18,0.9)) 위에서 일반 흰 글자(#F5F3EF)와 분명히 구분되면서
 * 높은 대비(WCAG AAA)를 유지하는 오행별 강조 낱말 색(수·금 캐릭터의 흰 글자 구분 보강).
 */
export const CAPTION_EMPHASIS_COLORS: Record<Element, string> = {
  목: "#8CE0A4",
  화: "#FF9B7D",
  토: "#F0CA65",
  금: "#E9D48A",
  수: "#6BC4FF",
};

export const ELEMENT_WORDS: Record<Element, string> = { 목: "나무", 화: "불", 토: "흙", 금: "쇠", 수: "물" };

function channels(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/** 두 색을 t(0~1) 비율로 섞는다. t=0이면 a, t=1이면 b. */
export function mix(a: string, b: string, t: number): string {
  const ca = channels(a);
  const cb = channels(b);
  const out = ca.map((v, i) => Math.round(v + ((cb[i] ?? 0) - v) * t));
  return `#${out.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

export interface Tones {
  base: string;
  light: string;
  pale: string;
  shade: string;
  deep: string;
}

/** 오행 색 하나에서 밝은·어두운 단계를 만든다(질감용, 강조색 개수에 넣지 않음). */
export function tones(element: Element): Tones {
  const base = ELEMENT_COLORS[element];
  return {
    base,
    light: mix(base, COLORS.text, 0.35),
    pale: mix(base, COLORS.text, 0.62),
    shade: mix(base, COLORS.bg, 0.32),
    deep: mix(base, COLORS.bg, 0.6),
  };
}

export type Season = "봄" | "여름" | "가을" | "겨울";

export interface SeasonPalette {
  skyTop: string;
  skyBottom: string;
  /** 하늘의 둥근 빛(달·해 느낌) */
  orb: string;
  /** 먼 언덕 → 가까운 언덕 */
  hills: [string, string, string];
  /** 떠다니는 것(꽃잎·반딧불·낙엽·눈) */
  particle: string;
  particle2: string;
}

export const SEASON_PALETTES: Record<Season, SeasonPalette> = {
  봄: {
    skyTop: "#070B0A",
    skyBottom: "#13201B",
    orb: "#DDE8D6",
    hills: ["#14231C", "#1A2E23", "#21392B"],
    particle: "#E9B8A8",
    particle2: "#F5F3EF",
  },
  여름: {
    skyTop: "#060A0D",
    skyBottom: "#10202A",
    orb: "#F2D7A8",
    hills: ["#10221E", "#152B24", "#1B352B"],
    particle: "#E6CF7E",
    particle2: "#C8E0B4",
  },
  가을: {
    skyTop: "#0A0807",
    skyBottom: "#211812",
    orb: "#EBC27F",
    hills: ["#241A12", "#2C2015", "#352718"],
    particle: "#E08A70",
    particle2: "#D8B65E",
  },
  겨울: {
    skyTop: "#06080B",
    skyBottom: "#141B26",
    orb: "#DCE3EE",
    hills: ["#161D27", "#1C2430", "#232C39"],
    particle: "#E6E9EE",
    particle2: "#AFC0D8",
  },
};

export const FONT_FAMILY = '"Noto Sans KR", sans-serif';
