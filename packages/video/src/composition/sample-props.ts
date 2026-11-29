// 미리보기·정지 화면 확인용 견본 입력. 실제 계산(computeReading + buildStoryboard)에 손으로 쓴 자막을 얹었다.
// 자막은 자막 규칙을 지킨다: 해요체, 한자 0자, 줄당 12~22자, 장면 합계 상한, 숫자는 자막 허용 연도만, 10년은 '십 년'
// (십 년이 처음 나오는 장면 decadeScene은 '십 년 대운', 뒤 장면은 '십 년'이나 '대운'),
// 문 장면은 절기 이름 대신 '이번 달·다음 달·새해 첫 달'(W21 — test/sample-props.test.ts).
// 정답 입력은 늘 세 문·도움 카드가 있어, 문이 적은 경우와 도움 카드가 없는 경우는 실제 결과를 줄여 만든다(variant).
import { buildStoryboard, type ConcernKind, computeReading, type SceneId } from "@paseo/content";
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
      nature: ["늦여름 저녁에 켜진 등불이에요", "곁에는 불과 나무가 함께 있어요"],
      burden: ["물 기운이 짐처럼 느껴졌을 수 있어요", "어린 시절 십 년 대운의 환경이었어요"],
      concern: ["마음 사이의 거리를 재 보는 때예요", "서두르지 않아도 괜찮아요"],
      meeting: ["나무 기운을 만나면 불이 밝아져요", "봄의 초록이 곁을 데워 줘요"],
      crossroads: ["2025년부터 이어지는 십 년이에요", "길을 골라 힘을 쓰면 좋아요"],
      doors: ["이번 달과 다음 달엔 조금 넓혀요", "새해 첫 달엔 고르게 숨을 골라요"],
      ritual: ["오늘은 화분에 물을 주어 보아요", "초록 잎을 곁에 두어요"],
    },
  },
  {
    key: "tree-none",
    birth: birth(1986, 4, 20, 19),
    concern: null,
    captions: {
      hook: ["엇갈리는 길 위의 큰 나무"],
      nature: ["늦봄 숲에서 가장 큰 나무예요", "물과 나무가 곁을 지켜 줘요"],
      burden: ["쇠 기운이 짐처럼 느껴질 수 있어요", "2011년부터 이어진 십 년 대운이에요"],
      meeting: ["쇠 기운을 만나면 줄기가 단단해져요", "가을바람이 가지를 가볍게 해요"],
      crossroads: ["2021년부터 이어진 지금의 대운이에요", "한쪽씩 골라 걸어 보아요"],
      meadow: ["2031년부터 십 년은 들판이 넓어요", "숨을 고르며 천천히 걸어요"],
      doors: ["이번 달엔 고르게, 다음 달엔 넓혀요", "새해 첫 달엔 조금씩 나아가요"],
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
      nature: ["가을 한가운데 맺힌 이슬이에요", "물과 쇠가 곁에서 힘이 돼요"],
      burden: ["흙 기운이 짐처럼 느껴질 수 있어요", "2028년부터 십 년 대운을 살펴봐요"],
      concern: ["새는 곳을 먼저 막아 보는 때예요", "기울기를 천천히 맞춰 봐요"],
      meeting: ["불 기운을 만나면 이슬이 반짝여요", "따뜻한 볕이 곁을 데워 줘요"],
      crossroads: ["2018년부터 십 년의 끝자락이에요", "다음 길을 미리 살펴봐요"],
      doors: ["이번 달과 다음 달엔 숨을 골라요", "작은 지출부터 살펴봐요"],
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
      nature: ["초겨울을 지나 흐르는 큰 강이에요", "물과 쇠가 함께 흘러요"],
      burden: ["흙 기운이 물길을 막는 듯할 때가 있어요", "그럴 땐 천천히 돌아 흘러요"],
      concern: ["잔잔한 물에 마음을 비춰 보아요", "답은 천천히 떠오르기도 해요"],
      meeting: ["나무 기운을 만나면 강가가 푸르러요", "봄의 새싹이 물길을 반겨요"],
      crossroads: ["2021년부터 이어진 십 년 대운이에요", "조금씩 보탬이 되는 흐름이에요"],
      doors: ["이번 달엔 물길을 고르게 다듬어요"],
      ritual: ["오늘은 화분 하나를 돌봐요"],
    },
  },
  {
    key: "field-work",
    birth: birth(1985, 5, 30, 11),
    concern: "work",
    captions: {
      hook: ["일 고민을 안고 온 오늘"],
      nature: ["초여름 햇살을 받는 너른 밭이에요", "흙과 불이 곁에서 힘이 돼요"],
      burden: ["나무 기운이 짐처럼 느껴질 수 있어요", "2007년부터 십 년 대운을 떠올려요"],
      concern: ["작업대 위 도구 하나에 집중해요", "한 번에 하나씩이면 충분해요"],
      meeting: ["물 기운을 만나면 밭이 촉촉해져요", "겨울의 쉼이 다음 일을 도와요"],
      crossroads: ["2017년부터 십 년의 갈림길이에요", "힘을 쓸 곳을 골라 보아요"],
      doors: ["이번 달과 다음 달은 보탬이 돼요", "새해 첫 달에도 조금씩 힘이 붙어요"],
      ritual: ["오늘은 물 한 잔을 천천히 마셔요"],
    },
  },
  {
    key: "gem-people",
    birth: birth(1993, 8, 8, 8),
    concern: "people",
    captions: {
      hook: ["사람 고민을 안고 온 오늘"],
      nature: ["초가을 빛을 머금은 보석이에요", "쇠와 흙이 곁에서 받쳐 줘요"],
      burden: ["불 기운이 짐처럼 느껴질 수 있어요", "2043년부터 십 년 대운엔 쉬어 가요"],
      concern: ["짐을 나눠 들면 길이 가벼워져요", "함께 걷는 속도를 맞춰 봐요"],
      meeting: ["물 기운을 만나면 보석이 맑아져요", "겨울 냇물이 먼지를 씻어 줘요"],
      crossroads: ["2023년부터 십 년의 길 위예요", "보탬이 되는 흐름이 이어져요"],
      doors: ["이번 달과 다음 달엔 한 걸음 넓혀요", "새해 첫 달엔 속도를 줄여요"],
      ritual: ["오늘은 물을 넉넉히 마셔요", "고마운 사람에게 안부를 전해요"],
    },
  },
];

/** 문 수에 따른 문 장면 길이·이름(@paseo/content buildStoryboard와 같은 규칙) */
export function doorsScenePlan(count: number): { seconds: number; name: string } {
  return {
    seconds: count === 3 ? 7 : count === 2 ? 6 : 5,
    name: count === 3 ? "다가오는 세 문" : "다가오는 문",
  };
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
              ? props.scenes.filter((scene) => scene.id !== "doors")
              : props.scenes.map((scene) =>
                  scene.id === "doors" ? { ...scene, ...doorsScenePlan(doors) } : scene,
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
