// 영상 B 입력 만들기(P23): 계산(배역)이 정한 캐릭터·계절 + 영상 B 계획(@paseo/writer StoryPlan)의 장면·자막.
// 계획의 원문 위치·검증 기록은 입력에 넣지 않는다(브라우저로 가는 값은 화면에 그릴 것만).
import type { FullReading, Mood } from "@paseo/content";
import { VIDEO_FPS, VIDEO_HEIGHT, VIDEO_WIDTH } from "./props.ts";
import type { StoryScene, StoryVideoProps } from "./story-props.ts";
import { STORY_COMPOSITION_ID, storyTotalFrames } from "./story-props.ts";

/** 계획에서 쓰는 칸만(writer StoryPlan과 같은 모양) */
export interface StoryPlanInput {
  bookHash: string;
  parts: ("basic" | "deep")[];
  transitionSeconds: number;
  scenes: (Omit<StoryScene, "mood"> & { mood: Mood })[];
}

export function buildStoryProps(
  reading: FullReading,
  plan: StoryPlanInput,
  options: { music?: boolean } = {},
): StoryVideoProps {
  const cast = reading.cast;
  if (!cast) throw new Error("배역이 없어 영상을 만들 수 없어요(cast = null)");
  const season = cast.season;
  if (season !== "봄" && season !== "여름" && season !== "가을" && season !== "겨울")
    throw new Error(`알 수 없는 계절: ${season}`);
  if (plan.scenes.length === 0) throw new Error("장면이 없는 계획");
  return {
    kind: "book_story",
    character: { stem: cast.stem, stemKo: cast.stemKo, element: cast.element, name: cast.character },
    season,
    companions: cast.companions,
    meeting: cast.meeting,
    burden: cast.burden,
    title: `${cast.character}의 이야기`,
    scenes: plan.scenes.map((s) => ({
      id: s.id,
      role: s.role,
      seconds: s.seconds,
      mood: s.mood,
      lines: [...s.lines],
      emphasis: s.emphasis,
      visual: s.visual,
      action: s.action,
      emotion: s.emotion,
      plate: s.plate,
    })),
    transitionSeconds: plan.transitionSeconds,
    music: options.music ?? true,
    source: { parts: [...plan.parts], bookHash: plan.bookHash.slice(0, 12) },
  };
}

/** 웹 미리보기(<Player component={BookStory}>)에 넘길 값 — 렌더와 같은 길이·크기 */
export function storyPlayerProps(props: StoryVideoProps) {
  return {
    compositionId: STORY_COMPOSITION_ID,
    durationInFrames: storyTotalFrames(props, VIDEO_FPS),
    fps: VIDEO_FPS,
    compositionWidth: VIDEO_WIDTH,
    compositionHeight: VIDEO_HEIGHT,
    inputProps: props,
  };
}
