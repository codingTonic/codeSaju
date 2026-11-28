// 절기와 두 시계 (01-calendar.md 3~5절).
// 출생·기준 시각은 한국 표준시(UTC+9 고정) 벽시계, lunar-javascript의 절기 표는 UTC+8(베이징 시각)이다.
import type { Boundary } from "../types.ts";
import type { WallClock } from "./dates.ts";
import { type JieQi, type Lunar, Solar } from "./lunar.ts";

const JIE_KO: Readonly<Record<string, string>> = {
  立春: "입춘",
  惊蛰: "경칩",
  驚蟄: "경칩",
  清明: "청명",
  立夏: "입하",
  芒种: "망종",
  芒種: "망종",
  小暑: "소서",
  立秋: "입추",
  白露: "백로",
  寒露: "한로",
  立冬: "입동",
  大雪: "대설",
  小寒: "소한",
};

export function toSolar(clock: WallClock): Solar {
  return Solar.fromYmdHms(clock.year, clock.month, clock.day, clock.hour, clock.minute, clock.second);
}

/** KST 벽시계를 1시간 당겨 UTC+8 절기 표와 비교한다. 연주·월주·이전/다음 節은 여기서만 얻는다. */
export function termLunar(kst: Solar): Lunar {
  return kst.nextHour(-1).getLunar();
}

/** 절기 표 시각(UTC+8)을 KST로 */
export function jieSolarKst(jie: JieQi): Solar {
  return jie.getSolar().nextHour(1);
}

export function jieBoundary(jie: JieQi): Boundary {
  const name = jie.getName();
  return { name: JIE_KO[name] ?? name, datetime: jieSolarKst(jie).toYmdHms() };
}
