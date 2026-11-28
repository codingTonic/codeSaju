"""만세력(원국·대운·세운·월운) 정답 데이터를 두 원본 엔진으로 만든다.

- A: book_saju_project 2/backend/app/saju.py (lunar_python, 중국 음력 변환)
- B: saju-animation/engine/saju_engine (lunar_python + korean-lunar-calendar)

두 엔진은 읽기만 한다(경로를 sys.path에 붙여 import, 바이트코드 파일을 쓰지 않음).
모든 입력을 두 엔진에 넣고, 같은 형식으로 정리한 뒤

- fixtures/golden/calendar.jsonl      정답(B 기준, 입력 id 순서)
- fixtures/golden/calendar-diff.json  A와 B가 다른 항목 요약

을 쓴다. 형식은 docs/rules/01-calendar.md 맨 앞에 있다. "오늘"은 2026-11-28로 고정한다.

실행: PYTHONDONTWRITEBYTECODE=1 python3 scripts/golden/gen_calendar.py
"""

from __future__ import annotations

import sys

sys.dont_write_bytecode = True

import json  # noqa: E402
from collections import Counter  # noqa: E402
from datetime import date, datetime, time, timedelta  # noqa: E402
from pathlib import Path  # noqa: E402
from typing import Any, Callable  # noqa: E402
from zoneinfo import ZoneInfo  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
ENGINE_A_ROOT = Path("/Users/codetonic/Documents/cusor/book_saju_project 2/backend")
ENGINE_B_ROOT = Path("/Users/codetonic/Documents/cusor/saju-animation/engine")
INPUTS = ROOT / "fixtures" / "golden" / "inputs.jsonl"
OUT_CANONICAL = ROOT / "fixtures" / "golden" / "calendar.jsonl"
OUT_DIFF = ROOT / "fixtures" / "golden" / "calendar-diff.json"

REFERENCE_DATE = date(2026, 11, 28)
ANNUAL_YEARS = (2026, 2027)
DIFF_EXAMPLES = 5

sys.path[:0] = [str(ENGINE_A_ROOT), str(ENGINE_B_ROOT)]

import app.models as a_models  # noqa: E402
import app.saju as a_saju  # noqa: E402
import saju_engine.calendar as b_calendar  # noqa: E402
import saju_engine.classics as b_classics  # noqa: E402
import saju_engine.models as b_models  # noqa: E402
import saju_engine.saju as b_saju  # noqa: E402
from lunar_python import LunarYear, Solar  # noqa: E402
from pydantic import ValidationError  # noqa: E402


class _FrozenDate(date):
    """date.today()를 기준일로 고정한다(두 엔진의 입력 검증이 오늘 날짜를 읽는다)."""

    @classmethod
    def today(cls) -> _FrozenDate:
        return cls(REFERENCE_DATE.year, REFERENCE_DATE.month, REFERENCE_DATE.day)


_LUNAR_YEARS: dict[int, LunarYear] = {}
_build_lunar_year = LunarYear.fromYear


def _cached_lunar_year(year: int) -> LunarYear:
    """lunar_python은 마지막 한 해만 캐시해 같은 해를 수천 번 다시 계산한다. 결과는 같고 속도만 바꾼다."""
    if year not in _LUNAR_YEARS:
        _LUNAR_YEARS[year] = _build_lunar_year(year)
    return _LUNAR_YEARS[year]


LunarYear.fromYear = staticmethod(_cached_lunar_year)
a_models.date = _FrozenDate
b_models.date = _FrozenDate
# 고전 렌즈(격국·조후 등)는 해석 층이라 이 데이터 범위 밖이다. 계산 결과에는 영향이 없다.
b_classics.attach_classic_lenses = lambda profile, **_: None

GAN_ORDER = "甲乙丙丁戊己庚辛壬癸"
ZHI_ORDER = "子丑寅卯辰巳午未申酉戌亥"
PILLAR_KEYS = (("year", "year"), ("month", "month"), ("day", "day"), ("time", "hour"))
SPECIAL_GROUP_INDEX = {label: index for index, (_, label, _) in enumerate(b_saju.SPECIAL_DATE_GROUPS)}
KST = ZoneInfo("Asia/Seoul")


# ---------------------------------------------------------------- normalize

def _polarity(char: str, order: str) -> str:
    return "양" if order.index(char) % 2 == 0 else "음"


def _ganzhi_block(item: dict[str, Any]) -> dict[str, Any]:
    """엔진의 _luck_item 결과(대운·세운·월운 한 칸). 오행·음양·읽기는 기둥 표와 같은 규칙이라 줄인다."""
    return {
        "ganzhi": item["gan_zhi"],
        "ganzhiKo": item["gan_zhi_ko"],
        "ganTenGod": item["stem_ten_god"],
        "zhiTenGod": item["branch_main_ten_god"],
    }


def _pillar(p: dict[str, Any]) -> dict[str, Any]:
    gan, zhi = p["gan"], p["zhi"]
    return {
        "ganzhi": p["gan_zhi"],
        "ganzhiKo": p["gan_zhi_ko"],
        "gan": gan,
        "ganKo": p["gan_ko"],
        "ganElement": p["gan_element"],
        "ganPolarity": _polarity(gan, GAN_ORDER),
        "ganTenGod": p["stem_ten_god"],
        "zhi": zhi,
        "zhiKo": p["zhi_ko"],
        "zhiElement": p["zhi_element"],
        "zhiPolarity": _polarity(zhi, ZHI_ORDER),
        "zhiTenGod": p["branch_main_ten_god"],
        "hiddenStems": [
            {
                "gan": h["stem"],
                "ganKo": h["stem_ko"],
                "element": h["element"],
                "tenGod": h["ten_god"],
                "main": h["is_main"],
            }
            for h in p["hidden_stems"]
        ],
        "estimated": bool(p.get("estimated", False)),
    }


def _boundary(b: dict[str, str]) -> dict[str, str]:
    return {"name": b["name"], "datetime": b["timestamp"]}


def normalize(
    case_id: str,
    profile: dict[str, Any],
    lunar_birth: dict[str, Any],
    decades: list[dict[str, Any]],
    special_dates: list[dict[str, str]],
) -> dict[str, Any]:
    by_key = {p["key"]: p for p in profile["pillars"]}
    luck = profile["luck"]
    start = luck["start"]
    dm = profile["day_master"]
    return {
        "id": case_id,
        "solarBirth": profile["solar_birth"],
        "lunarBirth": lunar_birth,
        "timeKnown": profile["time_known"],
        "pillars": {out: (_pillar(by_key[key]) if key in by_key else None) for key, out in PILLAR_KEYS},
        "dayMaster": {
            "gan": dm["gan"],
            "ganKo": dm["reading"],
            "element": dm["element"],
            "polarity": dm["polarity"],
        },
        "elementCounts": dict(profile["element_counts"]),
        "elementCountTotal": profile["element_count_total"],
        "luck": {
            "forward": luck["direction"] == "순행",
            "direction": luck["direction"],
            "start": {
                "years": start["years_after_birth"],
                "months": start["months_after_birth"],
                "days": start["days_after_birth"],
                "date": start["solar_date"],
                "estimated": start["estimated"],
            },
            "decades": [
                {
                    **_ganzhi_block(d),
                    "startYear": d["start_year"],
                    "endYear": d["end_year"],
                    "startAge": d["start_age"],
                    "endAge": d["end_age"],
                    "startDate": d["transition_date"],
                    "endDate": d["end_date"],
                }
                for d in decades
            ],
        },
        "annual": [
            {"year": item["year"], **_ganzhi_block(item)}
            for item in (luck["current_year"], luck["next_year"])
        ],
        "monthly": [
            {
                **_ganzhi_block(m),
                "start": _boundary(m["boundary_start"]),
                "end": _boundary(m["boundary_end"]),
            }
            for m in luck["monthly_flow"]
        ],
        "specialDates": [
            {
                "group": SPECIAL_GROUP_INDEX[s["label"]],
                "date": s["date"],
                "ganzhi": s["gan_zhi"],
                "tenGod": s["ten_god"],
            }
            for s in special_dates
        ],
    }


# ---------------------------------------------------------------- engines

def _birth_fields(case: dict[str, Any]) -> dict[str, Any]:
    unknown = case["hour"] is None
    return {
        "name": "golden",
        "birth_time": None if unknown else time(case["hour"], case["minute"]),
        "birth_time_unknown": unknown,
        "gender": case["gender"],
        "calendar_type": case["calendar"],
        "is_leap_month": case["isLeapMonth"],
    }


def run_a(case: dict[str, Any]) -> dict[str, Any]:
    request = a_models.SajuRequest(
        birth_date=date(case["year"], case["month"], case["day"]),
        relationship_status="single",
        **_birth_fields(case),
    )
    profile = a_saju.build_saju_profile(request, reference_date=REFERENCE_DATE)
    special = a_saju.build_saju_special_dates(request, reference_date=REFERENCE_DATE)

    # A는 전체 대운 목록을 돌려주지 않는다(현재·다음만). 같은 함수로 saju.py:549-569를 그대로 다시 돌린다.
    lunar, _ = a_saju._birth_lunar_and_solar(request)
    eight_char = lunar.getEightChar()
    day_gan = eight_char.getDayGan()
    yun = eight_char.getYun(1 if request.gender == "male" else 0)
    first = date.fromisoformat(yun.getStartSolar().toYmd())
    decades = []
    for index, item in enumerate(i for i in yun.getDaYun(12) if i.getGanZhi()):
        transition = a_saju._shift_years(first, index * 10)
        following = a_saju._shift_years(transition, 10)
        decades.append(
            a_saju._luck_item(
                day_gan,
                item.getGanZhi(),
                start_year=item.getStartYear(),
                end_year=item.getEndYear(),
                start_age=item.getStartAge(),
                end_age=item.getEndAge(),
                transition_date=transition.isoformat(),
                end_date=(following - timedelta(days=1)).isoformat(),
            )
        )
    for key in ("current_decade", "next_decade"):
        shown = profile["luck"][key]
        assert shown is None or shown in decades, f"{case['id']}: A {key} not in rebuilt decades"

    month = lunar.getMonth()
    lunar_birth = {
        "year": lunar.getYear(),
        "month": abs(month),
        "day": lunar.getDay(),
        "isLeapMonth": month < 0,
    }
    return normalize(case["id"], profile, lunar_birth, decades, special)


def run_b(case: dict[str, Any]) -> dict[str, Any]:
    request = b_models.SajuRequest(
        birth_date=f"{case['year']:04d}-{case['month']:02d}-{case['day']:02d}",
        **_birth_fields(case),
    )
    profile = b_saju.build_saju_profile(request, reference_date=REFERENCE_DATE)
    special = b_saju.build_saju_special_dates(request, reference_date=REFERENCE_DATE, profile=profile)
    ld = profile["lunar_date"]
    lunar_birth = {
        "year": ld["year"],
        "month": ld["month"],
        "day": ld["day"],
        "isLeapMonth": ld["is_leap_month"],
    }
    return normalize(case["id"], profile, lunar_birth, profile["luck"]["decades"], special)


def safely(engine: Callable[[dict[str, Any]], dict[str, Any]], case: dict[str, Any]) -> dict[str, Any]:
    try:
        return engine(case)
    except ValidationError as error:
        return {"id": case["id"], "error": error.errors()[0]["msg"]}
    except Exception as error:  # 엔진 오류는 기록만 하고 계속한다
        return {"id": case["id"], "error": f"{type(error).__name__}: {error}"}


# ---------------------------------------------------------------- diff

_GANZHI_DERIVED = {"ganzhiKo", "gan", "ganKo", "ganElement", "ganPolarity", "zhi", "zhiKo", "zhiElement", "zhiPolarity"}
_TEN_GOD_KEYS = {"ganTenGod", "zhiTenGod", "tenGod"}


def _group(path: list[str]) -> str:
    """차이 경로를 묶는다. 간지에서 따라 나오는 글자는 ganzhi로, 일간이 바뀌어 달라지는 십신은 tenGods로."""
    if path[0] in ("solarBirth", "lunarBirth", "dayMaster", "elementCounts", "elementCountTotal"):
        return path[0]
    leaf = path[-1]
    if leaf in _TEN_GOD_KEYS:
        return ".".join([*path[:-1][:2], "tenGods"])
    if path[0] == "pillars":
        return ".".join(path[:2] + (["estimated"] if leaf == "estimated" else []))
    path = [("ganzhi" if part in _GANZHI_DERIVED else part) for part in path]
    return ".".join(path[:3])


def _leaf_diffs(a: Any, b: Any, path: list[str], out: set[str]) -> None:
    if isinstance(a, dict) and isinstance(b, dict):
        for key in dict.fromkeys([*a, *b]):
            _leaf_diffs(a.get(key), b.get(key), [*path, key], out)
    elif isinstance(a, list) and isinstance(b, list):
        if len(a) != len(b):
            out.add(_group([*path[:-1], f"{path[-1]}.length"]))
        for x, y in zip(a, b):
            _leaf_diffs(x, y, [*path[:-1], f"{path[-1]}[]"], out)
    elif a != b:
        out.add(_group(path))


def _causes(case: dict[str, Any], a: dict[str, Any], b: dict[str, Any]) -> list[str]:
    """한 입력의 A/B 차이를 원인별로 나눈다(01-calendar.md "엔진 차이"의 항목 이름)."""
    if "error" in a or "error" in b:
        return [] if "error" in a and "error" in b else ["D1-lunar-conversion"]
    found = []
    same_birth = a["solarBirth"] == b["solarBirth"]
    if not same_birth:
        found.append("D1-lunar-conversion")
    if case["calendar"] == "solar" and a["lunarBirth"] != b["lunarBirth"]:
        found.append("D2-lunar-display")
    term_pillars = ("year", "month")
    pillars_differ = any(a["pillars"][k]["ganzhi"] != b["pillars"][k]["ganzhi"] for k in term_pillars)
    if same_birth and pillars_differ:
        found.append("D3-term-clock-pillars")
    if any(b["pillars"][k]["estimated"] for k in term_pillars):
        found.append("D4-unknown-time-flag")
    if same_birth and not pillars_differ and a["luck"]["start"] != b["luck"]["start"]:
        found.append("D5-term-clock-luck-start")
    same_start = a["luck"]["start"]["date"] == b["luck"]["start"]["date"]
    if same_birth and not pillars_differ and same_start and a["luck"]["decades"] != b["luck"]["decades"]:
        found.append("D6-decade-end-date")
    if [m["start"] for m in a["monthly"]] != [m["start"] for m in b["monthly"]]:
        found.append("D7-monthly-boundary-clock")
    return found


def case_diff(a: dict[str, Any], b: dict[str, Any]) -> set[str]:
    if "error" in a or "error" in b:
        if "error" in a and "error" in b:
            return set()
        return {"error.aOnly" if "error" in a else "error.bOnly"}
    found: set[str] = set()
    _leaf_diffs(a, b, [], found)
    return found


# ---------------------------------------------------------------- timezone sensitivity

def _offset_label(offset: timedelta) -> str:
    total = int(offset.total_seconds())
    h, rest = divmod(total, 3600)
    m, s = divmod(rest, 60)
    return f"+{h:02d}:{m:02d}" + (f":{s:02d}" if s else "")


def _b_rule_pillars(clock: datetime) -> dict[str, str]:
    solar = Solar.fromYmdHms(clock.year, clock.month, clock.day, clock.hour, clock.minute, 0)
    civil = solar.getLunar().getEightChar()
    terms = b_calendar.term_lunar(solar).getEightChar()
    return {"year": terms.getYear(), "month": terms.getMonth(), "day": civil.getDay(), "hour": civil.getTime()}


def timezone_sensitivity(canonical: list[dict[str, Any]]) -> dict[str, Any]:
    """Asia/Seoul 역사 시간대(IANA tzdata)로 고치면 B 규칙의 기둥이 바뀌는지 센다. 정보용."""
    groups: dict[str, dict[str, Any]] = {}
    for row in canonical:
        if "error" in row or not row["timeKnown"]:
            continue
        clock = datetime.fromisoformat(row["solarBirth"])
        offset = clock.replace(tzinfo=KST).utcoffset()
        if offset == timedelta(hours=9):
            continue
        fixed = clock + (timedelta(hours=9) - offset)
        before, after = _b_rule_pillars(clock), _b_rule_pillars(fixed)
        group = groups.setdefault(
            _offset_label(offset),
            {"cases": 0, "anyPillarChanged": 0, "changed": dict.fromkeys(before, 0), "examples": []},
        )
        group["cases"] += 1
        changed = [key for key in before if before[key] != after[key]]
        for key in changed:
            group["changed"][key] += 1
        if changed:
            group["anyPillarChanged"] += 1
            if len(group["examples"]) < DIFF_EXAMPLES:
                group["examples"].append(row["id"])
    return dict(sorted(groups.items()))


# ---------------------------------------------------------------- main

def _dump(value: Any) -> str:
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


def main() -> None:
    cases = [json.loads(line) for line in INPUTS.read_text(encoding="utf-8").splitlines() if line.strip()]
    canonical: list[dict[str, Any]] = []
    fields: dict[str, dict[str, Any]] = {}
    tags: Counter[str] = Counter()
    errors = {"A": 0, "B": 0, "both": 0}
    error_messages = {"A": Counter(), "B": Counter()}
    any_diff = 0
    causes: dict[str, dict[str, Any]] = {}

    for case in cases:
        a, b = safely(run_a, case), safely(run_b, case)
        canonical.append(b)
        for name, row in (("A", a), ("B", b)):
            if "error" in row:
                errors[name] += 1
                error_messages[name][row["error"]] += 1
        if "error" in a and "error" in b:
            errors["both"] += 1
        found = case_diff(a, b)
        if found:
            any_diff += 1
            tags[case["tag"]] += 1
        for cause in _causes(case, a, b):
            entry = causes.setdefault(cause, {"count": 0, "examples": []})
            entry["count"] += 1
            if len(entry["examples"]) < DIFF_EXAMPLES:
                entry["examples"].append(case["id"])
        for path in sorted(found):
            entry = fields.setdefault(path, {"count": 0, "examples": []})
            entry["count"] += 1
            if len(entry["examples"]) < DIFF_EXAMPLES:
                entry["examples"].append(case["id"])

    OUT_CANONICAL.write_text("".join(_dump(row) + "\n" for row in canonical), encoding="utf-8")

    summary = {
        "referenceDate": REFERENCE_DATE.isoformat(),
        "canonical": "B",
        "inputs": len(cases),
        "errors": {
            **errors,
            "messages": {name: dict(sorted(c.items())) for name, c in error_messages.items()},
        },
        "casesWithAnyDiff": any_diff,
        "casesWithAnyDiffByTag": dict(sorted(tags.items())),
        "causes": dict(sorted(causes.items())),
        "fields": dict(sorted(fields.items())),
        "timezoneSensitivity": timezone_sensitivity(canonical),
    }
    OUT_DIFF.write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print(f"inputs {len(cases)} · errors A {errors['A']} B {errors['B']} both {errors['both']}")
    print(f"cases with any A/B difference: {any_diff}")
    for path, entry in sorted(causes.items()):
        print(f"  {path}: {entry['count']}")
    print(f"wrote {OUT_CANONICAL.relative_to(ROOT)}, {OUT_DIFF.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
