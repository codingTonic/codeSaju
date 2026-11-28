// 자평진전 · 격국. 02 문서 5절.
import { categoryOfStem, godOf, isVisible, type Natal, presenceText, type Target, where } from "./natal.ts";
import { hiddenStems, isYangStem, mainStem } from "./tables.ts";
import type { NatalRelation, Structure, StructureCheck, StructureMode, StructureRule } from "./types.ts";

const STORAGE_BRANCHES = "辰戌丑未";

interface Rule {
  mode: StructureMode;
  helpers: readonly Target[];
  breakers: readonly Target[];
}

/** 격별 순용/역용, 돕는 글자(상신)와 깨는 글자. */
export const STRUCTURE_RULES: Record<StructureRule, Rule> = {
  정관: { mode: "순용", helpers: ["재성", "인성"], breakers: ["상관", "편관"] },
  칠살: { mode: "역용", helpers: ["식신", "인성"], breakers: ["재성", "정관"] },
  재: { mode: "순용", helpers: ["식상", "관성"], breakers: ["비겁"] },
  인수: { mode: "순용", helpers: ["관성"], breakers: ["재성"] },
  식신: { mode: "순용", helpers: ["재성"], breakers: ["편인"] },
  상관: { mode: "역용", helpers: ["재성", "인성"], breakers: ["정관"] },
  양인: { mode: "역용", helpers: ["관성"], breakers: [] },
  록겁: { mode: "별도 취용", helpers: ["관성", "재성", "식상"], breakers: [] },
};

const RULE_OF: Record<string, StructureRule> = {
  정관격: "정관",
  편관격: "칠살",
  정재격: "재",
  편재격: "재",
  정인격: "인수",
  편인격: "인수",
  식신격: "식신",
  상관격: "상관",
  양인격: "양인",
  건록격: "록겁",
  월겁격: "록겁",
};

/** 격 이름과 투출 여부(5.1절). */
export function nameStructure(natal: Natal): { name: string; revealed: boolean } {
  const branch = natal.monthBranch;
  const mainGod = godOf(natal, mainStem(branch));
  const mainIsPeer = mainGod === "비견" || mainGod === "겁재";
  if (mainIsPeer && !STORAGE_BRANCHES.includes(branch)) {
    const name = mainGod === "비견" ? "건록격" : isYangStem(natal.dayStem) ? "양인격" : "월겁격";
    return { name, revealed: false };
  }
  // 월지 지장간을 본기부터 보며 천간에 같은 글자가 있고 비겁이 아닌 첫 번째가 투출
  const revealed = hiddenStems(branch).find(
    (stem) => natal.otherStems.some((seat) => seat.char === stem) && categoryOfStem(natal, stem) !== "비겁",
  );
  if (revealed !== undefined) return { name: `${godOf(natal, revealed)}격`, revealed: true };
  return { name: mainIsPeer ? "월겁격" : `${mainGod}격`, revealed: false };
}

function structureVerdict(helped: boolean, broken: boolean, mode: StructureMode): string {
  if (helped && !broken) return "성격 조건을 갖춘 편";
  if (helped) return "성격과 파격 요소가 함께 있는 편";
  if (broken) return "파격 요소가 두드러진 편";
  return mode === "순용" ? "돕는 글자와 깨는 글자가 모두 흐린 편" : "격을 다스릴 글자가 드러나지 않은 편";
}

export function buildStructure(natal: Natal, relations: readonly NatalRelation[]): Structure {
  const { name, revealed } = nameStructure(natal);
  const rule = RULE_OF[name];
  if (rule === undefined) throw new RangeError(`no rule for ${name}`);
  const { mode, helpers, breakers } = STRUCTURE_RULES[rule];
  const check = (targets: readonly Target[]): StructureCheck[] =>
    targets.map((target) => {
      const found = where(natal, target);
      return { target, visible: isVisible(found), presence: presenceText(found) };
    });
  const helperChecks = check(helpers);
  const breakerChecks = check(breakers);
  const notes: string[] = [];
  if (STORAGE_BRANCHES.includes(natal.monthBranch)) {
    notes.push("월지가 진·술·축·미라 여러 기운이 섞인 잡기 월령");
  }
  const clashed = relations
    .filter((r) => r.scope === "지지" && r.positions.includes("month") && r.name.includes("충") && r.adjacent)
    .map((r) => r.name);
  if (clashed.length > 0) notes.push(`월지가 ${clashed.join("·")}을 받아 격의 바탕이 흔들릴 수 있음`);
  return {
    name,
    rule,
    mode,
    revealed,
    verdict: structureVerdict(
      helperChecks.some((item) => item.visible),
      breakerChecks.some((item) => item.visible),
      mode,
    ),
    helpers: helperChecks,
    breakers: breakerChecks,
    notes,
  };
}
