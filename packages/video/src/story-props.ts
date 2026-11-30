// 영상 B "내 인생 이야기"(P23)의 입력(Remotion inputProps). 완성된 책에서 고른 장면·자막과 계산이 정한 캐릭터를 합친 것.
// 영상 A(ShortVideo, props.ts)와 같은 Remotion 번들·렌더러·캐릭터·무대를 쓰고 컴포지션만 따로 둔다.
// JSON으로 직렬화되어 렌더 워커·브라우저 미리보기로 넘어가므로 함수·Date를 담지 않는다. 책 원문·고민 글은 담지 않는다
// (원문 위치·검증 기록은 영상 계획 StoryPlan에만, 화면 응답에는 자막만).
import type { Mood } from "@paseo/content";
import type { Element } from "@paseo/saju-core";
import type { VideoProps } from "./props.ts";

export const STORY_COMPOSITION_ID = "BookStory";

/** 장면이 이야기에서 맡는 몫(배치·시간 배분·음악 분위기의 기준). */
export type StoryRole = "hook" | "trait" | "now" | "focus" | "change" | "advice" | "closing";

/**
 * 장면 그림(상징 장면 — 실제 사건을 그리지 않는다). 책 문장의 뜻을 행동으로 옮긴다:
 * 짐(책임·무게), 갈림길(고를 일), 길(나아감·10년), 문(다가오는 때), 책(배움), 쉼(쉬어 가기), 함께(사람 사이),
 * 동전(돈·쓰는 기준), 달력(일정·시기), 새싹(시작·키움), 기운(타고난 모습), 소개(첫 장면), 맺음.
 */
export type StoryVisual =
  | "intro"
  | "trait"
  | "burden"
  | "crossroads"
  | "path"
  | "door"
  | "book"
  | "rest"
  | "together"
  | "coins"
  | "calendar"
  | "seed"
  | "closing";

/** 캐릭터 행동 */
export type StoryAction = "stand" | "walk" | "pause" | "carry" | "sit" | "cheer";

/** 캐릭터 표정(characters/face.tsx Expression과 같은 값) */
export type StoryEmotion = "smile" | "calm" | "soft" | "strained";

export interface StoryScene {
  id: string;
  role: StoryRole;
  /** 장면 본편 길이(초). 읽는 시간으로 정한다(writer story/timing.ts) */
  seconds: number;
  mood: Mood;
  /** 자막 1~2줄(책 문장을 줄인 말, 검증 통과) */
  lines: string[];
  /** 자막 안에서 색으로 짚을 낱말(자막에 그대로 있는 말). 없으면 null */
  emphasis: string | null;
  visual: StoryVisual;
  action: StoryAction;
  emotion: StoryEmotion;
  /** 그림 위 작은 글판(연도 "2027년" 같은 계산값). 자막에는 숫자를 쓰지 않는다. 없으면 null */
  plate: string | null;
}

export interface StoryVideoProps {
  kind: "book_story";
  character: VideoProps["character"];
  season: VideoProps["season"];
  /** [나와 같은 오행, 나를 낳는 오행] — 기운 장면의 곁 그림 */
  companions: [Element, Element];
  /** 좋은 기운(cast.meeting) — 맺음·기운 장면의 빛 */
  meeting: Element;
  /** 짐 기운(cast.burden) — 짐 장면의 보따리(영상 A와 같은 값) */
  burden: Element;
  /** 첫 장면 큰 글(영상 이름 + 캐릭터), 예: "등불의 이야기" */
  title: string;
  scenes: StoryScene[];
  transitionSeconds: number;
  /** 배경음악을 깔지(무음으로도 내용이 다 전달된다) */
  music: boolean;
  /** 이 영상이 바탕으로 삼은 책(편·내용 해시 앞 12자) — 화면 아래 작은 글 */
  source: { parts: ("basic" | "deep")[]; bookHash: string };
}

export function storyTotalFrames(
  props: Pick<StoryVideoProps, "scenes" | "transitionSeconds">,
  fps = 30,
): number {
  const seconds = props.scenes.reduce((sum, scene) => sum + scene.seconds, 0);
  const transitions = Math.max(0, props.scenes.length - 1) * props.transitionSeconds;
  return Math.max(1, Math.round((seconds + transitions) * fps));
}
