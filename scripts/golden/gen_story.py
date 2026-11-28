"""Golden data for the interpretation and cast layer (docs/rules/02-interpretation.md).

    PYTHONDONTWRITEBYTECODE=1 python3 scripts/golden/gen_story.py

Reads fixtures/golden/inputs.jsonl, runs engine B (saju-animation/engine, imported read-only) with the reference
date frozen at 2026-11-28 (Asia/Seoul), and writes one line per input id to
  fixtures/golden/story.jsonl  the five classic lenses, 신강/신약, 용신, 격국, crossing and decades as build_story sees them
  fixtures/golden/cast.jsonl   the video cast (Python port of fable.rs::cast, scripts/golden/cast_reference.py)
  fixtures/golden/luck.jsonl   the luck values outside the decade map: the decade running at the reference date
                               (no age limit), the "new" decade (730 days), the yearly outlook and the twelve
                               monthly windows with their lens readings, and the free-summary pick (review M2, L3)
An input the engine rejects becomes {"id", "error"}. Before writing, the cast port must satisfy every expectation
transcribed from the Rust unit tests (fixtures/golden/cast-rust-cases.json). Needs Python 3.11: from 3.12 on,
float sum() is compensated and the 강약 ratio can change in its last digit (engine/SOURCE.md).
"""

from __future__ import annotations

import sys

sys.dont_write_bytecode = True  # engine B is read-only: never leave __pycache__ behind

import copy
from datetime import date
import json
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[2]
ENGINE_B = Path("/Users/codetonic/Documents/cusor/saju-animation/engine")
INPUTS = ROOT / "fixtures/golden/inputs.jsonl"
RUST_CASES = ROOT / "fixtures/golden/cast-rust-cases.json"
STORY_OUT = ROOT / "fixtures/golden/story.jsonl"
CAST_OUT = ROOT / "fixtures/golden/cast.jsonl"
LUCK_OUT = ROOT / "fixtures/golden/luck.jsonl"
REFERENCE_DATE = date(2026, 11, 28)

sys.path.insert(0, str(ENGINE_B))
sys.path.insert(0, str(Path(__file__).resolve().parent))

from pydantic import ValidationError  # noqa: E402

from saju_engine import classics, models  # noqa: E402
from saju_engine.models import SajuRequest  # noqa: E402
from saju_engine.saju import (  # noqa: E402
    REPORT_DATE, SPECIAL_DATE_GROUPS, _build_monthly_flow, build_saju_profile, build_saju_special_dates,
)
from saju_engine.story import build_story  # noqa: E402

import cast_reference  # noqa: E402


class _FrozenDate(date):
    """models.SajuRequest validates birth dates against date.today(); freeze that to the reference date."""

    @classmethod
    def today(cls) -> date:
        return REFERENCE_DATE


models.date = _FrozenDate
SPECIAL_GROUP_OF = {label: index for index, (_, label, _) in enumerate(SPECIAL_DATE_GROUPS)}
REPORT_DATE.set(REFERENCE_DATE)


# ── Rust test expectations ─────────────────────────────────────────────────────

def _at(value: Any, path: str) -> Any:
    for part in path.split("."):
        value = value[int(part)] if isinstance(value, list) else value[part]
    return value


def check_rust_cases() -> int:
    """Assert the cast port against fixtures/golden/cast-rust-cases.json; return the number of checks."""
    cases = json.loads(RUST_CASES.read_text(encoding="utf-8"))
    checks = 0
    stories = {}

    def ok(condition: bool, label: str) -> None:
        nonlocal checks
        if not condition:
            raise AssertionError(f"cast port fails a Rust expectation: {label}")
        checks += 1

    for case in cases["cast"]:
        if "rows" in case:
            for row in case["rows"]:
                story = copy.deepcopy(case["template"])
                story["dayMaster"].update(stemKo=row["stemKo"], element=row["element"])
                got = cast_reference.cast(story)
                for key in ("character", "companions", "burden"):
                    ok(got is not None and got[key] == row[key], f"{case['name']} {row['stemKo']} {key}")
            continue
        stories[case["name"]] = case["story"]
        got = cast_reference.cast(case["story"])
        if case.get("isNone"):
            ok(got is None, case["name"])
            continue
        ok(got is not None, case["name"])
        for item in case.get("expect", []):
            ok(_at(got, item["path"]) == item["equals"], f"{case['name']} {item['path']}")
        if "keys" in case:
            ok(list(got) == case["keys"], f"{case['name']} key order")
    for item in cases["particle"]:
        ok(cast_reference.particle(*item["args"]) == item["equals"], f"particle {item['args']}")
    for item in cases["allowedYears"]:
        story = item.get("story") or stories[item["storyRef"]]
        years = cast_reference.allowed_years(story, cast_reference.cast(story), item["excerpts"])
        if "equals" in item:
            ok(years == item["equals"], item["name"])
        ok(all(y in years for y in item.get("contains", [])), item["name"] + " contains")
        ok(not any(y in years for y in item.get("excludes", [])), item["name"] + " excludes")
    edges = cases.get("portEdges", {})
    for item in edges.get("allowedYears", []):
        story = {**stories[item["storyRef"]], "referenceDate": item["referenceDate"]}
        years = cast_reference.allowed_years(story, cast_reference.cast(story), item["excerpts"])
        ok(years == item["equals"], "portEdges " + item["name"])
    for item in edges.get("windows", []):
        ok(cast_reference.windows(item["profile"]) == item["equals"], "portEdges " + item["name"])
    kinds = cases["kindScenes"]
    ok([cast_reference.kind_scene(k) for k in kinds["order"]] == kinds["equals"], "kind_scene")
    ok(cast_reference.scene_ids(kinds["sceneIds"]["kind"]) == kinds["sceneIds"]["equals"], "scene_ids")
    for item in cases["windows"]:
        months = _build_monthly_flow(item["dayGan"], date.fromisoformat(item["reference"]))[:3]
        label = f"{item['name']} {item['reference']}"
        if "firstItem" in item:
            first = months[0]
            ok([k for k in first if k in item["firstItem"]] == list(item["firstItem"]), label + " key order")
            ok({k: first[k] for k in item["firstItem"]} == item["firstItem"], label + " first item")
            ok(months[1]["reference_date"] == item["secondReferenceDate"], label + " second reference")
        if "items" in item:
            ok([[m["gan_zhi"], m["boundary_label"]] for m in months] == item["items"], label)
        if "names" in item:
            ok([m["boundary_start"]["name"] for m in months] == item["names"], label)
        if "firstName" in item:
            ok(months[0]["boundary_start"]["name"] == item["firstName"], label)
    return checks


# ── one input ─────────────────────────────────────────────────────────────────

def request_of(row: dict[str, Any]) -> SajuRequest:
    unknown = row["hour"] is None
    return SajuRequest(
        name="골든",
        birth_date=f"{row['year']:04d}-{row['month']:02d}-{row['day']:02d}",
        birth_time=None if unknown else f"{row['hour']:02d}:{row['minute']:02d}",
        birth_time_unknown=unknown,
        gender=row["gender"],
        calendar_type=row["calendar"],
        is_leap_month=row["isLeapMonth"],
    )


def _checks(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [{"target": item["target"], "visible": item["visible"], "presence": item["presence"]} for item in items]


def normalize(row_id: str, story: dict[str, Any], profile: dict[str, Any], special: list[dict[str, str]]) -> dict[str, Any]:
    """The rule outputs of one chart; captions, scene timing and other wording are left out."""
    lenses = profile["classics"]
    skeleton, structure, season = lenses["skeleton"], lenses["structure"], lenses["season"]
    force, book, synthesis = lenses["force"], lenses["encyclopedia"], lenses["synthesis"]
    by_category, _ = classics._weights(classics._Chart(profile["pillars"]))
    month = profile["month_command"]
    day = profile["day_master"]
    visible = [d for d in profile["luck"]["decades"] if d.get("lens") and d["start_age"] <= classics.DECADE_MAP_LAST_AGE]
    assert [d["gan_zhi"] for d in visible] == [d["ganZhi"] for d in story["decades"]], row_id
    return {
        "id": row_id,
        "referenceDate": story["referenceDate"],
        "timeKnown": profile["time_known"],
        "scope": lenses["scope"],
        "dayMaster": {"stem": day["gan"], "stemKo": day["reading"], "element": day["element"],
                      "polarity": day["polarity"], "label": day["label"]},
        "monthCommand": {"branch": month["zhi"], "element": month["element"], "mainStem": month["main_stem"],
                         "mainTenGod": month["main_ten_god"]},
        "season": {
            **{k: story["season"][k] for k in ("label", "season", "weather", "needs", "primaryStem", "primaryElement",
                                                "primaryPresent", "primaryHidden")},
            "primaryPresence": season["primary"]["presence"],
            "supporting": [s["stem"] for s in season["supporting"]],
            "warmers": season["warmers"], "coolers": season["coolers"],
        },
        "force": {
            "side": force["side"], "verdict": force["verdict"],
            "ratio": classics.support_ratio(profile["pillars"]),
            "byCategory": by_category,
            "lean": story["force"]["lean"],
            "deukryeong": force["deukryeong"], "deukji": force["deukji"], "deukse": force["deukse"],
            "cause": force["cause"],
            "useful": story["force"]["useful"],
            "roles": {role: force["eokbu"][role] for role in ("용신", "희신", "기신", "구신", "한신")},
            "yongsinPresence": force["eokbu"]["yongsin_presence"],
            "roots": force["roots"],
            "elementRank": force["element_rank"], "absentElements": force["absent_elements"],
            "flow": force["flow"], "review": force["review"],
        },
        "structure": {
            "name": structure["name"], "rule": structure["rule"], "mode": structure["mode"],
            "revealed": structure["revealed"], "verdict": structure["verdict"],
            "helpers": _checks(structure["helpers"]), "breakers": _checks(structure["breakers"]),
            "notes": structure["notes"],
        },
        "skeleton": {
            "monthTenGod": skeleton["month_command"]["ten_god"],
            "hiddenOnly": skeleton["hidden_only"], "missing": skeleton["missing"],
            "categoryPresence": skeleton["category_presence"],
            "twelveStages": skeleton["twelve_stages"],
            "spouse": {k: skeleton["spouse"][k] for k in ("palace_ten_god", "palace_stage", "star", "star_presence")},
        },
        "encyclopedia": {"nayin": book["nayin"], "stars": book["stars"], "void": book["void"]},
        "relations": [{k: r[k] for k in ("scope", "name", "element", "positions", "adjacent")} for r in lenses["relations"]],
        "synthesis": {"wanted": synthesis["wanted"], "agree": synthesis["agree"], "allThree": synthesis["all_three"]},
        "crossing": {k: story["crossing"][k] for k in ("kind", "agree", "conflict")},
        "decades": [
            {
                **{k: d[k] for k in ("ganZhi", "ganZhiKo", "startYear", "endYear", "startAge", "endAge")},
                "transitionDate": src["transition_date"], "endDate": src["end_date"],
                "readings": {"force": src["lens"]["force"]["reading"], "season": src["lens"]["season"]["reading"],
                             "structure": src["lens"]["structure"]["reading"]},
                "roles": [src["lens"]["force"]["stem_role"], src["lens"]["force"]["branch_role"]],
                "climate": src["lens"]["season"]["climate"],
                "relations": [r["name"] for r in src["lens"]["relations"]],
                "toneKey": d["toneKey"], "when": d["when"],
            }
            for d, src in zip(story["decades"], visible)
        ],
        "specialDates": [
            {"group": SPECIAL_GROUP_OF[s["label"]], "date": s["date"], "ganZhi": s["gan_zhi"], "tenGod": s["ten_god"]}
            for s in special
        ],
    }


TONE_KEY_OF = {phrase: key for key, phrase in classics.TONES.items()}


def tone_group(phrase: str | None) -> str:
    """server/service/src/summary.rs L87-112 (ToneGroup::of_phrase → of_key) and L189-195 (decade_tone):
    support·lean_support → support, burden·lean_burden → burden, anything else (mixed, even, an unknown
    phrase, or no current decade) → mixed."""
    key = TONE_KEY_OF.get(phrase, "mixed") if isinstance(phrase, str) else "mixed"
    return "support" if key in ("support", "lean_support") else "burden" if key in ("burden", "lean_burden") else "mixed"


def _lens_row(item: dict[str, Any]) -> dict[str, Any]:
    lens = item["lens"]
    return {
        "ganZhi": item["gan_zhi"],
        "readings": {"force": lens["force"]["reading"], "season": lens["season"]["reading"],
                     "structure": lens["structure"]["reading"]},
        "roles": [lens["force"]["stem_role"], lens["force"]["branch_role"]],
        "climate": lens["season"]["climate"],
        "relations": [{"name": r["name"], "with": r["with"]} for r in lens["relations"]],
        "toneKey": TONE_KEY_OF[lens["tone"]],
    }


def _decade_ref(decade: dict[str, Any] | None) -> dict[str, Any] | None:
    if decade is None:
        return None
    return {"ganZhi": decade["gan_zhi"], "transitionDate": decade["transition_date"], "endDate": decade["end_date"],
            "startAge": decade["start_age"], "toneKey": TONE_KEY_OF[decade["lens"]["tone"]]}


def luck_line(row_id: str, profile: dict[str, Any]) -> dict[str, Any]:
    """Luck values the decade map (story.jsonl `decades`) does not carry. Engine B saju.py L640-675, L772,
    L818-842 and classics.py attach_classic_lenses; the summary pick is summary.rs L259-268."""
    luck = profile["luck"]
    current = luck["current_decade"]
    return {
        "id": row_id,
        "elementCountsEstimated": profile["element_counts_estimated"],
        "uncertainPillars": profile["uncertain_pillars"],
        "currentDecade": _decade_ref(current),
        "nextDecade": _decade_ref(luck["next_decade"]),
        "newDecade": _decade_ref(luck["new_decade"]),
        "newDecadeYears": luck["new_decade_years"],
        "annualYear": luck["current_year"]["year"],
        "annualOutlook": [{"year": item["year"], **_lens_row(item)} for item in luck["annual_outlook"]],
        "monthly": [{"start": item["boundary_start"]["name"], "startDate": item["boundary_start"]["date"],
                     **_lens_row(item)} for item in luck["monthly_flow"]],
        "summaryPick": {
            "strong": profile["classics"]["force"]["side"] != "신약",
            "toneGroup": tone_group(((current or {}).get("lens") or {}).get("tone")),
        },
    }


def _recompute_windows(profile: dict[str, Any]) -> list[dict[str, Any]]:
    """report.rs L312-318: three monthly items from the reference date, each decorated with its lens."""
    items = _build_monthly_flow(profile["day_master"]["gan"], date.fromisoformat(profile["reference_date"]))
    items = items[:cast_reference.WINDOWS]
    for item in items:
        item["lens"] = classics.luck_lens(profile["classics"], profile["pillars"], item)
    return items


def run_one(row: dict[str, Any]) -> tuple[dict[str, Any], dict[str, Any], dict[str, Any], dict[str, Any]]:
    request = request_of(row)
    profile = build_saju_profile(request, reference_date=REFERENCE_DATE)
    story = build_story(profile, request.name)
    special = build_saju_special_dates(request, reference_date=REFERENCE_DATE, profile=profile)
    cast = cast_reference.cast(story)
    cast_line = {"id": row["id"], "cast": cast, "windows": cast_reference.windows(profile, _recompute_windows)}
    solar_year = int(profile["solar_birth"][:4])
    return (normalize(row["id"], story, profile, special), cast_line, {"solarYear": solar_year},
            luck_line(row["id"], profile))


def error_text(error: Exception) -> str:
    if isinstance(error, ValidationError):
        return f"ValidationError: {error.errors()[0]['msg']}"
    return f"{type(error).__name__}: {error}"


def dumps(value: Any) -> str:
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


def main() -> int:
    if sys.version_info[:2] != (3, 11):
        print(f"warning: Python {sys.version.split()[0]}; the golden ratio values assume 3.11", file=sys.stderr)
    checks = check_rust_cases()
    rows = [json.loads(line) for line in INPUTS.read_text(encoding="utf-8").splitlines() if line.strip()]
    story_lines, cast_lines, luck_lines, errors, no_cast, year_gap = [], [], [], 0, 0, 0
    for row in rows:
        try:
            story, cast, extra, luck = run_one(row)
        except Exception as error:  # one bad input must not stop the run
            errors += 1
            story_lines.append(dumps({"id": row["id"], "error": error_text(error)}))
            cast_lines.append(dumps({"id": row["id"], "error": error_text(error)}))
            luck_lines.append(dumps({"id": row["id"], "error": error_text(error)}))
            continue
        story_lines.append(dumps(story))
        cast_lines.append(dumps(cast))
        luck_lines.append(dumps(luck))
        no_cast += cast["cast"] is None
        helper = (cast["cast"] or {}).get("helper")
        if helper is not None and story["decades"]:
            first = story["decades"][0]
            year_gap += first["startYear"] - first["startAge"] + 1 != extra["solarYear"]
    STORY_OUT.write_text("\n".join(story_lines) + "\n", encoding="utf-8")
    CAST_OUT.write_text("\n".join(cast_lines) + "\n", encoding="utf-8")
    LUCK_OUT.write_text("\n".join(luck_lines) + "\n", encoding="utf-8")
    print(f"rust expectations: {checks} passed")
    print(f"inputs {len(rows)} · ok {len(rows) - errors} · errors {errors} · cast null {no_cast} · "
          f"cast birth year (first decade) != solar birth year {year_gap}")
    print(f"wrote {STORY_OUT.relative_to(ROOT)}, {CAST_OUT.relative_to(ROOT)} and {LUCK_OUT.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
