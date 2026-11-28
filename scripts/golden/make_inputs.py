"""정답 데이터(golden)용 입력 생년월일 목록을 만든다.

같은 시드로 돌리면 항상 같은 목록이 나온다. 결과: fixtures/golden/inputs.jsonl
실행: python3 scripts/golden/make_inputs.py
"""

from __future__ import annotations

import json
import random
from datetime import date, datetime, timedelta
from pathlib import Path

from lunar_python import Lunar, LunarYear, Solar

SEED = 20261128
RANDOM_CASES = 2000
START = date(1900, 3, 1)  # 1900년 1~2월은 일부 라이브러리 범위 밖이라 경계 사례로만 따로 넣는다
END = date(2025, 12, 31)
OUT = Path(__file__).resolve().parents[2] / "fixtures" / "golden" / "inputs.jsonl"

# 절기 중 월이 바뀌는 12절(節)
JIE_NAMES = ["立春", "惊蛰", "清明", "立夏", "芒种", "小暑", "立秋", "白露", "寒露", "立冬", "大雪", "小寒"]


def solar_case(cid: str, d: datetime | date, time_known: bool, gender: str, tag: str) -> dict:
    hour = d.hour if time_known and isinstance(d, datetime) else None
    minute = d.minute if time_known and isinstance(d, datetime) else None
    return {
        "id": cid,
        "tag": tag,
        "calendar": "solar",
        "year": d.year,
        "month": d.month,
        "day": d.day,
        "isLeapMonth": False,
        "hour": hour,
        "minute": minute,
        "gender": gender,
    }


def lunar_case(cid: str, d: datetime, time_known: bool, gender: str, tag: str) -> dict:
    lunar = Solar.fromYmdHms(d.year, d.month, d.day, d.hour, d.minute, 0).getLunar()
    month = lunar.getMonth()
    return {
        "id": cid,
        "tag": tag,
        "calendar": "lunar",
        "year": lunar.getYear(),
        "month": abs(month),
        "day": lunar.getDay(),
        "isLeapMonth": month < 0,
        "hour": d.hour if time_known else None,
        "minute": d.minute if time_known else None,
        "gender": gender,
    }


def random_cases(rng: random.Random) -> list[dict]:
    span = (END - START).days
    cases = []
    for i in range(RANDOM_CASES):
        d = datetime.combine(START + timedelta(days=rng.randrange(span + 1)), datetime.min.time())
        d = d.replace(hour=rng.randrange(24), minute=rng.randrange(60))
        time_known = rng.random() >= 0.1
        gender = rng.choice(["male", "female"])
        cid = f"r{i:04d}"
        if rng.random() < 0.15:
            cases.append(lunar_case(cid, d, time_known, gender, "random-lunar"))
        else:
            cases.append(solar_case(cid, d, time_known, gender, "random-solar"))
    return cases


def jieqi_boundary_cases(rng: random.Random) -> list[dict]:
    """월이 바뀌는 절입 시각 앞뒤 1분."""
    cases = []
    years = sorted(rng.sample(range(1901, 2026), 20))
    n = 0
    for year in years:
        table = Lunar.fromYmd(year, 6, 1).getJieQiTable()
        for name in rng.sample(JIE_NAMES, 3):
            s = table[name]
            t = datetime(s.getYear(), s.getMonth(), s.getDay(), s.getHour(), s.getMinute())
            for delta, side in ((-1, "before"), (1, "after")):
                d = t + timedelta(minutes=delta)
                cases.append(
                    solar_case(f"j{n:03d}", d, True, rng.choice(["male", "female"]), f"jieqi-{side}")
                )
                n += 1
    return cases


def jieqi_kst_boundary_cases(rng: random.Random) -> list[dict]:
    """한국 시각 기준 절입 앞뒤 1분.

    lunar_python 절기표는 베이징 시각(UTC+8)이라, 한국 시각(UTC+9) 경계는 1시간 뒤다.
    canonical 엔진(B)은 이 경계로 월을 바꾸므로 여기서 실제 경계를 시험한다.
    """
    cases = []
    years = sorted(rng.sample(range(1901, 2026), 20))
    n = 0
    for year in years:
        table = Lunar.fromYmd(year, 6, 1).getJieQiTable()
        for name in rng.sample(JIE_NAMES, 3):
            s = table[name]
            t = datetime(s.getYear(), s.getMonth(), s.getDay(), s.getHour(), s.getMinute()) + timedelta(hours=1)
            for delta, side in ((-1, "before"), (1, "after")):
                d = t + timedelta(minutes=delta)
                cases.append(
                    solar_case(f"k{n:03d}", d, True, rng.choice(["male", "female"]), f"jieqi-kst-{side}")
                )
                n += 1
    return cases


def zi_hour_cases() -> list[dict]:
    """자시(23:00~00:59) 처리 확인용."""
    cases = []
    n = 0
    for d in (date(1988, 7, 14), date(2001, 1, 1), date(2024, 2, 29)):
        for hh, mm in ((22, 59), (23, 0), (23, 30), (23, 59), (0, 0), (0, 30), (0, 59), (1, 0)):
            for gender in ("male", "female"):
                cases.append(
                    solar_case(f"z{n:03d}", datetime(d.year, d.month, d.day, hh, mm), True, gender, "zi-hour")
                )
                n += 1
    return cases


def leap_month_cases(rng: random.Random) -> list[dict]:
    """음력 윤달 생일."""
    cases = []
    n = 0
    for year in range(1901, 2026):
        leap = LunarYear.fromYear(year).getLeapMonth()
        if leap == 0 or n >= 40:
            continue
        day = rng.randrange(1, 30)
        try:
            lunar = Lunar.fromYmdHms(year, -leap, day, rng.randrange(24), rng.randrange(60), 0)
        except Exception:
            continue
        cases.append(
            {
                "id": f"l{n:03d}",
                "tag": "lunar-leap",
                "calendar": "lunar",
                "year": year,
                "month": leap,
                "day": day,
                "isLeapMonth": True,
                "hour": lunar.getHour() if n % 5 else None,
                "minute": lunar.getMinute() if n % 5 else None,
                "gender": rng.choice(["male", "female"]),
            }
        )
        n += 1
    return cases


def extreme_cases() -> list[dict]:
    """범위 끝과 한국 일광절약시간(서머타임) 시기."""
    picks = [
        (datetime(1900, 1, 31, 12, 0), "extreme-1900-jan"),
        (datetime(1900, 2, 4, 12, 0), "extreme-1900-ipchun"),
        (datetime(1900, 3, 1, 0, 0), "extreme-start"),
        (datetime(2025, 12, 31, 23, 59), "extreme-end"),
        (datetime(1949, 6, 15, 10, 0), "kr-dst-1949"),
        (datetime(1955, 7, 1, 10, 0), "kr-dst-1955"),
        (datetime(1960, 6, 1, 10, 0), "kr-dst-1960"),
        (datetime(1987, 7, 1, 10, 0), "kr-dst-1987"),
        (datetime(1988, 7, 1, 10, 0), "kr-dst-1988"),
        (datetime(1954, 6, 1, 10, 0), "kr-meridian-1954"),
        (datetime(1961, 9, 1, 10, 0), "kr-meridian-1961"),
    ]
    cases = []
    for i, (d, tag) in enumerate(picks):
        for gender in ("male", "female"):
            cases.append(solar_case(f"x{i:02d}{gender[0]}", d, True, gender, tag))
    return cases


def main() -> None:
    rng = random.Random(SEED)
    cases = (
        random_cases(rng)
        + jieqi_boundary_cases(rng)
        + zi_hour_cases()
        + leap_month_cases(rng)
        + extreme_cases()
        + jieqi_kst_boundary_cases(rng)  # 맨 뒤에 둬서 앞선 사례의 난수 순서를 바꾸지 않는다
    )
    ids = [c["id"] for c in cases]
    assert len(ids) == len(set(ids)), "duplicate ids"
    OUT.parent.mkdir(parents=True, exist_ok=True)
    with OUT.open("w", encoding="utf-8") as f:
        for c in cases:
            f.write(json.dumps(c, ensure_ascii=False) + "\n")
    tags: dict[str, int] = {}
    for c in cases:
        tags[c["tag"]] = tags.get(c["tag"], 0) + 1
    print(f"wrote {len(cases)} cases → {OUT}")
    for tag, count in sorted(tags.items()):
        print(f"  {tag}: {count}")


if __name__ == "__main__":
    main()
