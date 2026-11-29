// 미리보기·정지 화면 확인용 견본 입력. 실제 계산(computeReading + buildStoryboard)에 손으로 쓴 자막을 얹었다.
// 자막은 자막 규칙을 지킨다: 해요체, 한자 0자, 줄당 12~22자, 장면 합계 상한, 아라비아 숫자 0자,
// '대운'은 지금의 대운 장면에만(그 장면에는 꼭) · '십 년'·'열 해' 없음, 달마다 할 일 장면은 절기 이름 대신 '이번 달'
// (W07·W21 — test/sample-props.test.ts). 기운 장면은 기운 이름보다 생활의 뜻으로 말한다(P15).
// P20 장면 직무: 첫 장면 = 고민 낱말 + 이름(없으면 이 사람만의 사실 하나), 타고난 모습 = 개수 한 줄 + 힘의 균형 한 줄,
// 무거운 짐 = 개수·역할 + 덜어 내는 말(위로는 여기서만), 고민 = 태어난 달의 모양 + 남겨 둘 것, 돕는 기운 = '이럴 때' + 기운 낱말,
// 대운 = 흐름 + 계산이 고른 대비, 맺음 = 이번 달 할 일과 같은 방향의 오늘 행동 하나.
// 정답 입력은 늘 세 문·도움 카드가 있어, 문이 적은 경우와 도움 카드가 없는 경우는 실제 결과를 줄여 만든다(variant).
import {
  buildStoryboard,
  type ConcernKind,
  computeReading,
  monthsSceneName,
  monthsSeconds,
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
      hook: ["연애 고민을 안고 온 늦여름 등불이에요"],
      nature: ["닮은 동료의 불이 셋이나 돼요", "곁의 사람과 배움이 힘이 되는 편이에요"],
      burden: ["책임의 물이 둘, 어깨가 무거워요", "알맞게 지면 나를 다잡아 줘요"],
      concern: ["마음을 먼저 챙겨 줄 때 힘이 나요", "나도 보살핌을 받는 자리를 남겨 둬요"],
      meeting: ["쉽게 지칠 때 나무 기운이 쉼을 줘요", "키워 주는 어른 곁에 머물러 보세요"],
      decade: ["지금 대운은 엇갈리는 흐름이에요", "다음 대운은 한결 편안해져요"],
      months: ["이번 달엔 조금씩 넓혀 보아요", "새해 첫 달엔 힘쓸 곳을 골라요"],
      ritual: ["오늘은 배우고 싶던 것 하나를 찾아봐요"],
    },
  },
  {
    key: "tree-none",
    birth: birth(1986, 4, 20, 19),
    concern: null,
    captions: {
      hook: ["동료 같은 나무가 셋이나 있어요"],
      nature: ["나무가 셋, 책임의 쇠는 겉에 없어요", "곁의 사람이 실제로 힘이 되는 편이에요"],
      burden: ["겉에 없는 책임이 아직은 무거워요", "한꺼번에 다 지지 않아도 괜찮아요"],
      meeting: ["일이 흐트러질 때 쇠가 기준을 세워요", "알맞은 책임은 나를 세우는 힘이 돼요"],
      decade: ["지금 대운은 골라서 힘을 쓰는 때예요", "다음 대운은 한결 편안한 길이에요"],
      months: ["이번 달엔 힘쓸 곳을 골라 보아요", "다음 달엔 먼저 움직여 보아요"],
      ritual: ["오늘은 꼭 할 일 하나만 정해 봐요"],
    },
  },
  {
    key: "dew-money",
    birth: birth(1988, 10, 5, 20),
    concern: "money",
    doors: 2,
    captions: {
      hook: ["돈 고민을 안고 온 가을 이슬이에요"],
      nature: ["책임과 규칙의 흙이 셋이에요", "혼자서도 꿋꿋이 버티는 편이에요"],
      burden: ["맡은 책임이 셋, 많은 편이에요", "그래도 크게 흔들리지는 않아요"],
      concern: ["배우고 준비하는 데 돈이 나가기 쉬워요", "더 벌고 굴리는 쪽에도 자리를 남겨 둬요"],
      meeting: ["속도가 앞설 때 불이 현실 감각을 줘요", "결과를 함께 챙기는 사람과 의논해요"],
      decade: ["지금 대운은 엇갈리는 흐름이에요", "맡을 일을 골라 힘을 아껴 봐요"],
      months: ["이번 달엔 지출을 골라 써요", "다음 달도 같은 기준을 지켜요"],
      ritual: ["오늘 쓴 돈 하나를 적어 봐요"],
    },
  },
  {
    key: "river-other",
    birth: birth(1992, 12, 2, 22),
    concern: "other",
    doors: 1,
    captions: {
      hook: ["마음속 물음을 안고 온 큰 강이에요"],
      nature: ["닮은 동료 같은 물이 다섯이에요", "혼자서도 넉넉히 버티는 편이에요"],
      burden: ["겉엔 없는 책임도 쌓이면 무거워요", "한 번에 하나씩만 맡아도 돼요"],
      concern: ["마음먹은 일은 작게 시작하기 좋아요", "잔잔할 때 첫걸음을 떼어 봐요"],
      meeting: ["고집이 앞설 때 나무가 숨통을 틔워요", "하고 싶은 말을 글로 적어 보세요"],
      decade: ["지금 대운은 조금씩 거들어 줘요", "돕는 나무 기운은 생활에서 채워요"],
      months: ["이번 달엔 조금씩 넓혀 보아요"],
      ritual: ["오늘은 하고 싶은 일을 조금 해 봐요"],
    },
  },
  {
    key: "field-work",
    birth: birth(1985, 5, 30, 11),
    concern: "work",
    captions: {
      hook: ["일 고민을 안고 온 초여름 밭이에요"],
      nature: ["배움과 돌봄의 불이 셋이에요", "곁의 힘은 알맞을 때 더 좋은 편이에요"],
      burden: ["책임 하나가 유독 무겁게 느껴져요", "혼자 다 지지 않아도 괜찮아요"],
      concern: ["자료를 배우고 정리할 때 힘이 나요", "결과를 챙기는 자리도 남겨 둬요"],
      meeting: ["조급해질 때 물이 현실 감각을 줘요", "숫자를 차분히 따져 보는 시간을 둬요"],
      decade: ["지금 대운은 엇갈리는 흐름이에요", "물 기운은 생활에서 채워 가요"],
      months: ["이번 달엔 먼저 움직여 보아요", "새해 첫 달엔 조금씩 넓혀 봐요"],
      ritual: ["오늘 끝낼 일 하나를 먼저 마쳐요"],
    },
  },
  {
    key: "gem-people",
    birth: birth(1993, 8, 8, 8),
    concern: "people",
    captions: {
      hook: ["사람 고민을 안고 온 초가을 보석이에요"],
      nature: ["나와 닮은 쇠가 다섯이나 돼요", "혼자서도 중심을 잘 잡는 편이에요"],
      burden: ["겉엔 없는 책임이 더 뜨겁게 느껴져요", "잠깐 내려놓아도 괜찮아요"],
      concern: ["또래와 나란히 설 때 마음이 편해요", "말로 먼저 다가가는 자리도 남겨요"],
      meeting: ["속도가 앞설 때 물이 말을 부드럽게 해요", "마음을 말로 꺼내는 연습을 해 보세요"],
      decade: ["지금 대운은 보탬이 되는 흐름이에요", "움직여 보기 좋은 때예요"],
      months: ["이번 달엔 한 걸음 넓혀 보아요", "새해 첫 달엔 속도를 조금 줄여요"],
      ritual: ["오늘 고마운 사람에게 안부를 전해요"],
    },
  },
];

/** 문 수에 따른 달마다 할 일 장면 길이·이름(@paseo/content buildStoryboard와 같은 규칙) */
export function monthsScenePlan(count: number): { seconds: number; name: string } {
  return { seconds: monthsSeconds(count), name: monthsSceneName(count) };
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
