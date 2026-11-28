// 한국에서 실제로 쓰인 시계의 역사 (IANA tzdata 2025b `Asia/Seoul`: Zone 줄과 Rule ROK).
// 실행 환경의 ICU 판에 기대지 않도록 표로 적어 둔다. 테스트가 Node의 Intl(`timeZone: "Asia/Seoul"`)과 대조한다.
//
//   Zone Asia/Seoul  8:27:52 -    LMT   1908 Apr  1
//                    8:30    -    KST   1912 Jan  1
//                    9:00    -    JST   1945 Sep  8
//                    9:00    ROK  K%sT  1954 Mar 21
//                    8:30    ROK  K%sT  1961 Aug 10
//                    9:00    ROK  K%sT
//   Rule ROK: 1948~51, 1955~60(표준시 8:30 위에 +1시간), 1987~88 서머타임

export const KST_OFFSET_SECONDS = 9 * 3600;

export type OffsetKind = "standard" | "dst" | "meridian-127.5" | "lmt";

export interface OffsetPeriod {
  /** 이 시계가 시작된 순간(UTC, 1970-01-01부터 센 초). 첫 줄은 −Infinity */
  startsAtUtc: number;
  /** UTC와의 차(초) */
  offsetSeconds: number;
  kind: OffsetKind;
}

const LMT = 8 * 3600 + 27 * 60 + 52;
const H0830 = 8 * 3600 + 30 * 60;
const H0900 = KST_OFFSET_SECONDS;

function period(startsAtUtc: string | null, offsetSeconds: number, kind: OffsetKind): OffsetPeriod {
  return {
    startsAtUtc: startsAtUtc === null ? Number.NEGATIVE_INFINITY : Date.parse(startsAtUtc) / 1000,
    offsetSeconds,
    kind,
  };
}

/** 서머타임 한 철: 시작·끝 순간(UTC)과 그 앞뒤의 표준 시계 */
function summer(startUtc: string, endUtc: string, standard: number): OffsetPeriod[] {
  return [
    period(startUtc, standard + 3600, "dst"),
    period(endUtc, standard, standard === H0900 ? "standard" : "meridian-127.5"),
  ];
}

/** 시간순. 주석은 그때 한국 벽시계로 본 전환 시각 */
export const SEOUL_OFFSET_PERIODS: readonly OffsetPeriod[] = [
  period(null, LMT, "lmt"),
  period("1908-03-31T15:32:08Z", H0830, "meridian-127.5"), // 1908-04-01 00:00 → 00:02:08
  period("1911-12-31T15:30:00Z", H0900, "standard"), // 1912-01-01 00:00 → 00:30
  ...summer("1948-05-31T15:00:00Z", "1948-09-12T14:00:00Z", H0900), // 06-01 00:00 → 01:00, 09-13 00:00 → 09-12 23:00
  ...summer("1949-04-02T15:00:00Z", "1949-09-10T14:00:00Z", H0900), // 04-03 ~ 09-11 00:00
  ...summer("1950-03-31T15:00:00Z", "1950-09-09T14:00:00Z", H0900), // 04-01 ~ 09-10 00:00
  ...summer("1951-05-05T15:00:00Z", "1951-09-08T14:00:00Z", H0900), // 05-06 ~ 09-09 00:00
  period("1954-03-20T15:00:00Z", H0830, "meridian-127.5"), // 1954-03-21 00:00 → 03-20 23:30
  ...summer("1955-05-04T15:30:00Z", "1955-09-08T14:30:00Z", H0830), // 05-05 ~ 09-09 00:00
  ...summer("1956-05-19T15:30:00Z", "1956-09-29T14:30:00Z", H0830), // 05-20 ~ 09-30 00:00
  ...summer("1957-05-04T15:30:00Z", "1957-09-21T14:30:00Z", H0830), // 05-05 ~ 09-22 00:00
  ...summer("1958-05-03T15:30:00Z", "1958-09-20T14:30:00Z", H0830), // 05-04 ~ 09-21 00:00
  ...summer("1959-05-02T15:30:00Z", "1959-09-19T14:30:00Z", H0830), // 05-03 ~ 09-20 00:00
  ...summer("1960-04-30T15:30:00Z", "1960-09-17T14:30:00Z", H0830), // 05-01 ~ 09-18 00:00
  period("1961-08-09T15:30:00Z", H0900, "standard"), // 1961-08-10 00:00 → 00:30
  ...summer("1987-05-09T17:00:00Z", "1987-10-10T17:00:00Z", H0900), // 05-10 02:00 → 03:00, 10-11 03:00 → 02:00
  ...summer("1988-05-07T17:00:00Z", "1988-10-08T17:00:00Z", H0900), // 05-08 02:00 → 03:00, 10-09 03:00 → 02:00
];

export type WallClockStatus = "normal" | "nonexistent" | "ambiguous";

/**
 * 그때 한국 벽시계(1970-01-01부터 센 초, 시간대 없이)에 해당하는 시계를 찾는다.
 * - 두 번 있었던 시각(시계를 뒤로 돌린 직후): 먼저 온 쪽(돌리기 전 시계).
 * - 없던 시각(시계를 앞으로 돌려 건너뛴 구간): 돌리기 전 시계로 읽는다.
 * Python zoneinfo의 기본값(fold=0)과 같은 규칙이다.
 */
export function resolveSeoulWallClock(wallSeconds: number): {
  period: OffsetPeriod;
  status: WallClockStatus;
} {
  const containing: OffsetPeriod[] = [];
  let lastStarted = SEOUL_OFFSET_PERIODS[0];
  SEOUL_OFFSET_PERIODS.forEach((candidate, index) => {
    const utc = wallSeconds - candidate.offsetSeconds;
    const endsAtUtc = SEOUL_OFFSET_PERIODS[index + 1]?.startsAtUtc ?? Number.POSITIVE_INFINITY;
    if (utc >= candidate.startsAtUtc) lastStarted = candidate;
    if (utc >= candidate.startsAtUtc && utc < endsAtUtc) containing.push(candidate);
  });
  const first = containing[0] ?? lastStarted;
  if (first === undefined) throw new RangeError("시간대 표가 비어 있습니다.");
  const status = containing.length === 0 ? "nonexistent" : containing.length === 1 ? "normal" : "ambiguous";
  return { period: first, status };
}

/** "+08:30", "+08:27:52" */
export function formatUtcOffset(offsetSeconds: number): string {
  const two = (value: number) => String(value).padStart(2, "0");
  const hours = Math.floor(offsetSeconds / 3600);
  const minutes = Math.floor((offsetSeconds % 3600) / 60);
  const seconds = offsetSeconds % 60;
  return `+${two(hours)}:${two(minutes)}${seconds ? `:${two(seconds)}` : ""}`;
}
