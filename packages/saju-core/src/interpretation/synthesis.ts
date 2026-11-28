// 세 렌즈 겹쳐 보기(9절)와 영상의 갈림길 crossing(11절).
import type { Element } from "../types.ts";
import { categoryElements, categoryOf, ELEMENTS, isTenGod, unique } from "./tables.ts";
import type { Crossing, Force, LensName, Season, Structure, Synthesis, WantedKey } from "./types.ts";

const LENSES: readonly (readonly [WantedKey, LensName])[] = [
  ["적천수 억부", "억부"],
  ["궁통보감 조후", "조후"],
  ["자평진전 격국", "격국"],
];

/** 격의 돕는 글자가 가리키는 오행(중복 제거, 순서 유지). */
export function helperElements(dayElement: Element, structure: Pick<Structure, "helpers">): Element[] {
  const byCategory = categoryElements(dayElement);
  return unique(
    structure.helpers.map(({ target }) => byCategory[isTenGod(target) ? categoryOf(target) : target]),
  );
}

export function buildSynthesis(
  dayElement: Element,
  force: Pick<Force, "roles">,
  season: Pick<Season, "primaryElement">,
  structure: Pick<Structure, "helpers">,
): Synthesis {
  const wanted: Synthesis["wanted"] = {
    "적천수 억부": [force.roles.용신.element, force.roles.희신.element],
    "궁통보감 조후": [season.primaryElement],
    "자평진전 격국": helperElements(dayElement, structure),
  };
  const agree: Synthesis["agree"] = {};
  const allThree: Element[] = [];
  for (const element of ELEMENTS) {
    const seekers = LENSES.filter(([key]) => wanted[key].includes(element)).map(([, name]) => name);
    if (seekers.length === 2) agree[element] = seekers;
    if (seekers.length === 3) allThree.push(element);
  }
  return { wanted, agree, allThree };
}

/** 억부가 꺼리는 오행(기신·구신)을 다른 렌즈가 반기는 자리. 조후 1순위가 먼저, 다음이 격국. */
export function findConflict(
  force: Pick<Force, "roles">,
  season: Pick<Season, "primaryElement">,
  synthesis: Pick<Synthesis, "wanted">,
): Crossing["conflict"] {
  const avoided: Element[] = [force.roles.기신.element, force.roles.구신.element];
  if (avoided.includes(season.primaryElement)) return { lens: "조후", element: season.primaryElement };
  const element = synthesis.wanted["자평진전 격국"].find((wanted) => avoided.includes(wanted));
  return element === undefined ? null : { lens: "격국", element };
}

/**
 * conflict는 kind와 무관하게 항상 싣는다(kind가 agree여도 있을 수 있다, 결정 T8).
 * kind: 세 렌즈 일치 → agree, 충돌 → conflict, 두 렌즈 일치 → partial, 그 밖 → apart.
 */
export function buildCrossing(
  force: Pick<Force, "roles">,
  season: Pick<Season, "primaryElement">,
  synthesis: Synthesis,
): Crossing {
  const conflict = findConflict(force, season, synthesis);
  const shared = ELEMENTS.filter((element) => synthesis.agree[element] !== undefined);
  let kind: Crossing["kind"];
  if (synthesis.allThree.length > 0) kind = "agree";
  else if (conflict) kind = "conflict";
  else kind = shared.length > 0 ? "partial" : "apart";
  return { kind, agree: synthesis.allThree.length > 0 ? synthesis.allThree : shared, conflict };
}
