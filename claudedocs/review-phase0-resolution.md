# Phase 0 리뷰(Gemini) 대조 결과와 조치

작성: 2026-11-28 · 대상: `claudedocs/review-phase0-gemini.md`(H1~H6, M1~M6, L1~L5, 17건)

방법: 발견마다 인용된 원본(A `book_saju_project 2`, B `saju-animation`)을 직접 열어 확인하고, 정규식·공백 주장은 Node v22와 Python 3.11로 다시 돌렸다. Rust는 cargo가 없어 소스 읽기로만 확인했다(실행 안 함). 원본 두 프로젝트에는 아무것도 쓰지 않았다(`__pycache__` 없음 확인).

## 판정 요약

| 판정 | 건수 | 항목 |
|---|---:|---|
| 확인 | 11 | H1, H2, H3, M1, M2, M3, M4, M5, M6, L2, L3 |
| 부분 | 5 | H4, H6, L1, L4, L5 |
| 기각(발견 전체) | 0 | — (세부 주장·제안 6개는 기각, 아래 "기각 목록") |
| 범위 밖(미처리) | 1 | H5 — `docs/content/quality-guide.md` 담당자가 따로 처리. L5의 quality-guide 부분도 같음 |

## 발견별 결과

| # | 판정 | 근거 | 조치 (파일 · 위치) |
|---|---|---|---|
| H1 | 확인 | B `report.rs:1417-1436`: `numbers.contains(&n)`가 `joined`·`share`보다 먼저, 하한 없이 `n <= 99`. 수정 전 lexicon에는 `units/notEveryday/max`만 있어 그것만으로 `b-report-080`이 통과했다(Node 재현) | `writing-lexicon.json`: `lists.everydayUnits`에 `min`·`unitGap`·`share`·`joined`(패턴 포함), 새 `algorithms.digitsAllowedReport`·`digitsAllowedCaption`(절차·순서 버릇·결정 사항). `03-writing.md` W07 표와 설명, C13. 사례 `add-h1-01~14` |
| H2 | 확인 | Node: `금(\uF90A)`을 `glossReport`가 못 벗겨 `hanStrict`에 걸리고 `hanjaRun`은 null. 수정 전 문서가 `hanStrict`만 권했다 | lexicon: `glossReportRecommended`·`glossedTermRecommended`·`hanjaRunRecommended`, `usage.hanModes`(원본 벌/권장 벌, NFC 주의). `03` W02, C15. 사례 `add-h2-01~11` |
| H3 | 확인 | Node: `unsafe`가 `암에\r걸립니다`·`\u2028`에서 false(Python·Rust는 true). U+0085는 Python·Rust만, U+FEFF는 JS만 공백. 추가 확인: U+001C~1F는 Python만 공백(Rust 아님) | lexicon: `usage.trim`·`rustVsJs` 정정, `usage.whitespace`(세 집합, `trimRust` 패턴, 권장 전처리), 원본의 `.`을 `[^\n]`으로 옮김(`unsafe`, `unsafeRecommended`, `aBranchTenGod`, `aSoloOverreach`). `03` 공통 원칙, C15. 사례 `add-h3-01~04` |
| H4 | 부분 | 구분자 소비·오탐·형해 미포함은 모두 재현됨. 다만 ① 소비는 **위반 판정을 바꾸지 않고** 이름 목록·인용만 줄인다(매치가 하나라도 있으면 위반) ② 이것은 원본 Rust도 같은 동작이라 추출 오류가 아님 ③ 리뷰 제안 패턴은 `자오충이에요`를 놓침(기각 2) | lexicon: `pairNames`에 knownFalsePositives·knownMisses, 새 `pairNamesRecommended`(lookaround + 일상어 제외), `lists.pairNameEveryday`, `offLimits.quoteQuirk`, 새 `offLimitsRecommended`. `03` W06·W09, C12. 사례 `add-h4-01~19` |
| H5 | 범위 밖 | 확인하지 않음 | 없음(quality-guide 담당). 참고로 02 문서 10.5절(`plain_tie`)과 03 W09가 "근거 칸은 쉬운 말로"의 규칙 쪽 근거가 된다 |
| H6 | 부분 | `unsafeRecommended`의 미탐 6개와 `climateSaidRecommended`의 `로` 미탐은 재현됨(둘 다 원본이 아니라 우리가 더한 제안 패턴). `화병에 걸려요` 오탐 주장은 기각(기각 1) | lexicon: `unsafeRecommended` 보강(사고가 나요/날 거예요, 이혼·임신·파산·사망 + 해요/할 거예요, 암·질병 + 진단/생겨요, designNotes·knownMisses), `climateSaidRecommended`에 `으로/로/에요/랍니다`. `03` W05·W08. 사례 `add-h6-01~16` |
| M1 | 확인 | `calendar-diff.json`(inputs 2350, D2 73, D3 121, D5 1103, D7 2348), `story.jsonl`(now 없음 660, conflict 1466·agree 544·partial 339). k 사례 60쌍 모두 B 월주가 바뀜을 재계산으로 확인 | `01-calendar.md`: 엔진 차이 표, 18절 표, "정답 데이터 사례 주의"(KST 경계 60쌍 설명으로 교체). `02-interpretation.md`: 10.1·11·12.1·b3·정답 데이터 형식의 수치 |
| M2 | 확인 | B `saju.py:640-675, 772`, `profile.rs:41-42, 114, 210-255`, `summary.rs:87-112, 182-268`, `classics.py:143-154, 700-784`, `writer.rs:222-237, 359-372`, `story.py:55-66`, `report.rs:549-605` 모두 문서에 없었음 | `01` 8장(오행 추정 표시)·13.4절(지금/다음/새 대운, 연간 전망). `02` 10.2~10.5절(운 항목 전체, TONES·TONE_STEMS, 대조표, `plain_tie`), 11b절(무료 요약 선택), b5(ㄹ받침 `으로/로`). `03` W08(TONE_STEMS), W09(자료의 쉬운 말), W12(highlight hard), 3장(무료 요약을 S-B-REPORT로 옮김). **골든 추가**: `fixtures/golden/luck.jsonl`(아래) |
| M3 | 확인 | Python 재현: `allowed_years("202")`에 202, 전각 연도 포함, `windows`가 `20261107`·`name: None`→`"None"` 통과. Rust는 `get(..4)` 바이트 슬라이스 + ASCII parse, `%Y-%m-%d`, `str_of` | `scripts/golden/cast_reference.py`: `reference_year`, `_ymd`, `_window_name`, `windows(profile, recompute)`, ASCII 4글자 필터. `cast-rust-cases.json`: `portEdges` 5건(added). `gen_story.py`: portEdges 검사, 3개 미만일 때 재계산 콜백. `02` b4·b5 |
| M4 | 확인 | B `writer.rs:511`(`soft.is_empty() || attempt == 1`), `store.rs:380`·`report.rs:1999`·`api.rs:461-472`(카운터 공유), `provider.rs:133-141`(전송 오류 5초), `openai.rs:16-23, 60-99`, `gemini.rs:33-45, 107-117`, `writer.rs:160-179`, A `gemini.py:226-234, 1132-1202`. 세부 정정 1건(기각 5) | `03` P05·P06·P07(+ "P07 세부"), W11, 3장 15문항, C14. lexicon `aActionLine.use` |
| M5 | 확인 | B `input.rs:110-189`(시간 형식이 모름보다 먼저, 초 버림, `chars().count()`, KIND·CONSENT·ADULT 전용 문구, ADULT가 RANGE보다 먼저), `api.rs:372-382, 443, 460, 512` | `04` 1.1(글자 수), 1.2(시간·시간 모름·날짜 범위), 새 1.2b(검사 순서 19단계), 3장 키 없음, C13·C14 |
| M6 | 확인 | B `api.rs:43-45, 86-112, 240-247, 632-643`, `store.rs:150-157, 184`, `render.rs:143-176, 287-290, 335, 360-408, 455-466`, `provider.rs:124-131`, `README.md:143`, A `main.py:163-177`, `input.js:380-402`, `storage.js:157-168` | `04` 2.1(연결 15초), 2.3(백업·렌더 재료 파일·권한·폴더 삭제 안전장치·프로세스), 2.5(보안 헤더 4종, CORS), 3장(XFF 파싱, 메모리 카운터), C12 |
| L1 | 부분 | `resolve_birth_date(1899-12-01, lunar)` → 1900-01-01 확인, 입력 연도 선차단 확인. 단 "연도도 1900~올해"는 01·04에 이미 있었음. 빠진 것은 1899 사례 명시와 양력 하한 1000-02-13 | `01` 1장·2장, `04` 1.2 날짜 범위 |
| L2 | 확인 | `make_inputs.py:44, 137`. 두 라이브러리로 1900~2050 전수 비교: 윤달이 다른 해는 2012(한 윤3·중 윤4), 2017(한 윤5·중 윤6) | 생성기는 바꾸지 않음(앞 2,350건 유지). `01` "정답 데이터 사례 주의"에 단위 테스트 4건을 명시 |
| L3 | 확인 | 13.3절은 1부터, D6은 0부터 셈. `story.jsonl`에 세운·월운 렌즈 없음 | `01` D6을 1부터로 통일. `luck.jsonl`에 `annualOutlook`·`monthly`의 렌즈 판정 수록 |
| L4 | 부분 | `일간`을 센다는 것은 02에 이미 있었음. 두 함수의 집계 차이와 `confidence` 버그는 없었음(A `analysis.py:386-389, 523, 687-704`, `input.js:20, 35`) | `02` 12절 A 메모 두 줄 |
| L5 | 부분 | (1) A `gemini.py:854-879` 확인: direct 위반은 continue, explicit 위반은 전체 break. 추가로 `verifiedMain`·'지장간' 확인이 **매치 글 안에서만**임을 찾음. (2)(3)은 quality-guide라 범위 밖 | lexicon `aBranchTenGod.algorithm`·`algorithmNote`. `03` W08. 사례 `add-l5-01` |

## 재생성한 정답 데이터

| 파일 | 변화 |
|---|---|
| `calendar.jsonl`, `calendar-diff.json` | 다시 돌려 **바이트 동일**(md5 8fdbedb4…, d992ddd4…) |
| `story.jsonl`, `cast.jsonl` | 참조 구현·생성기 수정 뒤 다시 돌려 **바이트 동일**(md5 cac6814b…, fe1dd5d4…). 바뀐 줄 0 |
| `luck.jsonl` | **새 파일**, 2,350줄(성공 2,349, 오류 1). 두 번 돌려 바이트 동일(md5 a6e9f902…). 약 18MB |
| `cast-rust-cases.json` | `portEdges` 추가. 생성기 사전 검사 83 → 88개 통과 |
| `writing-lexicon.json` | version 2. 정규식 54개 Node 컴파일 통과 |
| `writing-cases.jsonl` | 287 → 352건(added 65). `_schema` 줄에 `what`·`fn`·`escapes` 설명 추가 |
| `inputs.jsonl`, `make_inputs.py` | 변경 없음 |

`luck.jsonl` 자체 대조(엔진 출력과 별도로 문서 규칙을 다시 계산해 비교, 2,349건 불일치 0): 새 대운 730일 규칙, `newDecadeYears`, 연간 전망 연도 집합, `monthly` 앞 3개 = `cast.jsonl`의 `windows`, `toneGroup`, `strong`.

## 확인 결과

- `PYTHONDONTWRITEBYTECODE=1 python3 scripts/golden/check_writing_fixtures.py` → 사례 352개, 오류 0개.
- Node 임시 검사기(lexicon의 패턴·목록·절차만으로 구현, 저장소에 남기지 않음): 실행 가능한 275건 **통과 275 / 실패 0**(text 194, texts 4, regex 55, transform 12, derive 10). 실행 대상이 아닌 77건: structure 45, process 27, fixture 3, A 전용 변환 `aNormalize` 2. 새 사례 65건은 기대값을 뒤집으면 65건 모두 실패하는 것으로 실제 실행됨을 확인했다.
- 수정 전 기준선도 같은 검사기로 210/210 통과였다(기존 사례의 판정은 바뀌지 않음).

## 기각 목록 (다시 꺼내지 않기)

1. **H6 "`화병에 걸려요`는 오탐"** — 화병(火病)은 병명이고 문장은 건강을 확정한다. 잡는 것이 규칙의 뜻이다. `병` 앞에 낱말 경계를 두면 위장병·눈병·화병이 모두 빠진다(`add-h6-08`).
2. **H4 제안 패턴(뒤 조건을 "조사 + 비한글"로)** — Node로 돌리면 `자오충이에요`, `자오충이라는`, `자오충에서`를 놓치고 `사기충만.`은 여전히 잡는다. 대신 원본의 뒤 조건을 그대로 두고 lookaround + 일상어 제외 목록으로 옮겼다.
3. **H3 제안 "`\r\n`·`\r`·U+2028·U+2029를 `\n`으로 바꾸는 공통 전처리"** — 원본의 `.`은 그 글자들을 넘어 매치하므로 이 전처리는 원본과 다른 판정을 만든다. 패턴을 `[^\n]`으로 옮겨 원본과 맞췄고, 전처리는 U+FEFF·U+0085만 권장(added, 결정 필요)으로 남겼다.
4. **H1 제안 "`joined` 검사를 허용 집합보다 먼저"** — 그러면 점으로 쓴 주어진 날짜 `2026.11.07`이 불허가 된다(`add-h1-04`). 원본 순서를 정답으로 두고 결정 사항(C13)으로 남겼다.
5. **M4 "Gemini는 `status == "completed"`"** — 정확히는 `status`가 없거나 null이면 통과, 있는데 completed가 아니면 실패다(`gemini.rs:33-45`). 문서에는 이쪽으로 적었다.
6. **H2 제안 "NFKC 정규화로 해결"** — NFC·NFKC는 호환 한자만 통합 한자로 바꾸고 확장 A는 그대로다. 정규화가 아니라 한자 범위를 한 벌로 맞추는 쪽을 택했다(정규화 여부는 C15).

## 사람이 정할 것 (남은 것)

| 항목 | 위치 | 내용 |
|---|---|---|
| 권장 패턴 채택 | 03 C11·C12 | `unsafeRecommended`, `structureSaidRecommended`, `climateSaidRecommended`, `pairNamesRecommended`, `offLimitsRecommended`를 쓸지. 모두 원본에 없는 added |
| 형·해 이름 금지 | 03 C12 | `인사형`·`자미해`를 W09에 넣을지. 넣으면 `인사해도`·`유사해도`·`기사형` 예외 목록이 필요 |
| 본문 숫자 | 03 C13 | 원본 순서 유지(권장) / 소수·`0번` 금지. 바꾸면 `add-h1-*` 기대값도 바꿈 |
| 한자 범위·전처리 | 03 C15 | 권장 벌(`\p{Script=Han}`)로 통일할지, 입력을 NFC로 정규화할지, U+FEFF·U+0085 전처리를 넣을지 |
| 재시도·예산 | 03 C8·C14 | soft만 있어도 다시 쓸지(15문항 방식), 카드·숏폼·책의 호출 예산을 합칠지 나눌지 |
| 백업 | 04 C12 | Postgres 자동 백업·PITR와 "24시간 뒤 삭제" 약속을 어떻게 맞출지(처리방침 문구 포함) |
| 입력 문구·순서 | 04 C13·C14 | 시간 모름 + 빈 문자열 시간을 받아 줄지, 미래 날짜에 범위 문구가 먼저 나오게 할지 |
| claims 대조표 | 02 10.4절 | 15문항 전용 방식. 새 제품이 "본문에 적은 계산값 목록"을 받을지에 따라 이식 여부 결정 |
| H5 | quality-guide | 가이드와 03 hard 규칙(W07·W09·W10)의 충돌, `apart` 말투 — 담당자 처리 뒤 03·02와 다시 맞춰 볼 것 |

## 한계

- Rust 쪽 주장은 모두 소스 읽기다. 특히 chrono `%Y-%m-%d`가 자리수를 채우지 않은 날짜(`2026-1-5`)를 받는지는 실행하지 못했다 — 참조 구현은 채운 형식만 받는다(엔진 출력에는 그런 날짜가 없다).
- `portEdges` 5건은 Rust 테스트가 아니라 소스에서 읽어 낸 기대값이다(파일에 added로 표시).
- `plain_tie`의 출력 문장, `story.py` `particle`의 ㄹ받침, `lens_values` 대조표는 골든이 없다 — 02 문서에 "단위 테스트로 확인"으로 적었다.
- 새 사례의 호환 한자·U+0085·U+FEFF·U+2028은 파일에 `\uXXXX`로 적었다(편집기의 NFC 정규화·BOM 처리로 깨지지 않게).
