// 장면 순서(참고용: 장면 구성은 3단계에서 새로 설계한다). 02 문서 b5절.

export type ConcernKind = "love" | "work" | "money" | "people" | "other";

const KIND_SCENES: Record<ConcernKind, string> = {
  love: "facing",
  work: "workbench",
  money: "scales",
  people: "companions",
  other: "pond",
};

/** 고민 종류별 장면. */
export function kindScene(kind: ConcernKind): string {
  return KIND_SCENES[kind];
}

/** 리포트 영상의 장면 순서. */
export function reportSceneIds(kind: ConcernKind): string[] {
  return ["birth", "nature", "letter", "doors", "crossroads", kindScene(kind), "ritual"];
}

/** 열다섯 문항 영상의 장면 순서. */
export const FIFTEEN_SCENE_IDS = [
  "birth",
  "nature",
  "companions",
  "hardship",
  "meeting",
  "crossroads",
  "meadow",
  "ritual",
] as const;
