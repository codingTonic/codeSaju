// 도우미(같은 오행의 띠·해·달). 02 문서 b1·b3절.
import type { Element } from "../../types.ts";
import { at, BRANCHES, branchElement } from "../tables.ts";

const ZODIAC = ["쥐", "소", "호랑이", "토끼", "용", "뱀", "말", "양", "원숭이", "닭", "개", "돼지"] as const;
const ELEMENT_MONTHS: Record<Element, string> = {
  목: "2월 초~4월 초",
  화: "5월 초~7월 초",
  토: "1·4·7·10월 무렵(계절이 바뀌는 달)",
  금: "8월 초~10월 초",
  수: "11월 초~1월 초",
};
/** 태어난 해 앞뒤로 보는 햇수 */
const HELPER_SPAN = 12;

export interface Helper {
  element: Element;
  zodiac: string[];
  years: number[];
  months: string;
}

/**
 * 해는 양력 연도 숫자로만 센다(지지 = (연도 − 4) mod 12). 입춘을 보지 않는다(결정 T6: 원본 코드대로).
 */
export function helperFor(element: Element, birthYear: number): Helper {
  const branchOfYear = (year: number) => at(BRANCHES, (((year - 4) % 12) + 12) % 12);
  const years: number[] = [];
  for (let year = birthYear - HELPER_SPAN; year <= birthYear + HELPER_SPAN; year += 1) {
    if (branchElement(branchOfYear(year)) === element) years.push(year);
  }
  return {
    element,
    zodiac: ZODIAC.filter((_, index) => branchElement(at(BRANCHES, index)) === element),
    years,
    months: ELEMENT_MONTHS[element],
  };
}
