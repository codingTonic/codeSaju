// 결과 화면 맨 위 공통 안내(카드·책 위에 고정). docs/content/design.md 1장 "계산 안내". 결정 P5.
// 화면 고정 문구라 AI 글 검사(03) 대상은 아니지만 같은 말투(해요체·한자 0자)로 쓴다.
import type { FullReading } from "./sample-reading";

export type NoticeId =
  | "dst"
  | "meridian"
  | "lmt"
  | "nonexistent"
  | "ambiguous"
  | "day-shift"
  | "time-unknown"
  | "uncertain-pillars";

export interface Notice {
  id: NoticeId;
  text: string;
  /** 지방평균시 보정처럼 사용자가 끌 수 있는 안내 */
  toggle?: string;
}

const MINUTES: Record<number, string> = { 30: "삼십 분", 32: "삼십이 분", 60: "한 시간" };

function minutesWord(minutes: number): string {
  return MINUTES[Math.abs(minutes)] ?? "몇 분";
}

export function buildNotices({
  chart,
  luck,
  correction,
}: Pick<FullReading, "chart" | "luck" | "correction">): Notice[] {
  const notices: Notice[] = [];
  const amount = minutesWord(correction.offsetMinutes);
  if (correction.reason === "dst") {
    notices.push({ id: "dst", text: `태어난 때가 서머타임 시기라 ${amount} 당겨 계산했어요.` });
  } else if (correction.reason === "meridian-127.5") {
    notices.push({
      id: "meridian",
      text: `그때 한국 표준시는 지금보다 삼십 분 늦어서, 지금 시각으로 ${amount} 더해 계산했어요.`,
    });
  } else if (correction.reason === "lmt") {
    notices.push({
      id: "lmt",
      text: `표준시가 생기기 전이라 그 지역의 해 시각을 지금 시각으로 바꿔 ${amount} 더해 계산했어요.`,
      toggle: "이 보정 끄기",
    });
  }
  if (correction.wallClock === "nonexistent") {
    notices.push({
      id: "nonexistent",
      text: "이 시각은 서머타임이 시작되며 건너뛴 시각이라, 시계를 돌리기 전 기준으로 읽었어요.",
    });
  } else if (correction.wallClock === "ambiguous") {
    notices.push({
      id: "ambiguous",
      text: "이 시각은 서머타임이 끝나며 두 번 있었던 시각이라, 먼저 온 쪽으로 읽었어요.",
    });
  }
  if (correction.dayShift !== 0) {
    notices.push({
      id: "day-shift",
      text: `보정하면서 태어난 날이 하루 ${correction.dayShift < 0 ? "앞당겨졌어요" : "뒤로 넘어갔어요"}.`,
    });
  }
  if (!chart.timeKnown) {
    notices.push({ id: "time-unknown", text: "태어난 시각을 몰라 시주를 빼고 계산했어요." });
  }
  if (luck.uncertainPillars.length > 0) {
    const which = luck.uncertainPillars.map((p) => (p === "year" ? "해" : "달")).join("·");
    notices.push({
      id: "uncertain-pillars",
      text: `절기가 바뀌는 날에 태어나, 시각에 따라 태어난 ${which}의 기운이 달라질 수 있어요.`,
    });
  }
  return notices;
}
