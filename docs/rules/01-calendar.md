# 01. 만세력 규칙 (원국·대운·세운·월운)

작성: 2026-11-28 · 범위: 달력 변환과 원국 계산 층. 해석(신강약·용신·격국 등)은 `02-*`, 글쓰기는 `03-*`·`04-*`.

- 원본 A: `book_saju_project 2/backend/app/saju.py` (아래 `A:줄`), 입력 검증 `app/models.py` (`A:models.py:줄`)
- 원본 B: `saju-animation/engine/saju_engine/saju.py` (`B:줄`), `calendar.py` (`B:calendar.py:줄`), `models.py` (`B:models.py:줄`).
  B는 Rust 쌍둥이(`server/chart/src/*.rs`)와 18,092건 대조에서 0건 차이였다(`server/parity/CHART.md`).
- 라이브러리: lunar_python 1.4.8 (`lp:파일:줄`, `/opt/homebrew/lib/python3.11/site-packages/lunar_python/`), korean-lunar-calendar.
  B는 0.4.0을 고정했지만 시스템에는 0.3.1이 있다. 1900~2050년 모든 (년, 월, 1~30일, 윤달 여부) 108,720개에서 B의 변환 결과(받아들임 55,122개, 양력 날짜 포함)가 두 판 모두 같음을 확인했다.
- **정답(canonical)은 B 규칙**이다. 이유는 "엔진 차이" 절에 있다.
- 기준일("오늘"): **2026-11-28 (Asia/Seoul)**. 정답 데이터: `fixtures/golden/calendar.jsonl`(입력 2,350건), 차이 요약: `fixtures/golden/calendar-diff.json`, 생성: `scripts/golden/gen_calendar.py`.
- 고침: 2026-11-28 리뷰 반영(`claudedocs/review-phase0-resolution.md` M1·M2·L1·L2·L3) — 건수를 2,350건 기준으로 갱신, KST 절입 경계 사례 설명, 음력 입력 하한, 새 대운·연간 전망(13.4절).

---

## 0. 정답 데이터 형식 (`calendar.jsonl`)

입력(`inputs.jsonl`) 한 줄당 한 줄, 입력 순서 그대로. 키 순서는 아래와 같고, 공백 없는 JSON(`ensure_ascii=false`). 다시 돌려도 바이트가 같다.

```ts
type Row = Chart | { id: string; error: string };   // error: B가 입력을 거부했을 때의 메시지

type Chart = {
  id: string;
  solarBirth: string;            // "YYYY-MM-DD HH:MM:SS", 한국 표준시 벽시계. 음력 입력은 한국 음력으로 바꾼 양력. 시간 모름이면 12:00:00
  lunarBirth: { year: number; month: number; day: number; isLeapMonth: boolean }; // 한국 음력 (양력 날짜 기준)
  timeKnown: boolean;
  pillars: { year: Pillar; month: Pillar; day: Pillar; hour: Pillar | null };   // 시간 모름이면 hour = null
  dayMaster: { gan: string; ganKo: string; element: Element; polarity: "양" | "음" };
  elementCounts: { 목: number; 화: number; 토: number; 금: number; 수: number };  // 이 순서
  elementCountTotal: number;     // 8, 시간 모름이면 6
  luck: {
    forward: boolean;            // 순행이면 true
    direction: "순행" | "역행";
    start: { years: number; months: number; days: number; date: string /* YYYY-MM-DD */; estimated: boolean };
    decades: Decade[];           // 항상 11개
  };
  annual: Flow & { year: number }[];     // [2026, 2027] 두 개
  monthly: (Flow & { start: Boundary; end: Boundary })[];  // 12개, 기준일이 든 달부터
  specialDates: { group: 0|1|2|3|4; date: string; ganzhi: string; tenGod: TenGod }[]; // 0~5개
};

type Pillar = {
  ganzhi: string; ganzhiKo: string;          // "甲子", "갑자"
  gan: string; ganKo: string; ganElement: Element; ganPolarity: "양"|"음";
  ganTenGod: TenGod | "일간";                // 일주 천간만 "일간"
  zhi: string; zhiKo: string; zhiElement: Element; zhiPolarity: "양"|"음";
  zhiTenGod: TenGod;                         // 지지 본기(첫 지장간)의 십신
  hiddenStems: { gan: string; ganKo: string; element: Element; tenGod: TenGod; main: boolean }[]; // 첫 칸이 본기
  estimated: boolean;                        // 시간 모름이라 절입일 경계가 불확실한 연·월주 (B만)
};
type Flow = { ganzhi: string; ganzhiKo: string; ganTenGod: TenGod; zhiTenGod: TenGod };
type Decade = Flow & { startYear: number; endYear: number; startAge: number; endAge: number; startDate: string; endDate: string };
type Boundary = { name: string /* 한글 절기 이름 "입동" */; datetime: string /* KST "YYYY-MM-DD HH:MM:SS" */ };
type Element = "목"|"화"|"토"|"금"|"수";
type TenGod = "비견"|"겁재"|"식신"|"상관"|"편재"|"정재"|"편관"|"정관"|"편인"|"정인";
```

`zhiPolarity`만 원본 엔진에 없는 값이다(9절, 지지 순서 홀짝으로 덧붙임). 나머지는 모두 B 출력에서 이름만 바꿨다.

`calendar-diff.json`: `inputs`, `errors`(엔진별 수와 메시지), `casesWithAnyDiff`, `causes`(아래 D1~D7 원인별 건수와 예시 id 5개), `fields`(차이 경로별 건수와 예시 id), `timezoneSensitivity`(18절).

---

## 1. 입력과 검증

| 항목 | 규칙 | 출처 |
|---|---|---|
| 필드 | 생년월일, 시각(시·분) 또는 시간 모름, 성별(male/female), 양력/음력, 윤달 여부 | B:models.py:17-26 |
| 날짜 범위 | 1900-01-01 ≤ (양력으로 바꾼) 생일 ≤ 오늘. **입력한 연도 숫자도** 1900~올해(변환 전에 먼저 봄). 그래서 음력 1899-12-01(양력 1900-01-01로 바뀌는 날)은 변환은 되지만 입력 연도 1899 때문에 거절된다. 양력 1900-01-01~01-30에 해당하는 음력 생일은 음력 입력으로는 받을 수 없고 양력으로만 받는다 | B:models.py:28-43, B server/service/src/input.rs:179-189, A:models.py:39-46 |
| 시간 | 시간 모름이 아니면 시각 필수 | B:models.py:37-40 |
| 윤달 | 양력에 윤달 표시는 오류 | B:calendar.py:89-91 |
| 음력 날짜 | 한국 음력표에 정확히 그 (년, 월, 일, 윤달)이 있어야 한다. 29일 달의 30일, 윤달 없는 달에 윤달 표시는 오류 | B:calendar.py:95-103 |
| 오류 메시지 | 음력 변환 실패: `음력 날짜를 변환할 수 없습니다. 날짜와 윤달 여부를 확인해주세요.` | B:calendar.py:102 |

## 2. 음력 ↔ 양력

- **음력 입력 → 양력**: 한국천문연구원 기준 한국 음력표(korean-lunar-calendar)로 바꾼다. 중국 음력(lunar_python)을 대신 쓰지 않는다. (B:calendar.py:82-103, B:342)
- **양력 → 음력 표시(`lunarBirth`)**: 양력 날짜 하나를 한국 음력으로 바꾼다(시각 무관). (B:calendar.py:106-113, B:603)
- 지원 범위(korean-lunar-calendar 표): 한국 음력 1000-01-01 ~ 2050-11-18, 양력 1000-02-13 ~ 2050-12-31. (B server/chart/src/calendar.rs:22-24) 서비스 입력 범위(1900~오늘)가 더 좁아 실제 하한은 1장의 1900 규칙이다.
- 바꾼 양력 날짜에 입력 시각(모르면 12:00)을 붙여 출생 시각으로 쓴다(`solarBirth`). (B:326-349)
- A는 lunar_python의 중국 음력(`Lunar.fromYmdHms`, 윤달은 음수 월)으로 바꾼다(A:320-334). → D1, D2.

## 3. 시간대: 두 시계

- 출생 시각은 **한국 표준시 UTC+9 고정 벽시계**로 본다. 서머타임, 1954~61년 UTC+8:30, 경도(진태양시) 보정은 **두 엔진 모두 하지 않는다** (18절).
- lunar_python의 절기 시각표는 **UTC+8(베이징 시각)** 이다.
- B: 연주·월주를 정할 때만 출생 시각을 1시간 당겨(`solar.nextHour(-1)`) UTC+8 표와 비교한다(`term_lunar`, B:calendar.py:116-118, B:602). 절기 시각을 사람에게 보이거나 대운 계산에 쓸 때는 표 시각에 1시간을 더해 KST로 바꾼다(B:352-390, B:526-535).
- 일주·시주는 출생 벽시계(KST)를 그대로 쓴다(B:600-601).
- A: 보정 없이 KST 벽시계를 UTC+8 표와 그대로 비교한다. 절입이 실제보다 1시간 일찍 일어나는 셈이다. → D3, D5, D7.

## 4. 연주 (立春 기준)

- 연주는 **立春 절입 순간** 기준으로 바뀐다. (`Lunar.getYearInGanZhiExact`, lp:Lunar.py:54-110)
- 비교: `출생 KST − 1시간`(UTC+8)과 立春 표 시각을 `"YYYY-MM-DD HH:MM:SS"` 문자열로 비교. 立春 이전이면 전년도 간지. 절기 시각은 초 단위로 반올림되어 있고(`Solar.fromJulianDay`) 출생은 늘 `:00`초이므로, 절입과 같은 분에 태어나도 절입 시각이 `:00`초가 아니면 절입 전이다.
- 간지 번호: `(연도 − 4) mod 10`(천간), `(연도 − 4) mod 12`(지지). 甲=0, 子=0.

## 5. 월주 (12節 기준)

- 월지: 節 12개로 나눈다. 立春→寅, 驚蟄→卯, 清明→辰, 立夏→巳, 芒種→午, 小暑→未, 立秋→申, 白露→酉, 寒露→戌, 立冬→亥, 大雪→子, 小寒→丑. 中氣(우수·춘분 등)는 쓰지 않는다.
- 월간: 그 순간의 立春 기준 연간으로 五虎遁. 甲·己년 丙寅, 乙·庚년 戊寅, 丙·辛년 庚寅, 丁·壬년 壬寅, 戊·癸년 甲寅에서 시작해 한 달에 한 칸씩.
- 비교 시각은 연주와 같이 `출생 KST − 1시간`과 절기 표(UTC+8). (`getMonthInGanZhiExact`, lp:Lunar.py:112-144, B:602)

## 6. 일주

- 출생 **KST 벽시계의 양력 날짜**로 정한다. 00:00에 바뀐다(23시에 바뀌지 않음). (`EightChar` sect 2 = `getDayInGanZhiExact2`, lp:EightChar.py:28, lp:Lunar.py:146-172; B:601 `setSect(2)`, A는 기본값 2)
- 간지 번호: 그 날짜 정오의 율리우스일 `JD`에 대해 `n = floor(JD) − 11`, 천간 `n mod 10`, 지지 `n mod 12`.

## 7. 시주와 자시

- 시지: KST 벽시계 `HH:MM`으로. 23:00~00:59 子, 01:00~02:59 丑, 03:00~04:59 寅 … 21:00~22:59 亥. (`LunarUtil.getTimeZhiIndex`, lp:util/LunarUtil.py:675-690)
- 시간: 五鼠遁 `(기준 일간 번호 mod 5 × 2 + 시지 번호) mod 10`. **기준 일간은 23:00~23:59이면 다음 날 일간, 그 밖에는 당일 일간**. (lp:Lunar.py:174-177, 다음 날 일간은 sect 1 값 `dayGanIndexExact`)
- 결과(야자시 방식): **23:00~23:59 출생은 일주는 당일, 시주는 子시이고 천간은 다음 날 기준**. 00:00~00:59는 일주도 새 날, 시주 子시 천간도 새 날 기준(조자시).
  예: 1988-07-14(庚午일) 22:59 → 丁亥시, 23:00·23:30·23:59 → 戊子시(다음 날 辛未 기준), 일주는 모두 庚午. (golden `z000`~`z007`)
- B 문구: "일주는 00시 변경, 23시 시주 천간은 다음 날 기준" (B:735). A도 같은 라이브러리 기본값이라 결과가 같다.

## 8. 시간 모름

| 항목 | 규칙 | 출처 |
|---|---|---|
| 계산용 시각 | 12:00 | A:308-317, B:326-335 |
| 시주 | 빼고(`hour: null`) 오행 개수에도 넣지 않음 (총 6) | A:540, B:612 |
| 대운 시작 | 12:00으로 계산하고 `estimated: true` | A:729, B:815 |
| 불확실 기둥 (B만) | 그 날 00:00:00과 23:59:59(각각 KST, 4장 규칙)의 연주·월주가 다르면 그 기둥에 `estimated: true` | B:calendar.py:121-128, B:606, B:618 |
| 오행 개수 추정 표시 (B만) | 불확실 기둥이 하나라도 있으면 `element_counts_estimated = true`(오행 개수가 정오 기준 추정값이라는 표시). 시간을 알면 항상 false. 정답: `luck.jsonl`의 `elementCountsEstimated`, `uncertainPillars` | B:606, B:748, B:772; B server/chart/src/profile.rs:114 |

## 9. 천간·지지 표

| 천간 | 甲 | 乙 | 丙 | 丁 | 戊 | 己 | 庚 | 辛 | 壬 | 癸 |
|---|---|---|---|---|---|---|---|---|---|---|
| 읽기 | 갑 | 을 | 병 | 정 | 무 | 기 | 경 | 신 | 임 | 계 |
| 오행 | 목 | 목 | 화 | 화 | 토 | 토 | 금 | 금 | 수 | 수 |
| 음양 | 양 | 음 | 양 | 음 | 양 | 음 | 양 | 음 | 양 | 음 |

| 지지 | 子 | 丑 | 寅 | 卯 | 辰 | 巳 | 午 | 未 | 申 | 酉 | 戌 | 亥 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 읽기 | 자 | 축 | 인 | 묘 | 진 | 사 | 오 | 미 | 신 | 유 | 술 | 해 |
| 오행 | 수 | 토 | 목 | 목 | 토 | 화 | 화 | 토 | 금 | 금 | 토 | 수 |
| 음양(순서) | 양 | 음 | 양 | 음 | 양 | 음 | 양 | 음 | 양 | 음 | 양 | 음 |

- 출처: A:13-39·58-84, B:31-57·76-102. 천간 음양은 `GAN 순서 번호가 짝수면 양` (A:602, B:682).
- **지지 음양은 엔진에 없다.** 정답 데이터는 순서 번호 홀짝(子=양)으로 덧붙였다. 子·午·巳·亥는 체용(體用)에 따라 반대로 보는 학파가 있으니 해석 규칙(`02-*`)에서 쓸 때 따로 정한다.

## 10. 지장간 (본기 우선 순서)

`LunarUtil.ZHI_HIDE_GAN`과 같은 순서이며 **첫 칸이 본기**다. 나머지는 지장간으로 따로 둔다(A:41-56, B:59-74).

| 지지 | 子 | 丑 | 寅 | 卯 | 辰 | 巳 | 午 | 未 | 申 | 酉 | 戌 | 亥 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 지장간 | 癸 | 己 癸 辛 | 甲 丙 戊 | 乙 | 戊 乙 癸 | 丙 庚 戊 | 丁 己 | 己 丁 乙 | 庚 壬 戊 | 辛 | 戊 辛 丁 | 壬 甲 |

여기·중기·정기 비율(일수)은 두 엔진 모두 쓰지 않는다.

## 11. 십신

- 천간 십신: `SHI_SHEN[일간 + 대상 천간]`을 한국어로(七杀→편관, 劫财→겁재 등). 일주 천간은 `일간`. (A:337-344·121-139, B:393-400·139-157)
- 지지 십신(`zhiTenGod`): 그 지지 **본기**의 천간 십신. 지장간마다 십신도 `hiddenStems[].tenGod`에 둔다. (A:347-358, B:403-414)
- 대운·세운·월운 칸도 같은 방식(천간 십신, 지지 본기 십신). (A:401-424, B:459-482)

| 일간＼대상 | 甲 | 乙 | 丙 | 丁 | 戊 | 己 | 庚 | 辛 | 壬 | 癸 |
|---|---|---|---|---|---|---|---|---|---|---|
| 甲 | 비견 | 겁재 | 식신 | 상관 | 편재 | 정재 | 편관 | 정관 | 편인 | 정인 |
| 乙 | 겁재 | 비견 | 상관 | 식신 | 정재 | 편재 | 정관 | 편관 | 정인 | 편인 |
| 丙 | 편인 | 정인 | 비견 | 겁재 | 식신 | 상관 | 편재 | 정재 | 편관 | 정관 |
| 丁 | 정인 | 편인 | 겁재 | 비견 | 상관 | 식신 | 정재 | 편재 | 정관 | 편관 |
| 戊 | 편관 | 정관 | 편인 | 정인 | 비견 | 겁재 | 식신 | 상관 | 편재 | 정재 |
| 己 | 정관 | 편관 | 정인 | 편인 | 겁재 | 비견 | 상관 | 식신 | 정재 | 편재 |
| 庚 | 편재 | 정재 | 편관 | 정관 | 편인 | 정인 | 비견 | 겁재 | 식신 | 상관 |
| 辛 | 정재 | 편재 | 정관 | 편관 | 정인 | 편인 | 겁재 | 비견 | 상관 | 식신 |
| 壬 | 식신 | 상관 | 편재 | 정재 | 편관 | 정관 | 편인 | 정인 | 비견 | 겁재 |
| 癸 | 상관 | 식신 | 정재 | 편재 | 정관 | 편관 | 정인 | 편인 | 겁재 | 비견 |

규칙으로 쓰면: 같은 오행 → 비견(음양 같음)/겁재(다름), 내가 생 → 식신/상관, 내가 극 → 편재/정재, 나를 극 → 편관/정관, 나를 생 → 편인/정인.

## 12. 오행 개수

보이는 기둥(시간 모름이면 연·월·일 3개)의 천간 오행과 지지 오행을 1씩 센다. 지장간은 세지 않는다. 키 순서 목·화·토·금·수. (A:544-547, B:616-620)

## 13. 대운

### 13.1 방향
연간(4장 규칙의 연주 천간)이 양이고 남자, 또는 음이고 여자면 **순행**, 아니면 **역행**. (lp:eightchar/Yun.py:11-17, B:623)

### 13.2 시작 (Yun sect 1)
절기 시각은 **KST(표 시각 + 1시간)** 로 쓰고(B:362-390), 출생은 KST 벽시계(모르면 12:00).

1. 순행: `start = 출생`, `end = 다음 節`. 역행: `start = 이전 節`, `end = 출생`. 이전·다음 節은 `출생 − 1시간`을 UTC+8 표와 비교해 찾는다.
2. 시진 번호 `z(t)`: 시각이 23시대면 **11**, 아니면 7장의 시지 번호(23:00~00:59 子=0 규칙). (lp:Yun.py:41-42, 라이브러리 그대로)
3. `hourDiff = z(end) − z(start)`, `dayDiff = end 날짜 − start 날짜`(달력 날짜 차, 시각 무시). `hourDiff < 0`이면 `hourDiff += 12`, `dayDiff −= 1`.
4. `m = floor(hourDiff × 10 / 30)`; `totalMonths = dayDiff × 4 + m`; `days = hourDiff × 10 − m × 30`; `years = floor(totalMonths / 12)`; `months = totalMonths − years × 12`. (3일=1년, 1일=4개월, 1시진=10일; lp:Yun.py:40-53)
5. 시작일 `start.date` = 출생(KST)에 `nextYear(years)` → `nextMonth(months)` → `next(days)`를 차례로. `nextYear`는 2월 29일이 평년이면 28일, `nextMonth`는 그 달 말일로 자른다. (lp:Yun.py:104-113, lp:Solar.py:425-451)

### 13.3 목록과 나이
- `getDaYun(12)`의 0번(간지 없음)을 빼고 **11개**. (A:552-555, B:625-628)
- `i`번째(1부터) 간지: 월주의 60갑자 번호에서 순행이면 `+i`, 역행이면 `−i` (mod 60). (lp:eightchar/DaYun.py:47-61)
- `startYear = 시작일의 연도 + (i−1)×10`, `endYear = startYear + 9`.
- **나이는 세는나이**: `startAge = startYear − 출생 연도 + 1`, `endAge = startAge + 9`. 만나이가 아니다. (lp:DaYun.py:15-27)
- `startDate = shiftYears(시작일, (i−1)×10)`, `endDate = shiftYears(시작일, i×10) − 1일`. `shiftYears`는 연도만 바꾸고 2월 29일이 없으면 28일. (B:493-497, B:629-641)

### 13.4 지금 대운·다음 대운·"새 대운" (B만)

B:640-675, B server/chart/src/profile.rs:41-42, 210-221. 기준일 `today`, 날짜는 ISO 문자열을 날짜로 비교.

- `current_decade` = 대운 11개 중 `startDate ≤ today ≤ endDate`인 첫 항목, 없으면 null. **나이 제한이 없다**(02 문서 10.1절의 대운 지도는 세는나이 90까지만 보여 주지만 이 값은 그 뒤 대운도 잡는다). 첫 대운 전인 아이, 11번째 대운이 끝난 사람은 null.
- `next_decade` = `startDate > today`인 첫 항목, 없으면 null.
- `new_decade`(독자가 "새 대운"이라 부를 대운): `current_decade`가 있고 `today − current_decade.startDate < 730일`(시작 뒤 두 해 안)이면 `current_decade`, 아니면 `next_decade`, 그것도 없으면 `current_decade`(둘 다 없으면 null).
- `new_decade_years` = `new_decade.startDate`의 연도부터 10개 연도(`y .. y+9`), `new_decade`가 없으면 빈 목록.
- `annual_outlook`(연간 전망) = `{annualYear .. annualYear+9} ∪ new_decade_years`를 오름차순으로, 해마다 그 해 7월 1일의 세운 간지(14절). 10~20개. 각 항목에 02 문서 10절의 `luck_lens`가 붙는다.
- 정답: `fixtures/golden/luck.jsonl`의 `currentDecade`, `nextDecade`, `newDecade`, `newDecadeYears`, `annualYear`, `annualOutlook`(형식은 02 문서 "정답 데이터 형식").

## 14. 세운 (2026, 2027)

- 어떤 날짜의 세운 간지 = 그 날짜 **00:00을 보정 없이** UTC+8 표와 비교한 연주(`getYearInGanZhiExact`). 그래서 立春 당일은 아직 전년도다. (B:485-490)
- `annualYear` = 기준일의 세운 간지가 그 해 7월 1일의 간지와 같으면 기준일 연도, 아니면 연도 − 1 (1월 1일~立春 사이). 다음 해 = `annualYear + 1`년 7월 1일의 간지. (B:662-664)
- 기준일 2026-11-28: 2026 丙午, 2027 丁未.

## 15. 월운 (12개)

- 시작 기준 = 기준일 00:00 KST. 그 순간이 든 절월(이전 節 ~ 다음 節)이 첫 칸이다. 다음 칸의 기준 = 이번 칸의 끝 節(KST) + 1초. 12번 반복. (B:538-588)
- 각 칸: 월주 간지(5장 규칙, `기준 − 1시간`을 UTC+8 표와 비교), 시작·끝 節의 한글 이름과 **KST 시각**(표 시각 + 1시간).
- 2026-11-28 기준 첫 칸: 己亥, 입동 2026-11-07 18:52:05 ~ 대설 2026-12-07 11:52:32. 마지막 칸: 庚戌, 한로 2027-10-08 21:17:06 ~ 입동 2027-11-08 00:38:35.
- 節 이름 한글: 立春 입춘, 惊蛰 경칩, 清明 청명, 立夏 입하, 芒种 망종, 小暑 소서, 立秋 입추, 白露 백로, 寒露 한로, 立冬 입동, 大雪 대설, 小寒 소한 (B:500-515).

## 16. 추천일 (`specialDates`)

두 엔진의 코드가 같다(A:763-804, B:859-901). 달력 계산 부분만 정답에 넣었고, 이름·행동 문구는 글쓰기 규칙 쪽이다.

1. `cursor = 기준일 + 4일`. 그룹 순서: 0 비견·겁재, 1 식신·상관, 2 편재·정재, 3 편관·정관, 4 편인·정인.
2. 그룹마다 `cursor`부터 0~23일 뒤까지 하루씩 보며, 그 날(00:00) 일진 천간의 십신(일간 기준)이 그룹에 들면 고른다. 일진 = `Solar.fromYmd(날짜).getLunar().getDayInGanZhiExact2()`.
3. 고르면 `cursor = 고른 날 + 간격`, 간격은 그룹 순서대로 13, 8, 13, 8, 8일. 24일 안에 없으면 그 그룹은 건너뛰고 `cursor`는 그대로.

---

## 17. lunar-javascript 대응

lunar-javascript는 lunar_python과 같은 저자·같은 이름이다(설치해 확인하지는 않음).

| 용도 | API |
|---|---|
| 출생 시각 | `Solar.fromYmdHms(y, m, d, hh, mm, 0)` |
| 연·월주용 UTC+8 시각 | `solar.nextHour(-1).getLunar().getEightChar()` → `getYear()`, `getMonth()`, `getYearGan()` … |
| 일·시주 | `solar.getLunar().getEightChar()` (`setSect(2)`, 기본값도 2) → `getDay()`, `getTime()`, `getDayGan()` |
| 절기 | `lunar.getPrevJie()`, `lunar.getNextJie()` → `getName()`, `getSolar().toYmdHms()` (+1시간 해서 KST) |
| 날짜 계산 | `solar.nextYear(n)`, `nextMonth(n)`, `next(n)`, `nextHour(n)`, `subtract(other)` |
| 표 | `LunarUtil.SHI_SHEN`, `LunarUtil.ZHI_HIDE_GAN`, `LunarUtil.JIA_ZI`, `LunarUtil.getJiaZiIndex`, `LunarUtil.getTimeZhiIndex` |
| 대운 | B는 가짜 lunar 객체를 `Yun`에 넣는다(B:362-390). TS에서는 13.2·13.3의 공식을 직접 짜는 편이 간단하다(15줄 남짓) |
| 세운·추천일 | `Solar.fromYmd(y, m, d).getLunar().getYearInGanZhiExact()`, `.getDayInGanZhiExact2()` |
| 한국 음력 | lunar-javascript에는 없다. 한국 음력표 라이브러리(예: 같은 저자의 npm `korean-lunar-calendar`)가 필요하며, golden의 `solarBirth`·`lunarBirth`로 맞는지 확인해야 한다 |

주의: 절기 시각은 삼각함수 결과를 초 단위로 반올림한다. Python `round`(짝수 반올림)와 JS `Math.round`, 그리고 libm과 JS 엔진의 `Math.cos` 마지막 자리가 다르면 드물게 1초가 달라질 수 있다. golden의 `monthly[].start/end.datetime`과 `jieqi-*` 사례로 확인한다.

---

## 엔진 차이

두 엔진 모두 입력 2,350건 중 1건씩 거부했다(서로 다른 입력). 원인별 건수는 `calendar-diff.json`의 `causes`이고, 한 입력이 여러 원인에 걸릴 수 있다. 기준일 2026-11-28로 센 값이다.

| # | 항목 | A | B | 건수 | 권장 |
|---|---|---|---|---:|---|
| D1 | 음력 입력 → 양력 | 중국 음력(lunar_python, UTC+8 합삭) (A:320-334). 입력 형식이 양력 `date`라 음력 2월 29·30일 일부를 아예 못 받음 | 한국 음력표 (B:calendar.py:82-103) | 15 (양력이 하루 다름 13, A만 거부 1 `r1751` 1938 음 2/29, B만 거부 1 `r1163` 2012 윤4월: 한국은 윤3월) | **B**. 한국 사용자의 음력 생일은 한국 음력이다 |
| D2 | `lunarBirth` 표시 (양력 입력) | 중국 음력 날짜 | 한국 음력 날짜 | 73 (모두 하루 차이) | **B** |
| D3 | 연주·월주 절입 시각 | KST 벽시계를 UTC+8 표와 그대로 비교 → 절입이 1시간 일찍 | 출생 −1시간으로 비교 (B:calendar.py:116-118) | 121 (월주 121 — `jieqi-after` 60, `jieqi-kst-before` 60, 무작위 1. 그중 立春이라 연주와 대운 방향까지 바뀐 것 5) | **B**. 절입 순간을 KST로 바르게 맞춘다 |
| D4 | 시간 모름 + 그 날 절입 | 표시 없음 | 해당 기둥 `estimated: true` (B:calendar.py:121-128) | 7 (모두 월주) | **B**. 정보가 더 많고 계산 결과는 같다 |
| D5 | 대운 시작(년·월·일·날짜) | 절기 UTC+8 시각과 KST 출생의 차 | 절기 KST 시각과 KST 출생의 차 (B:352-390) | 1103 (D1·D3 제외. 전체로는 시작일 1234, 시작 연도·나이 148) | **B**. 같은 시계끼리 뺀다 |
| D6 | 대운 `endDate` (13.3절과 같이 `i`는 1부터) | `shiftYears(i번째 시작일, 10)` − 1일 (A:556-557) | `shiftYears(첫 시작일, i×10)` − 1일 (B:629-630) | 0 (첫 시작일이 2월 29일일 때만 다름) | **B**. A는 2/29 시작이면 하루 빈다 |
| D7 | 월운 경계 시각 | 표 시각(UTC+8) 그대로 표시 (A:468-476) | +1시간 해서 KST (B:526-535) | 2348 (오류 2건 빼고 전부) | **B** |
| D8 | 월운 첫 달 고르기 | 기준 달부터 매달 15일을 표본으로 (A:460-465, 482) | 기준일 00:00이 든 절월부터 절 경계를 따라 (B:538-588) | 0 (기준일이 1일~그 달 節 사이면 A는 현재 절월을 건너뜀) | **B** |
| D9 | 세운 연도 | `year = 기준 연도`, 다음 해 = 기준 연도+1의 7월 1일 (A:589-590) | 1월 1일~立春 사이면 전년도로 (B:662-664) | 0 (기준일이 1월 1일~立春 사이일 때만 다름) | **B** |

같은 점: 일주(00시 변경)·시주(23시 子, 다음 날 천간)·지장간·십신·오행 개수 방식·대운 나이(세는나이)·세운 간지 계산·추천일 규칙은 두 엔진이 같다. 위 표의 일주·시주·십신 차이는 모두 D1(양력 날짜가 달라 일간이 바뀜)에서 나온다(일주 13, 시주 11, 추천일 날짜 6).

정답 데이터 사례 주의:

- `jieqi-before/after`(`j000`~`j119`, 60쌍)는 lunar_python의 UTC+8 절입 시각(분 단위로 자른 값) ±1분이다. B 기준으로는 둘 다 KST 절입 59~61분 전이라 **B에서는 60쌍 모두 월주가 바뀌지 않는다**(A는 60쌍 모두 바뀜 → D3).
- `jieqi-kst-before/after`(`k000`~`k119`, 60쌍)는 **KST 절입(표 시각 + 1시간) ±1분**이다. B는 60쌍 모두 월주가 바뀌고(그중 立春 2쌍은 연주도 바뀜) A는 둘 다 이미 새 달이다. TS 구현의 절입 경계는 이 60쌍으로 확인한다.
- 음력 입력(`random-lunar` 282건, `lunar-leap` 40건)은 **중국 음력(lunar_python)으로 만든 날짜**다(`scripts/golden/make_inputs.py:44, 137`). 그래서 중국 음력에 없고 한국 음력에만 있는 윤달은 들어 있지 않고, 거꾸로 한국에 없는 윤달 1건(`r1163` 2012 윤4월)이 B 오류로 남아 있다. 1900~2050년에 두 음력의 윤달이 다른 해는 **2012년(한국 윤3월 · 중국 윤4월)과 2017년(한국 윤5월 · 중국 윤6월)** 둘뿐이다(두 라이브러리로 전수 확인). 1단계 TS 테스트에 다음 단위 사례를 따로 넣을 것: 한국 음력 2012 윤3월 1일 → 양력 2012-04-21, 2017 윤5월 1일 → 양력 2017-06-24, 2012 윤4월·2017 윤6월 입력 → 변환 오류.
- 세운·월운·연간 전망의 렌즈 판정(`luck_lens`)은 `calendar.jsonl`이 아니라 `fixtures/golden/luck.jsonl`에 있다(02 문서).

---

## 18. 시간대·서머타임·경도 (사람이 정할 일)

두 엔진 모두 **입력 시각을 그대로 UTC+9로 본다**. 다음은 하지 않는다.

- 한국 서머타임: 1948~51, 1955~60(이때는 UTC+9:30), 1987~88 (UTC+10).
- 표준 자오선 127.5°(UTC+8:30) 시기: 1908-04-01~1911-12-31, 1954-03-21~1961-08-09. 1908년 이전은 지방평균시(+8:27:52).
- 진태양시(출생지 경도, 균시차) 보정. 출생지 입력도 없다.

참고로 IANA tzdata(`Asia/Seoul`)로 그 시기 벽시계를 UTC+9로 고치면 B 규칙의 기둥이 얼마나 바뀌는지 셌다(`calendar-diff.json`의 `timezoneSensitivity`, 시각을 아는 입력만):

| 그 시기 UTC 차 | 입력 | 기둥이 하나라도 바뀜 | 시주 | 일주 | 연·월주 |
|---|---:|---:|---:|---:|---:|
| +8:27:52 (1908 이전) | 137 | 35 | 26 | 5 | 7 (모두 월주) |
| +8:30 | 121 | 34 | 33 | 0 | 2 (모두 월주) |
| +9:30 (1955~60 서머타임) | 41 | 7 | 6 | 1 | 0 |
| +10:00 (1948~51, 1987~88 서머타임) | 74 | 34 | 24 | 9 | 2 (모두 월주) |

연·월주가 바뀌는 건은 모두 KST 절입 ±1분 사례(`jieqi-kst-*`)다. 절입 직전·직후 출생은 시간대 보정 여부에 따라 월주까지 달라진다.

권장: 정답 데이터와 첫 구현은 B와 같이 **보정 없음**으로 맞춘다(parity 목적). 서머타임·UTC+8:30 보정을 넣을지, 진태양시를 선택 항목으로 둘지는 서비스 정책으로 정해야 하며, 넣는다면 규칙 문서와 golden을 함께 바꾼다.

## 19. 사람이 정할 일

1. 서머타임·UTC+8:30·진태양시 보정 정책 (18절). 지금은 보정 없음.
2. 지지 음양을 순서 홀짝으로 둘지, 체용으로 둘지 (9절). golden은 순서 홀짝.
3. 23시대 처리(야자시: 일주 당일, 시주 천간 다음 날)를 그대로 쓸지. 한국 만세력 앱마다 다르다. 지금은 라이브러리 기본값 그대로.
4. 대운 시작의 라이브러리 버릇(23시대를 亥로 세기, 날짜 차는 달력 날짜로 세기)을 그대로 쓸지. golden은 그대로.

## 재생성

```sh
PYTHONDONTWRITEBYTECODE=1 python3 scripts/golden/gen_calendar.py   # 약 20초
```

두 원본 엔진은 읽기만 한다(경로를 `sys.path`에 붙여 import, 바이트코드를 쓰지 않음). `date.today()`는 2026-11-28로 고정하고, B의 고전 렌즈 층은 범위 밖이라 끈다. lunar_python의 한 해짜리 캐시를 모든 해 캐시로 바꿔 속도만 높였다(결과가 같음을 해시로 확인).
