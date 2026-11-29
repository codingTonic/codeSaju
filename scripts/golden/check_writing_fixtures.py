"""글쓰기 검사 정답 파일(fixtures/golden/writing-*.json*)의 형식을 확인한다.

정규식은 JS 문법(\\p{Script=Han} 등)이라 여기서는 컴파일하지 않는다. 판정 자체는 4단계 Vitest가 맡는다.
실행: python3 scripts/golden/check_writing_fixtures.py
"""

from __future__ import annotations

import json
import sys
from collections import Counter
from pathlib import Path

GOLDEN = Path(__file__).resolve().parents[2] / "fixtures" / "golden"
REQUIRED = ("id", "origin", "source", "scope", "rule", "type")
ORIGINS = {"A", "B", "added"}
SCOPES = {"generic", "specific"}
TYPES = {"text", "texts", "regex", "transform", "derive", "structure", "process", "fixture"}


def main() -> int:
    errors: list[str] = []
    lexicon = json.loads((GOLDEN / "writing-lexicon.json").read_text(encoding="utf-8"))
    regex_ids = set(lexicon["regex"])

    lines = (GOLDEN / "writing-cases.jsonl").read_text(encoding="utf-8").splitlines()
    rows = [json.loads(line) for line in lines if line.strip()]
    schema, cases = rows[0], rows[1:]
    if schema.get("id") != "_schema":
        errors.append("첫 줄은 _schema 여야 합니다.")
    common = schema.get("commonContext", {})
    checks = set(schema["defaultChecks"]["caption"]) | set(schema["defaultChecks"]["report"])

    ids = Counter(case.get("id") for case in cases)
    errors += [f"id 중복: {case_id}" for case_id, n in ids.items() if n > 1]
    fixtures = {case["id"] for case in cases if case.get("type") == "fixture"}
    for case in cases:
        cid = case.get("id", "?")
        errors += [f"{cid}: {key} 없음" for key in REQUIRED if key not in case]
        if case.get("origin") not in ORIGINS:
            errors.append(f"{cid}: origin 값")
        if case.get("scope") not in SCOPES:
            errors.append(f"{cid}: scope 값")
        kind = case.get("type")
        if kind not in TYPES:
            errors.append(f"{cid}: type 값")
        if kind in {"text", "texts"}:
            context = case.get("context", {})
            if context.get("mode") not in {"caption", "report"}:
                errors.append(f"{cid}: context.mode")
            for key in ("allowedNumbers", "allowedYears", "branchMainTenGod"):
                value = context.get(key)
                if isinstance(value, str) and value not in common:
                    errors.append(f"{cid}: {key} 참조 {value} 없음")
            for check in case.get("checks", []):
                name = check.split("@")[0]
                if name not in checks | {"structure_mismatch", "climate_mismatch", "empty_field", "solo_overreach",
                                         "health_symptom", "finance_number", "relation_claim", "branch_ten_god",
                                         # 4단계 실측 뒤 추가(03 W18~W20, 2026-11-28)
                                         "general_law", "abstract_word", "repeated_phrase", "double_space",
                                         # 5단계 독자 피드백 뒤 추가(03 W21, 2026-11-29)
                                         "decade_word", "solar_term"}:
                    errors.append(f"{cid}: 모르는 검사 {check}")
        if kind == "regex" and case.get("regex") not in regex_ids:
            errors.append(f"{cid}: lexicon에 없는 정규식 {case.get('regex')}")
        if kind == "structure" and "fixture" in case and case["fixture"] not in fixtures:
            errors.append(f"{cid}: 없는 fixture {case['fixture']}")
        if kind not in {"fixture", "process"} and "expect" not in case and "match" not in case:
            errors.append(f"{cid}: expect 없음")

    for message in errors:
        print(message)
    counts = Counter((case["origin"], case["scope"]) for case in cases)
    print(f"사례 {len(cases)}개, 오류 {len(errors)}개: " + ", ".join(f"{o}/{s} {n}" for (o, s), n in sorted(counts.items())))
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
