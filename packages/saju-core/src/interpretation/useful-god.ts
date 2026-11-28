// 적천수 · 억부 용신과 다섯 역할. 02 문서 3.4절.
import type { Element } from "../types.ts";
import { type Category, categoryOfElement, controlledBy, generatedBy, generates } from "./tables.ts";
import type { Role, RoleName } from "./types.ts";

/** 용신 후보·오행 흐름으로 칠 최소 무게 */
export const FLOW_MINIMUM = 0.5;

/** 신강·신약의 까닭(cause)과 용신 무리. */
export function pickUseful(
  byCategory: Record<Category, number>,
  strong: boolean,
): { cause: Category; useful: Category } {
  let cause: Category;
  let order: readonly [Category, ...Category[]];
  if (strong) {
    cause = byCategory.인성 > byCategory.비겁 ? "인성" : "비겁";
    order = cause === "인성" ? ["재성", "식상", "관성"] : ["관성", "식상", "재성"];
  } else {
    // 무게가 가장 큰 것, 동점이면 이 순서에서 앞선 것
    cause = "관성";
    for (const category of ["식상", "재성"] as const) {
      if (byCategory[category] > byCategory[cause]) cause = category;
    }
    order = cause === "재성" ? ["비겁", "인성"] : ["인성", "비겁"];
  }
  const useful =
    order.find((category) => byCategory[category] >= FLOW_MINIMUM) ??
    order.find((category) => byCategory[category] > 0) ??
    order[0];
  return { cause, useful };
}

/** 용신을 낳는 오행이 희신, 누르는 오행이 기신, 기신을 낳는 오행이 구신, 용신이 낳는 오행이 한신. */
export function rolesFor(dayElement: Element, usefulElement: Element): Record<RoleName, Role> {
  const role = (element: Element): Role => ({ element, category: categoryOfElement(dayElement, element) });
  const avoid = controlledBy(usefulElement);
  return {
    용신: role(usefulElement),
    희신: role(generatedBy(usefulElement)),
    기신: role(avoid),
    구신: role(generatedBy(avoid)),
    한신: role(generates(usefulElement)),
  };
}

/** 그 오행이 맡은 역할. 다섯 역할의 오행은 서로 달라 항상 하나다. */
export function roleOfElement(roles: Record<RoleName, Role>, element: Element): RoleName {
  for (const name of ["용신", "희신", "기신", "구신", "한신"] as const) {
    if (roles[name].element === element) return name;
  }
  throw new RangeError(`no role for ${element}`);
}
