// 숏폼 영상 한 편의 입력(Remotion inputProps). 계산(배역·장면 계획)과 AI 자막을 합친 것.
// JSON으로 직렬화되어 렌더 워커로 넘어가므로 함수·Date를 담지 않는다. 고민 글은 담지 않는다(결정 P11).
import type {
  ConcernBadge,
  ConcernKind,
  FullReading,
  HelpCard,
  Mood,
  SceneId,
  Storyboard,
  StoryDecade,
  StoryDoor,
  StoryMeanings,
  StoryNature,
} from "@paseo/content";
import type { Element } from "@paseo/saju-core";

export const VIDEO_FPS = 30;
export const VIDEO_WIDTH = 1080;
export const VIDEO_HEIGHT = 1920;
export const COMPOSITION_ID = "ShortVideo";

export interface VideoScene {
  id: SceneId;
  name: string;
  seconds: number;
  mood: Mood;
  /** AI가 쓰고 검사를 통과한 자막 줄 */
  lines: string[];
}

/**
 * 달마다 할 일 장면의 문 하나: 문 위에 날짜("11월 7일")를 크게, 그 아래 할 일 낱말("넓혀 보기")과 절기 이름을 작게 그린다.
 * name = 절기 이름(보조), startDate = 구간 시작일 "YYYY-MM-DD", action = 할 일 낱말(카드 5 배지와 같은 뜻).
 */
export type VideoDoor = StoryDoor;

export interface VideoProps {
  character: {
    /** 일간 천간 한자(그림 고르기용, 화면에 쓰지 않음) */
    stem: string;
    stemKo: string;
    element: Element;
    /** 캐릭터 이름, 예: "풀꽃" */
    name: string;
  };
  season: "봄" | "여름" | "가을" | "겨울";
  seasonLabel: string;
  /** 첫 장면 큰 글·맺음 카드 이름표: 날씨 + 계절 + 캐릭터, 예: "얼어붙은 늦겨울의 등불"(P20) */
  plateName: string;
  /** 첫 장면의 작은 고민 칩("돈 고민"). 고민이 없으면 null */
  concernLabel: string | null;
  /** 고민 장면 배지("태어난 달의 힘" + 모양). 고민이 없으면 null */
  concernBadge: ConcernBadge | null;
  /** 타고난 모습 장면: 다섯 기운 줄(겉 글자 수)·판정·사회에서 쓰이는 방식 */
  nature: StoryNature;
  /** [나와 같은 오행, 나를 낳는 오행] */
  companions: [Element, Element];
  burden: Element;
  /** 모든 층에서 같은 '좋은 기운'(cast.meeting) */
  meeting: Element;
  concernKind: ConcernKind | null;
  /** 달마다 할 일의 문(0~3개): 그 장면 자막과 같은 구간(장면 계획 Storyboard.doors) */
  doors: VideoDoor[];
  scenes: VideoScene[];
  transitionSeconds: number;
  /** 화면 도움 카드(이런 사람·달·띠 — 태어난 해 없음, 연애 고민이면 띠 없음). 자막과 별도로 서버가 그린다. */
  helpCard: HelpCard | null;
  /** 지금의 대운 장면이 그리는 글과 칸(앞·지금·다음, 연도 "2025~2034년"). 자막에는 연도·대운 풀이가 없다(P15). */
  decade: StoryDecade;
  /** 무거운 짐·나를 돕는 기운 장면이 그리는 생활의 뜻과 짐 기운 개수 */
  meanings: StoryMeanings;
}

export interface VideoScriptInput {
  scenes: { id: SceneId; lines: string[] }[];
}

export function totalFrames(
  props: Pick<VideoProps, "scenes" | "transitionSeconds">,
  fps = VIDEO_FPS,
): number {
  const seconds = props.scenes.reduce((sum, scene) => sum + scene.seconds, 0);
  const transitions = Math.max(0, props.scenes.length - 1) * props.transitionSeconds;
  return Math.round((seconds + transitions) * fps);
}

/**
 * 계산 결과·장면 계획·검사를 통과한 자막을 영상 입력으로 합친다.
 * 장면 계획과 자막의 장면 id가 어긋나면 오류(생성기가 이미 맞춰 보지만 렌더 전에 한 번 더 막는다).
 */
export function buildVideoProps(
  reading: FullReading,
  concernKind: ConcernKind | null,
  storyboard: Storyboard,
  script: VideoScriptInput,
): VideoProps {
  const cast = reading.cast;
  if (!cast) throw new Error("배역이 없어 영상을 만들 수 없어요(cast = null)");
  const linesById = new Map(script.scenes.map((scene) => [scene.id, scene.lines]));
  const scenes = storyboard.scenes.map((plan) => {
    const lines = linesById.get(plan.id);
    if (!lines || lines.length === 0) throw new Error(`자막이 없는 장면: ${plan.id}`);
    return { id: plan.id, name: plan.name, seconds: plan.seconds, mood: plan.mood, lines };
  });
  if (linesById.size !== scenes.length) throw new Error("자막에 장면 계획에 없는 장면이 있어요");
  const season = cast.season;
  if (season !== "봄" && season !== "여름" && season !== "가을" && season !== "겨울")
    throw new Error(`알 수 없는 계절: ${season}`);
  return {
    character: { stem: cast.stem, stemKo: cast.stemKo, element: cast.element, name: cast.character },
    season,
    seasonLabel: cast.seasonLabel,
    plateName: storyboard.plateName,
    concernLabel: storyboard.concernLabel,
    concernBadge: storyboard.concernBadge,
    nature: storyboard.nature,
    companions: cast.companions,
    burden: cast.burden,
    meeting: cast.meeting,
    concernKind,
    doors: storyboard.doors.slice(0, 3).map((door) => ({ ...door })),
    scenes,
    transitionSeconds: storyboard.transitionSeconds,
    helpCard: storyboard.helpCard,
    decade: storyboard.decade,
    meanings: storyboard.meanings,
  };
}
