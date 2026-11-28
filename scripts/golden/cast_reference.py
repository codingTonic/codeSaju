"""Python reference port of the video cast rules of engine B (Rust, read-only; cargo is not installed).

Sources (saju-animation, working tree as of 2026-11-28):
  server/service/src/fable.rs         CHARACTERS L17-28, ELEMENT_WORDS L31, ZODIAC L151-164, ELEMENT_MONTHS L166-172,
                                      HELPER_SPAN L174, Helper::new L176-194, Cast::to_value L201-217,
                                      particle L229-235, cast() L241-294, reference_year L343-345,
                                      allowed_years L347-365
  server/service/src/report_fable.rs  kind_scene L22-30, scene_ids L33-43
  server/service/src/report.rs        WINDOWS L54, Window::from_item L264-290, windows() L292-319
  server/core/src/lib.rs              ELEMENTS L14, BRANCH_ELEMENT L48, generates L105, controls L110

Every function takes and returns plain JSON-like values so it can be compared byte for byte with the Rust output.
Dict insertion order follows the Rust `json!` order (serde_json `preserve_order` is on: server/Cargo.toml).
"""

from __future__ import annotations

import json
import re
from datetime import date
from typing import Any

# server/core/src/lib.rs L14, L48: element order and the element of each branch 子..亥.
ELEMENTS = ("목", "화", "토", "금", "수")
BRANCH_ELEMENT = (4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4)

# fable.rs L17-28: day-master stem (Korean reading) -> character drawn for it.
CHARACTERS = {
    "갑": "큰 나무", "을": "풀꽃", "병": "해", "정": "등불", "무": "산",
    "기": "밭", "경": "쇳덩이", "신": "보석", "임": "큰 강", "계": "이슬",
}
# fable.rs L31
ELEMENT_WORDS = {"목": "나무", "화": "불", "토": "흙", "금": "쇠", "수": "물"}
# fable.rs L53-54
BURDEN_TONES = ("burden", "lean_burden")
SUPPORT_TONES = ("support", "lean_support")
# fable.rs L151-164, indexed by branch 子..亥.
ZODIAC = ("쥐", "소", "호랑이", "토끼", "용", "뱀", "말", "양", "원숭이", "닭", "개", "돼지")
# fable.rs L166-172
ELEMENT_MONTHS = {
    "목": "2월 초~4월 초",
    "화": "5월 초~7월 초",
    "토": "1·4·7·10월 무렵(계절이 바뀌는 달)",
    "금": "8월 초~10월 초",
    "수": "11월 초~1월 초",
}
# fable.rs L174
HELPER_SPAN = 12
# report.rs L54
WINDOWS = 3
# report_fable.rs L22-30
KIND_SCENES = {"love": "facing", "work": "workbench", "money": "scales", "people": "companions", "other": "pond"}


def _generates(element: int) -> int:  # core lib.rs L105
    return (element + 1) % 5


def _controls(element: int) -> int:  # core lib.rs L110
    return (element + 2) % 5


def _element_named(value: Any) -> int | None:  # fable.rs L237-239
    return ELEMENTS.index(value) if isinstance(value, str) and value in ELEMENTS else None


def _as_i64(value: Any) -> int | None:
    """serde_json `as_i64`: integers only (bool is not a number in JSON)."""
    return value if isinstance(value, int) and not isinstance(value, bool) else None


def _as_str(value: Any) -> str | None:
    return value if isinstance(value, str) else None


def _get(value: Any, key: str) -> Any:
    """serde_json indexing: a missing key or a non-object gives Null."""
    return value.get(key) if isinstance(value, dict) else None


def element_word(element: str) -> str:  # fable.rs L224-226
    return ELEMENT_WORDS.get(element, element)


def particle(word: str, with_: str, without: str) -> str:  # fable.rs L229-235
    last = word[-1] if word else ""
    batchim = "가" <= last <= "힣" and (ord(last) - 0xAC00) % 28 != 0
    return with_ if batchim else without


def decade_from_story(decade: Any) -> dict[str, Any] | None:
    """fable.rs L88-96 (Decade::from_story) + L98-103 (to_value key order)."""
    gan_zhi_ko = _as_str(_get(decade, "ganZhiKo"))
    if not gan_zhi_ko:
        return None
    values = {key: _as_i64(_get(decade, key)) for key in ("startYear", "endYear", "startAge", "endAge")}
    if any(v is None for v in values.values()):
        return None
    return {"ganZhiKo": gan_zhi_ko, **values}


def helper(element: str, birth_year: int) -> dict[str, Any] | None:
    """fable.rs L176-194. Years count by the plain Gregorian year number: branch = (year - 4) mod 12 (L180).

    The Rust comment says a year starts at 입춘, but the code does not look at 입춘; this port keeps the code.
    """
    months = ELEMENT_MONTHS.get(element)
    if months is None:
        return None
    zodiac = [ZODIAC[b] for b in range(12) if ELEMENTS[BRANCH_ELEMENT[b]] == element]
    years = [y for y in range(birth_year - HELPER_SPAN, birth_year + HELPER_SPAN + 1)
             if ELEMENTS[BRANCH_ELEMENT[(y - 4) % 12]] == element]
    return {"element": element, "zodiac": zodiac, "years": years, "months": months}


def cast(story: Any) -> dict[str, Any] | None:
    """fable.rs L241-294 `cast()` followed by `Cast::to_value()` L203-216 (without windows).

    Returns None exactly where the Rust returns None.
    """
    day = _get(story, "dayMaster")
    stem_ko = _as_str(_get(day, "stemKo"))
    if stem_ko is None:
        return None
    character = CHARACTERS.get(stem_ko)                                       # L246
    me = _element_named(_get(day, "element"))                                 # L247
    if character is None or me is None:
        return None
    mother = next(e for e in range(5) if _generates(e) == me)                # L248
    ruler = next(e for e in range(5) if _controls(e) == me)                  # L249
    agree = _get(_get(story, "crossing"), "agree")
    agreed = agree[0] if isinstance(agree, list) and agree else None         # L250
    meeting = _element_named(agreed) if agreed is not None else None         # L251-252
    if meeting is None:
        meeting = _element_named(_get(_get(_get(story, "force"), "useful"), "element"))  # L253
    if meeting is None:
        return None
    season = _get(story, "season")
    season_name = _as_str(_get(season, "season"))                             # L255
    if not season_name:
        return None

    decades = _get(story, "decades")
    decades = decades if isinstance(decades, list) else []                    # L257

    def is_(decade: Any, key: str, wanted: tuple[str, ...]) -> bool:         # L258
        value = _get(decade, key)
        return isinstance(value, str) and value in wanted

    def first(tones: tuple[str, ...], when: tuple[str, ...]) -> dict[str, Any] | None:  # L259-265
        found = next((d for d in decades if is_(d, "toneKey", tones) and is_(d, "when", when)), None)
        if found is None:
            found = next((d for d in decades if is_(d, "toneKey", tones)), None)
        return decade_from_story(found) if found is not None else None

    hardship = first(BURDEN_TONES, ("past", "now"))                           # L266
    peace = first(SUPPORT_TONES, ("now", "later"))                            # L267
    now_row = next((d for d in decades if is_(d, "when", ("now",))), None)    # L268-271
    now = decade_from_story(now_row) if now_row is not None else None
    birth_year = None                                                         # L274-276
    if decades:
        start_year, start_age = _as_i64(_get(decades[0], "startYear")), _as_i64(_get(decades[0], "startAge"))
        if start_year is not None and start_age is not None:
            birth_year = start_year - start_age + 1
    helper_value = helper(ELEMENTS[meeting], birth_year) if birth_year is not None else None  # L277
    stem = _as_str(_get(day, "stem"))
    return {                                                                  # to_value L205-211
        "stem": stem if stem is not None else "",
        "stemKo": stem_ko,
        "character": character,
        "element": ELEMENTS[me],
        "season": season_name,
        "seasonLabel": _as_str(_get(season, "label")) or "",
        "companions": [ELEMENTS[me], ELEMENTS[mother]],
        "burden": ELEMENTS[ruler],
        "meeting": ELEMENTS[meeting],
        "hardship": hardship,
        "peace": peace,
        "now": now,
        "helper": helper_value,
    }


def with_windows(cast_value: dict[str, Any], windows: list[str]) -> dict[str, Any]:
    """Cast::to_value L212-214: `windows` is appended last, and only when not empty."""
    return {**cast_value, "windows": list(windows)} if windows else dict(cast_value)


_YMD = re.compile(r"[0-9]{4}-[0-9]{2}-[0-9]{2}")


def _ymd(value: Any) -> date | None:
    """`NaiveDate::parse_from_str(str_of(b, "date"), "%Y-%m-%d").ok()` (report.rs L268).

    A non-string is "" in Rust (str_of) and fails. Only the hyphenated form parses: "20261107" is refused, which
    `date.fromisoformat` (Python 3.11) would accept. chrono may also take unpadded fields ("2026-1-5"); that was
    not run (no cargo) and the engine never writes it, so this port keeps to the padded ASCII form.
    """
    if not isinstance(value, str) or not _YMD.fullmatch(value):
        return None
    try:
        return date(int(value[:4]), int(value[5:7]), int(value[8:10]))
    except ValueError:
        return None


def _window_name(item: Any) -> str | None:
    """Window::from_item L264-290, reduced to the start term name. None where the Rust returns None."""
    start, end = _get(item, "boundary_start"), _get(item, "boundary_end")
    if _ymd(_get(start, "date")) is None or _ymd(_get(end, "date")) is None:
        return None
    if not isinstance(_get(item, "lens"), dict):
        return None
    return _as_str(_get(start, "name")) or ""  # str_of: a missing or non-string name is ""


def windows(profile: Any, recompute: Any = None) -> list[str]:
    """report.rs L292-319: the start term names of the first three stored monthly-flow items that have
    `%Y-%m-%d` boundary dates and a lens object.

    With fewer than three, the Rust computes three items from the profile's reference date and decorates them
    with the lens (L306-318); it returns [] when `reference_date` is not `%Y-%m-%d` or `classics` / `pillars`
    are missing, and may then return fewer than three. `recompute(profile)` must give those decorated items
    (scripts/golden/gen_story.py passes the engine's); without it this port returns [].
    """
    flow = _get(_get(profile, "luck"), "monthly_flow")
    stored = [name for name in map(_window_name, flow if isinstance(flow, list) else []) if name is not None][:WINDOWS]
    if len(stored) == WINDOWS:
        return stored
    if (recompute is None or _ymd(_get(profile, "reference_date")) is None
            or not isinstance(_get(profile, "classics"), dict) or not isinstance(_get(profile, "pillars"), list)):
        return []
    return [name for name in map(_window_name, recompute(profile)) if name is not None]


_DIGITS = re.compile(r"\d+")  # Rust `\d+` and Python `\d+` on str are both Unicode Nd


def reference_year(story: Any) -> int | None:
    """fable.rs L343-345: `story["referenceDate"].as_str()?.get(..4)?.parse::<i64>().ok()`.

    `get(..4)` is the first four UTF-8 *bytes* and is None when the text is shorter or byte 4 is not a character
    boundary; `parse::<i64>` takes ASCII digits with an optional sign. So "202" and "２０２６-11-28" give no year
    (Python's `[:4].isdigit()` would give 202 and 2026), while "+2026-11-28" gives 202.
    """
    text = _as_str(_get(story, "referenceDate"))
    if text is None:
        return None
    raw = text.encode("utf-8")[:4]
    if len(raw) < 4:
        return None
    try:
        head = raw.decode("utf-8")
    except UnicodeDecodeError:
        return None
    return int(head) if re.fullmatch(r"[+-]?[0-9]+", head) else None


def allowed_years(story: Any, cast_value: dict[str, Any], excerpts: list[Any]) -> list[int]:
    """fable.rs L347-365: the cast's three decades' start/end years, the reference year, and every run of
    exactly four ASCII digits 1900..=2199 in the excerpts' JSON text. Sorted (BTreeSet)."""
    years: set[int] = set()
    for key in ("hardship", "peace", "now"):
        decade = cast_value.get(key)
        if decade:
            years.update((decade["startYear"], decade["endYear"]))
    year = reference_year(story)
    if year is not None:
        years.add(year)
    text = json.dumps(excerpts, ensure_ascii=False, separators=(",", ":"))
    for run in _DIGITS.findall(text):
        # L356-361: `run.len() == 4` counts bytes and `parse::<i64>` takes ASCII only, so a full-width run
        # ("２０２５", 12 bytes) is never a year. Python's len() and int() would accept it.
        if run.isascii() and len(run) == 4 and 1900 <= int(run) <= 2199:
            years.add(int(run))
    return sorted(years)


def kind_scene(kind: str) -> str:  # report_fable.rs L22-30
    return KIND_SCENES[kind]


def scene_ids(kind: str) -> list[str]:  # report_fable.rs L33-43
    return ["birth", "nature", "letter", "doors", "crossroads", kind_scene(kind), "ritual"]
