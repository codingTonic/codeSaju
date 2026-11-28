// 운의 합·충을 쉬운 말로. 02 문서 10.5절(글쓰기 규칙 03 W09와 짝): 글쓴이 자료에는 관계 이름을 넣지 않는다.
import type { LuckRelation } from "./types.ts";

const SEAT_WORDS: Record<string, string> = {
  year: "태어난 해",
  month: "태어난 달",
  day: "태어난 날",
  time: "태어난 시",
};
const KIND_WORDS: Record<string, string> = {
  합: "묶이는",
  충: "부딪히는",
  형: "긴장하는",
  해: "서운함이 쌓이는",
  파: "어긋나는",
};

type Tie = Pick<LuckRelation, "name" | "with"> & { label?: string };

/** 관계 하나 → (누구와, 어떻게). */
function plainTie(relation: Tie): [string, string[]] {
  if (relation.with === "chart") {
    // 오행은 label 끝 괄호 안의 글자
    const label = relation.label ?? "";
    const open = label.lastIndexOf("(");
    const rest = open < 0 ? null : label.slice(open + 1);
    const close = rest === null ? -1 : rest.indexOf(")");
    const element = rest !== null && close >= 0 ? rest.slice(0, close) : "";
    return [`타고난 사주의 두 글자와 모여 ${element} 기운을`, ["이루는"]];
  }
  const seat = SEAT_WORDS[relation.with] ?? "타고난 사주";
  // 이름의 셋째 글자부터 종류 글자만 본다(괄호·공백·나머지 글자는 무시)
  const kinds = [...relation.name].slice(2).flatMap((char) => KIND_WORDS[char] ?? []);
  return [`${seat}의 글자와`, kinds.length > 0 ? kinds : ["얽히는"]];
}

/** 운 기둥의 관계들을 만나는 자리마다 한 줄로. 같은 자리의 천간·지지 관계는 합친다. */
export function plainTies(relations: readonly Tie[]): string[] {
  const merged = new Map<string, string[]>();
  for (const relation of relations) {
    const [withWord, kinds] = plainTie(relation);
    const have = merged.get(withWord);
    if (!have) {
      merged.set(withWord, [...kinds]);
      continue;
    }
    for (const kind of kinds) {
      if (!have.includes(kind)) have.push(kind);
    }
  }
  return [...merged].map(([withWord, kinds]) => `${withWord} ${kinds.join("·")} 관계`);
}
