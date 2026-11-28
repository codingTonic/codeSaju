// lunar-javascript(1.7.8)에는 타입 정의가 없다. 이 패키지가 실제로 쓰는 부분만 적는다.
// 정답 데이터를 만든 lunar_python 1.4.8과 같은 저자·같은 이름이다(01-calendar.md 17절).
declare module "lunar-javascript" {
  export interface Solar {
    getYear(): number;
    getMonth(): number;
    getDay(): number;
    getHour(): number;
    getMinute(): number;
    /** "YYYY-MM-DD" */
    toYmd(): string;
    /** "YYYY-MM-DD HH:MM:SS" */
    toYmdHms(): string;
    getLunar(): Lunar;
    next(days: number): Solar;
    nextHour(hours: number): Solar;
    /** 날짜가 그 달에 없으면 말일로 자른다 */
    nextMonth(months: number): Solar;
    /** 2월 29일이 평년이면 28일 */
    nextYear(years: number): Solar;
    /** 달력 날짜 차(시각 무시) */
    subtract(other: Solar): number;
  }

  export interface JieQi {
    /** 간체 한자 이름, 예: "立春", "惊蛰" */
    getName(): string;
    /** UTC+8(베이징 시각) */
    getSolar(): Solar;
  }

  export interface EightChar {
    /** 일주. 00:00에 바뀐다(sect 2, 기본값) */
    getDay(): string;
    /** 시주. 23시대는 다음 날 일간 기준 */
    getTime(): string;
  }

  export interface Lunar {
    /** 立春 절입 순간 기준 연주 */
    getYearInGanZhiExact(): string;
    /** 12節 절입 순간 기준 월주 */
    getMonthInGanZhiExact(): string;
    /** 양력 날짜 기준 일진(00:00에 바뀜) */
    getDayInGanZhiExact2(): string;
    getPrevJie(): JieQi;
    getNextJie(): JieQi;
    getEightChar(): EightChar;
  }

  const lunar: {
    Solar: {
      fromYmd(year: number, month: number, day: number): Solar;
      fromYmdHms(
        year: number,
        month: number,
        day: number,
        hour: number,
        minute: number,
        second: number,
      ): Solar;
    };
  };
  export default lunar;
}
