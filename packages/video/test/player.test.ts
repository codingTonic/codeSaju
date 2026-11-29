import { describe, expect, it } from "vitest";
import { COMPOSITION_ID, totalFrames, type VideoProps, videoPlayerProps } from "../src/index.ts";

const props: VideoProps = {
  character: { stem: "乙", stemKo: "을", element: "목", name: "풀꽃" },
  season: "봄",
  seasonLabel: "이른 봄",
  plateName: "찬 기운이 남은 초봄의 풀꽃",
  concernLabel: null,
  concernBadge: null,
  nature: {
    rows: [
      { element: "목", count: 3, meaning: "닮은 사람·동료" },
      { element: "화", count: 1, meaning: null },
      { element: "토", count: 2, meaning: null },
      { element: "금", count: 0, meaning: "책임·남의 기대" },
      { element: "수", count: 2, meaning: null },
    ],
    verdict: "스스로 서는 힘이 큰 편",
    useLine: "사회에서 쓰이는 방식 · 배우고 정리하는 일",
  },
  companions: ["목", "수"],
  burden: "금",
  meeting: "화",
  concernKind: null,
  doors: [],
  scenes: [
    { id: "hook", name: "시작", seconds: 4, mood: "시작", lines: ["첫 줄"] },
    { id: "ritual", name: "맺음", seconds: 5, mood: "평안", lines: ["끝 줄"] },
  ],
  transitionSeconds: 0.5,
  helpCard: null,
  decade: {
    title: "지금의 대운",
    years: [2025, 2034],
    calmerNextYear: null,
    cells: [{ role: "now", terrain: "flat", startYear: 2025 }],
  },
  meanings: {
    burden: "책임·남의 기대",
    meeting: "표현·재능",
    burdenCount: 0,
    burdenIsMeeting: false,
  },
};

describe("videoPlayerProps", () => {
  it("matches the render composition size, fps and length", () => {
    const player = videoPlayerProps(props);
    expect(player).toEqual({
      compositionId: COMPOSITION_ID,
      durationInFrames: totalFrames(props),
      fps: 30,
      compositionWidth: 1080,
      compositionHeight: 1920,
      inputProps: props,
    });
    expect(player.durationInFrames).toBe(Math.round(9.5 * 30));
  });
});
