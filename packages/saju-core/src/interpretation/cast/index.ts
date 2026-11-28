// 영상 배역층. 02 문서 02b장.
import type { Chart } from "../../types.ts";
import type { Luck, Story } from "../types.ts";
import { buildCast, type Cast } from "./cast.ts";
import { reportWindows } from "./windows.ts";

export { allowedYears, referenceYear } from "./allowed-years.ts";
export { buildCast, type Cast, type CastDecade, elementWord, withWindows } from "./cast.ts";
export { type Helper, helperFor } from "./helper.ts";
export { type ConcernKind, FIFTEEN_SCENE_IDS, kindScene, reportSceneIds } from "./scenes.ts";
export { isYmd, reportWindows, WINDOW_COUNT, type WindowItem } from "./windows.ts";

/** cast.jsonl 한 줄. */
export interface CastRow {
  id: string;
  cast: Cast | null;
  windows: string[];
}

/** 차트의 월운(렌즈가 붙은 것)을 세 문이 읽는 모양으로. */
export function windowItems(chart: Pick<Chart, "monthly">, luck: Pick<Luck, "monthly">) {
  return chart.monthly.map((month, index) => ({
    start: { name: month.start.name, date: month.start.datetime.slice(0, 10) },
    end: { date: month.end.datetime.slice(0, 10) },
    lens: luck.monthly[index] ?? null,
  }));
}

/**
 * 배역과 리포트 영상의 세 문. `recompute`는 저장된 월운으로 셋을 못 채울 때만 불린다
 * (기준일로 월운 세 칸을 다시 계산해 렌즈를 붙인 것을 돌려줘야 한다).
 */
export function buildCastRow(
  chart: Pick<Chart, "monthly">,
  story: Story,
  luck: Pick<Luck, "monthly">,
  recompute?: () => readonly unknown[] | null,
): CastRow {
  return {
    id: story.id,
    cast: buildCast(story),
    windows: reportWindows(windowItems(chart, luck), recompute),
  };
}
