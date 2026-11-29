// 영상 밖에서 쓰는 캐릭터 그림(카드 1 화면·카드 저장 그림 — 6단계 리뷰 U2). 프레임을 하나(STILL_FRAME)로 고정한 정지 그림이고
// Remotion을 불러오지 않는다(characters/는 순수 SVG와 wave.ts·glow.tsx만 쓴다). 웹은 "@paseo/video/character"로 가져온다.
import type { Element } from "@paseo/saju-core";
import { Character, type Expression } from "./composition/characters/index.tsx";

/** 정지 그림의 프레임: 열 캐릭터 모두 눈을 뜨고 흔들림이 가운데인 프레임(test/character.test.tsx). */
export const STILL_FRAME = 0;

/** 캐릭터 단위 좌표(땅 y=100, 머리 꼭대기 약 -112, 둘레의 빛 포함)를 담는 그림 칸. */
export const CHARACTER_VIEWBOX = { x: -150, y: -165, width: 300, height: 300 } as const;

export interface CharacterArtProps {
  stemKo: string;
  element: Element;
  /** 그림 이름(스크린 리더) — 예: "풀꽃" */
  name: string;
  /** 정사각 한 변(px). 생략하면 부모 폭을 따른다(width 100%) */
  size?: number;
  expression?: Expression;
}

export function CharacterArt({ stemKo, element, name, size, expression = "smile" }: CharacterArtProps) {
  const { x, y, width, height } = CHARACTER_VIEWBOX;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`${x} ${y} ${width} ${height}`}
      width={size ?? "100%"}
      height={size ?? "100%"}
      role="img"
      aria-label={name}
    >
      <Character
        stemKo={stemKo}
        element={element}
        frame={STILL_FRAME}
        x={0}
        y={100}
        scale={1}
        expression={expression}
      />
    </svg>
  );
}
