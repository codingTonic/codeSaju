// 미리보기·정지 화면 확인용 견본 입력. 실제 계산(computeReading + buildStoryboard)에 손으로 쓴 자막을 얹었다.
// 자막은 자막 규칙을 지킨다: 해요체, 한자 0자, 줄당 12~22자, 장면 합계 상한, 아라비아 숫자 0자,
// '대운'은 지금의 대운 장면에만(그 장면에는 꼭) · '십 년'·'열 해' 없음, 달마다 할 일 장면은 절기 이름 대신 '이번 달'
// (W07·W21 — test/sample-props.test.ts). 기운 장면은 기운 이름보다 생활의 뜻으로 말한다(P15).
// 정답 입력은 늘 세 문·도움 카드가 있어, 문이 적은 경우와 도움 카드가 없는 경우는 실제 결과를 줄여 만든다(variant).
import {
  buildStoryboard,
  type ConcernKind,
  computeReading,
  monthsSceneName,
  type SceneId,
} from "@paseo/content";
import type { BirthInput } from "@paseo/saju-core";
import { buildVideoProps, type VideoProps } from "../props.ts";

export const SAMPLE_REFERENCE_DATE = "2026-11-29";

export interface SampleDefinition {
  key: string;
  birth: BirthInput;
  concern: ConcernKind | null;
  captions: Partial<Record<SceneId, string[]>>;
  /** 문 수를 줄인 변형(0~2) */
  doors?: number;
  /** 도움 카드를 뺀 변형 */
  noHelpCard?: boolean;
}

const birth = (year: number, month: number, day: number, hour: number): BirthInput => ({
  calendar: "solar",
  year,
  month,
  day,
  isLeapMonth: false,
  hour,
  minute: 30,
  gender: "female",
});

export const SAMPLE_DEFINITIONS: readonly SampleDefinition[] = [
  {
    key: "lantern-love",
    birth: birth(1990, 7, 21, 14),
    concern: "love",
    captions: {
      hook: ["연애 고민을 안고 온 오늘"],
      nature: ["섬세하게 살피는 늦여름 등불이에요", "닮은 사람과 배움이 곁에서 힘이 돼요"],
      burden: ["책임과 남의 기대가 무거울 때가 있어요", "혼자 다 짊어지지 않아도 돼요"],
      concern: ["마음 사이의 거리를 재 보는 때예요", "서두르지 않아도 괜찮아요"],
      meeting: ["나무 기운은 배움과 돌봄을 채워 줘요", "믿을 만한 어른과 이야기해 보세요"],
      decade: ["지금 대운은 엇갈리는 흐름이에요", "다음 대운은 더 편안해져요"],
      months: ["석 달 동안 달마다 할 일을 골라 봤어요", "이번 달엔 조금씩 넓혀 보아요"],
      ritual: ["오늘은 화분에 물을 주어 보아요", "초록 잎을 곁에 두어요"],
    },
  },
  {
    key: "tree-none",
    birth: birth(1986, 4, 20, 19),
    concern: null,
    captions: {
      hook: ["당신은 늦봄의 큰 나무예요"],
      nature: ["곁에 기댈 곳이 있을 때 더 자라요", "닮은 사람과 배움이 힘이 돼요"],
      burden: ["책임과 남의 기대가 무겁게 느껴져요", "가끔은 짐을 내려놓아도 괜찮아요"],
      meeting: ["쇠 기운은 알맞은 규칙이 되어 줘요", "기준을 세워 주는 사람과 함께해요"],
      decade: ["지금 대운은 골라서 힘을 쓰는 때예요", "다음 대운은 더 편안해져요"],
      months: ["달마다 할 일을 하나씩 골라 봤어요", "이번 달엔 힘쓸 곳을 골라 보아요"],
      ritual: ["오늘은 창문을 닦아 보아요"],
    },
  },
  {
    key: "dew-money",
    birth: birth(1988, 10, 5, 20),
    concern: "money",
    doors: 2,
    noHelpCard: true,
    captions: {
      hook: ["돈 고민을 안고 온 오늘"],
      nature: ["가을 한가운데 맺힌 이슬이에요", "닮은 사람과 배움이 곁을 지켜요"],
      burden: ["책임과 남의 기대가 무거울 수 있어요", "할 일을 조금씩 나눠 들어 보아요"],
      concern: ["새는 곳을 먼저 막아 보는 때예요", "기울기를 천천히 맞춰 봐요"],
      meeting: ["불 기운은 현실 감각을 채워 줘요", "계산이 밝은 사람과 함께해 보세요"],
      decade: ["지금 대운은 엇갈리는 흐름이에요", "힘쓸 곳을 골라 다져 보아요"],
      months: ["두 달 동안 할 일을 골라 봤어요", "이번 달엔 지출을 골라 써요"],
      ritual: ["오늘은 따뜻한 차를 끓여요", "영수증 하나를 정리해요"],
    },
  },
  {
    key: "river-other",
    birth: birth(1992, 12, 2, 22),
    concern: "other",
    doors: 1,
    captions: {
      hook: ["마음속 물음을 안고 온 오늘"],
      nature: ["초겨울을 지나 흐르는 큰 강이에요", "닮은 사람과 배움이 함께 흘러요"],
      burden: ["책임과 남의 기대가 물길을 막기도 해요", "그럴 땐 천천히 돌아 흘러요"],
      concern: ["잔잔한 물에 마음을 비춰 보아요", "답은 천천히 떠오르기도 해요"],
      meeting: ["나무 기운은 표현할 힘을 보태 줘요", "하고 싶은 말을 글로 적어 보세요"],
      decade: ["지금 대운은 조금 보탬이 되는 흐름이에요", "조금씩 넓혀 가도 좋아요"],
      months: ["이번 달엔 조금씩 넓혀 보아요"],
      ritual: ["오늘은 화분 하나를 돌봐요"],
    },
  },
  {
    key: "field-work",
    birth: birth(1985, 5, 30, 11),
    concern: "work",
    captions: {
      hook: ["일 고민을 안고 온 오늘"],
      nature: ["초여름 햇살을 받는 너른 밭이에요", "닮은 동료와 배움이 힘이 돼요"],
      burden: ["맡은 책임이 무겁게 느껴질 수 있어요", "짐을 나눌 사람을 찾아보아요"],
      concern: ["작업대 위 도구 하나에 집중해요", "한 번에 하나씩이면 충분해요"],
      meeting: ["물 기운은 결과를 내는 힘을 보태요", "현실 감각이 좋은 사람과 함께해요"],
      decade: ["지금 대운은 엇갈리는 흐름이에요", "넓히기보다 다지면 좋아요"],
      months: ["석 달 동안 달마다 할 일을 골라 봤어요", "이번 달엔 먼저 움직여 보아요"],
      ritual: ["오늘은 물 한 잔을 천천히 마셔요"],
    },
  },
  {
    key: "gem-people",
    birth: birth(1993, 8, 8, 8),
    concern: "people",
    captions: {
      hook: ["사람 고민을 안고 온 오늘"],
      nature: ["초가을 빛을 머금은 보석이에요", "닮은 사람과 어른의 도움이 받쳐 줘요"],
      burden: ["책임과 남의 기대가 뜨겁게 느껴져요", "잠깐 식혀 가며 걸어도 괜찮아요"],
      concern: ["짐을 나눠 들면 길이 가벼워져요", "함께 걷는 속도를 맞춰 봐요"],
      meeting: ["물 기운은 표현할 힘을 맑게 해 줘요", "마음을 말로 꺼내 보는 연습을 해요"],
      decade: ["지금 대운은 보탬이 되는 흐름이에요", "움직여 보기 좋은 때예요"],
      months: ["달마다 할 일을 하나씩 골라 봤어요", "이번 달엔 한 걸음 넓혀 보아요"],
      ritual: ["오늘은 물을 넉넉히 마셔요", "고마운 사람에게 안부를 전해요"],
    },
  },
];

/** 문 수에 따른 달마다 할 일 장면 길이·이름(@paseo/content buildStoryboard와 같은 규칙) */
export function monthsScenePlan(count: number): { seconds: number; name: string } {
  return { seconds: count === 3 ? 7 : count === 2 ? 6 : 5, name: monthsSceneName(count) };
}

/** 견본 하나를 영상 입력으로 만든다. */
export function buildSampleProps(definition: SampleDefinition): VideoProps {
  const reading = computeReading(definition.birth, SAMPLE_REFERENCE_DATE, definition.key);
  const concern = definition.concern ? { kind: definition.concern, hasText: false } : null;
  const storyboard = buildStoryboard(reading, concern);
  if (!storyboard) throw new Error(`견본 ${definition.key}: 배역이 없어요`);
  const script = {
    scenes: storyboard.scenes.map((plan) => ({ id: plan.id, lines: definition.captions[plan.id] ?? [] })),
  };
  const props = buildVideoProps(reading, definition.concern, storyboard, script);
  const doors = definition.doors;
  const withDoors =
    doors === undefined
      ? props
      : {
          ...props,
          doors: props.doors.slice(0, doors),
          scenes:
            doors === 0
              ? props.scenes.filter((scene) => scene.id !== "months")
              : props.scenes.map((scene) =>
                  scene.id === "months" ? { ...scene, ...monthsScenePlan(doors) } : scene,
                ),
        };
  return definition.noHelpCard ? { ...withDoors, helpCard: null } : withDoors;
}

/** 견본 전체(key → 입력). 정지 화면 스크립트·테스트용이라 부를 때 계산한다. */
export function allSampleProps(): Record<string, VideoProps> {
  return Object.fromEntries(
    SAMPLE_DEFINITIONS.map((definition) => [definition.key, buildSampleProps(definition)]),
  );
}

const first = SAMPLE_DEFINITIONS[0];
if (!first) throw new Error("견본이 없어요");
/** 컴포지션 기본 입력 */
export const sampleProps: VideoProps = buildSampleProps(first);
