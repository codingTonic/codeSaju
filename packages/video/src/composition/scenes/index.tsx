// 장면 id → 장면 컴포넌트.
import type { SceneId } from "@paseo/content";
import type { ComponentType } from "react";
import type { SceneProps } from "./common.tsx";
import { ConcernScene } from "./concern.tsx";
import { CrossroadsScene, DoorsScene, MeadowScene } from "./journey.tsx";
import { MeetingScene } from "./meeting.tsx";
import { BurdenScene, HookScene, NatureScene } from "./opening.tsx";
import { RitualScene } from "./ritual.tsx";

export type { SceneProps } from "./common.tsx";

export const SCENE_COMPONENTS: Record<SceneId, ComponentType<SceneProps>> = {
  hook: HookScene,
  nature: NatureScene,
  burden: BurdenScene,
  concern: ConcernScene,
  meeting: MeetingScene,
  crossroads: CrossroadsScene,
  meadow: MeadowScene,
  doors: DoorsScene,
  ritual: RitualScene,
};
