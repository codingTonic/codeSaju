// 서버(영상)가 직접 그리는 고정 글. 자막(AI 글)과 따로 둔다. 한자 0자. 숫자는 계산값(문 위의 날짜, 대운 연도,
// 기운 이름 옆의 겉 글자 수 — 카드 2 오행 지도와 같은 값)만. 태어난 해는 그리지 않는다(P20).
import type { StoryDecade, StoryDoor } from "@paseo/content";

export const STATIC_LABELS = {
  helpPrefix: "도움이 되는",
  helpSuffix: "기운",
  person: "이 기운을 가진 사람",
  months: "힘이 나는 달",
  zodiac: "이런 띠의 사람",
} as const;

/**
 * 지금의 대운 장면 그림 글(화면 고정 글 — AI 글이 아니라 숫자를 쓸 수 있다). 풀이는 @paseo/content DECADE_GLOSS(카드 4 용어 칸)와
 * 같은 뜻이다(test/composition/scenes.test.tsx). 2026-11-29 P15: 대운은 이 장면에서만 말하고 연도는 여기서만 보인다.
 * P20: 앞·지금·다음 세 칸 — 지나온 칸은 연도 없이 흐리게, 지금 칸은 연도 범위, 다음 칸은 시작 연도. 나이는 쓰지 않는다.
 */
export const DECADE_LABELS = {
  gloss: "10년마다 바뀌는 큰 운의 흐름",
  past: "지나온 대운",
  now: "지금",
  first: "곧 시작될 대운",
  next: "다음 대운",
} as const;

/** 지금 칸의 연도 범위: "2025~2034년"(시작 연도 ~ 시작 + 9). 지나온 뒤면 null. */
export function decadeYearsLabel(decade: StoryDecade): string | null {
  return decade.years ? `${decade.years[0]}~${decade.years[1]}년` : null;
}

/** 다음 칸의 시작 연도: "2035년부터". */
export function nextDecadeLabel(startYear: number): string {
  return `${startYear}년부터`;
}

export function helpCardTitle(word: string): string {
  return `${STATIC_LABELS.helpPrefix} ${word} ${STATIC_LABELS.helpSuffix}`;
}

/** 문 위의 날짜: "2026-11-07" → "11월 7일"(@paseo/content monthDay와 같은 표기, 컴포지션 번들에 계산 엔진을 넣지 않으려고 따로 둔다). */
export function doorDateLabel(startDate: string): string {
  return `${Number(startDate.slice(5, 7))}월 ${Number(startDate.slice(8, 10))}일`;
}

/**
 * 맺음 카드 아래의 서비스 표시(6단계 리뷰 V1 — MP4 안의 '카드 보기' 버튼은 눌리지 않고, 공유된 영상에 서비스로 돌아올 단서가 없었다).
 * - name: 서비스 이름. 공개 주소가 정해지면(배포 뒤) 이 줄 아래에 짧은 주소 한 줄을 더한다.
 * - aiNote: AI 생성물 표시 자리. 결정 P6의 자리 표시 문구다 — 공개 전 법률 전문가 확인 대상(문구가 바뀔 수 있음).
 * 강조색(라임)은 첫 장면 큰 글과 이 서비스 이름에만 쓴다. 맺음 카드는 얇게(P20): 캐릭터·이름표·이번 달·자막·이 두 줄만.
 */
export const SERVICE_LABELS = {
  name: "codeSaju",
  aiNote: "AI가 쓴 자막이 들어 있어요",
} as const;

/** 맺음 핵심 정리 카드의 고정 라벨(계산값 3줄 요약) */
export const RITUAL_LABELS = {
  heading: "내 사주 핵심 정리",
  balance: "나의 결",
  helping: "채울 기운",
  month: "이번 달",
} as const;

/** 기운 이름 옆에 겉 글자 수를 붙인다: "나무 3"(카드 2 오행 지도와 같은 표기). 겉에 없으면 "나무 · 겉엔 없음". */
export function elementCountLabel(word: string, count: number): string {
  return count > 0 ? `${word} ${count}` : `${word} · 겉엔 없음`;
}

/** 무거운 짐 장면 글판 한 줄(P20): "물 2 · 책임·남의 기대", 겉에 없으면 "물 · 겉엔 없음 · 책임·남의 기대". */
export function burdenPlateLabel(word: string, count: number, meaning: string): string {
  return `${elementCountLabel(word, count)} · ${meaning}`;
}

/** 타고난 모습 장면의 기운 줄 끝 작은 글: 가장 많은 기운은 생활의 뜻만, 겉에 없는 기운은 "겉엔 없음 · 뜻". */
export function natureRowNote(count: number, meaning: string): string {
  return count > 0 ? meaning : `겉엔 없음 · ${meaning}`;
}

/** 맺음 카드의 이번 달 줄: "11월 7일부터 · 속도 줄이기"(달마다 할 일 장면 첫 문과 같은 날짜·할 일). */
export function ritualMonthLabel(door: StoryDoor): string {
  return `${doorDateLabel(door.startDate)}부터 · ${door.action}`;
}
