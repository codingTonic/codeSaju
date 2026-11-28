# Phase 0 규칙 추출 독립 리뷰 (Gemini)

- 리뷰 대상: `/Users/codetonic/Documents/paseo/paseoSaju` (`docs/rules/01~04`, `docs/content/quality-guide.md`, `scripts/golden/*`, `fixtures/golden/*`)
- 대조 원본(읽기 전용):
  - 프로젝트 A: `/Users/codetonic/Documents/cusor/book_saju_project 2/`
  - 프로젝트 B: `/Users/codetonic/Documents/cusor/saju-animation/`
- 검증 방식: 원본 소스(Python/Rust/JS) 직접 대조, `PYTHONDONTWRITEBYTECODE=1 python3` 및 Node.js v22.19.0 읽기 전용 검증 스크립트 실행(cargo 미설치로 Rust는 소스 대조로 검증).

---

## 발견 사항 (심각도순)

### 높음

#### [H1] `writing-lexicon.json`에 `digits_allowed`의 분수(`N분의 M`)·연결숫자(`1,200`/`2.5`) 규칙 누락 및 소수/0 경계 불일치
- **위치**: `fixtures/golden/writing-lexicon.json:75-81, 343`, `docs/rules/03-writing.md:90`
- **문제**:
  1. `writing-lexicon.json`의 `lists.everydayUnits`는 `units`, `notEveryday`, `max: 99`만 담고 있으며, 원본의 **분수 제외 규칙(`분의` + 공백 무시 + ASCII 숫자, 예: `3분의 1`)**과 **앞 숫자 연결 제외 규칙(`,`, `.` 앞 숫자, 예: `1,200`, `2.5`)**을 구조화해 두지 않았다. `writing-lexicon.json`만 보고 구현하면 `writing-cases.jsonl`의 `b-report-080`("수입의 3분의 1을 모아 보세요.")이 오통과한다.
  2. 원본 `report.rs:1421-1426`은 `numbers.contains(&n)` 검사를 `joined` 검사보다 먼저 실행한다. 이 때문에 허용 숫자 집합(`B_REPORT_NUMBERS`에 `1, 2, 5` 포함) 안의 숫자로만 이루어진 `"1.5"`, `"2.5분"` 같은 소수는 `joined`로 걸러지지 않고 통과한다(반면 `"2.3분"`은 `3`이 집합에 없어 거절). `03-writing.md:90`은 "`1,200`·`2.5`처럼 앞 숫자에 이어진 수 제외"라고 적어 원본의 우선순위 함정을 드러내지 않는다.
  3. 원본 `report.rs:1433`은 `u32`에 대해 `n <= 99`만 확인해 `0분`/`0번`도 허용하지만, `03-writing.md:90`과 `writing-lexicon.json:343`에는 `0` 허용 여부(`0..=99` vs `1..=99`)가 명시되지 않았다.
- **근거**:
  - `B server/service/src/report.rs:1417-1436` (`if numbers.contains(&n) { return true; }`가 `let joined = ...` 및 `let share = rest.strip_prefix("분의")...`보다 선행).
  - Node.js 검증 결과:
    - `writing-lexicon.json`의 `units`/`notEveryday`/`max`만으로 검증 시 `b-report-080`("수입의 3분의 1을 모아 보세요.") → `ok=true` (기대값 `["digits"]`와 불일치).
    - `report.rs` 순서 그대로 포팅 시 `digitsAllowed('1.5', B_REPORT_NUMBERS, true) => true`, `digitsAllowed('2.5분', B_REPORT_NUMBERS, true) => true`, `digitsAllowed('2.3분', B_REPORT_NUMBERS, true) => false`.
- **제안**: `writing-lexicon.json`에 `everydayUnits.shareSuffix: "분의"`(뒤 숫자 조건)와 `joinedPrevChars: [",", "."]` 규칙을 명시적으로 추가하고, TS 재구축에서 `joined` 검사를 `allowedNumbers`보다 먼저 수행할지(소수/천단위 일관 차단) 원본과 동일하게 둘지, `0`을 허용할지(`>= 1` 추가 여부) 정책을 확정할 것.

#### [H2] `glossReport`/`glossedTerm`/`hanjaRun`의 BMP 한정(`[\u4E00-\u9FFF]`)과 `hanStrict`(`\p{Script=Han}`) 권고의 충돌
- **위치**: `fixtures/golden/writing-lexicon.json:27-74`, `docs/rules/03-writing.md:49`
- **문제**: `03-writing.md:49`와 `writing-lexicon.json:41`은 괄호 풀이를 벗긴(`bare()`) 뒤 한자 검사에 `hanStrict`(`\p{Script=Han}`) 사용을 권장한다. 그러나 `bare()`에 쓰이는 `glossReport`, 중복 괄호를 잡는 `glossedTerm`, 고칠 곳을 인용하는 `hanjaRun`은 여전히 BMP 기본 블록(`[\u4E00-\u9FFF]`)만 인식한다. 한국어 입력/LLM 출력에서 실제로 자주 등장하는 CJK 호환 한자(`金` U+F90A, `祿` U+F93C, `年` U+F98E 등)나 확장 A 한자(`㐀` U+3400)가 정당한 괄호 풀이 안에 들어가면 `glossReport`가 괄호를 벗기지 못해 `hanStrict`가 **정당한 괄호 풀이를 위반으로 오탐**하고, `hanjaRun`은 인용을 찾지 못해 빈 인용 목록을 반환한다.
- **근거**:
  - `fixtures/golden/writing-lexicon.json:28, 44, 60, 68`.
  - Node.js v22.19.0 검증 결과:
    - `"금(\uF90A) 기운"` → `bare()` 결과 `"금(金) 기운"`, `hanStrict.test => true`, `hanjaRun match => null`
    - `"건록(\uF93C) 자리"` → `bare()` 결과 `"건록(祿) 자리"`, `hanStrict.test => true`, `hanjaRun match => null`
    - `"한자(\u3400) 표시"` → `bare()` 결과 `"한자(㐀) 표시"`, `hanStrict.test => true`, `hanjaRun match => null`
- **제안**: `hanStrict`(`\p{Script=Han}`)를 채택할 경우 `glossReport`, `glossedTerm`, `hanjaRun` 역시 `\p{Script=Han}` 기준으로 맞춘 권장 패턴을 제공하거나, 검사 전 호환 한자(U+F900~U+FAFF) 정규화(NFKC 또는 호환 한자 매핑) 단계를 명시할 것.

#### [H3] `writing-lexicon.json`의 JS ↔ Rust/Python 정규식 `.` 및 공백(`trim`/`\s`) 동등성 설명 오류
- **위치**: `fixtures/golden/writing-lexicon.json:14, 20, 23`
- **문제**:
  1. `writing-lexicon.json:20`은 *"Rust 정규식의 `.`은 `\n`을 빼고 모든 문자, JS도 `s` 플래그가 없으면 같다"*고 적었으나 **사실과 다르다**. ECMA-262에서 `s` 플래그가 없는 JS `.`은 `\n`(U+000A)뿐 아니라 `\r`(U+000D), `\u2028`, `\u2029`도 매치하지 않는다. CRLF(`\r\n`)나 `\r`/`\u2028`이 포함된 텍스트에서 `unsafe`, `unsafeRecommended`, `structureSaid`, `climateSaid`, `aBranchTenGod`, `aSoloOverreach`의 동작이 Rust/Python과 달라진다.
  2. `writing-lexicon.json:14`는 *"Rust `str::trim` / Python `strip`은 유니코드 공백을 자른다. JS `String.prototype.trim`도 유니코드 공백을 자르므로 같다"*고 적었으나 **경계 문자가 서로 다르다**. `U+0085`(NEL)와 `U+001F`(US)는 Python `strip()`/`re \s`에서 공백이지만 JS `trim()`/`/\s/`에서는 공백이 아니고, 반대로 `U+FEFF`(BOM)는 JS `trim()`/`/\s/`에서 공백이지만 Python에서는 공백이 아니다(Rust `char::is_whitespace` 역시 Unicode `White_Space` 기준으로 `U+0085` 포함·`U+FEFF` 미포함, cargo 미설치로 직접 실행은 생략).
- **근거**:
  - Node.js v22.19.0 실행:
    - `new RegExp(lex.regex.unsafe.pattern, 'u').test("암에\r걸립니다") => false`, `"암에\u2028걸립니다" => false` (Rust/Python은 `true`).
    - `U+0085`: JS `trim=false, /\s/=false` / `U+001F`: JS `trim=false, /\s/=false` / `U+FEFF`: JS `trim=true, /\s/=true`.
  - Python 3.11 실행:
    - `U+0085`: `strip=True, re.\s=True` / `U+001F`: `strip=True, re.\s=True` / `U+FEFF`: `strip=False, re.\s=False`.
- **제안**: `writing-lexicon.json`의 `usage.trim`, `usage.rustVsJs` 서술을 정정하고, TS 검사기 진입부에서 `\r\n`/`\r`/`\u2028`/`\u2029` → `\n` 치환 및 `U+FEFF`/제어문자 정규화를 공통 전처리로 규정할 것.

#### [H4] `pairNames`·`offLimits` 정규식의 구분자 소비 누락(overlap) 및 `pairNames` 일상어 오탐·형/해 미검출
- **위치**: `fixtures/golden/writing-lexicon.json:92, 152-159`, `docs/rules/03-writing.md:122`
- **문제**:
  1. `pairNames` 패턴 `(?:^|[^가-힣])([갑..해]{2}(?:합|충|파))(?:[^가-힣]|[을..만]|처럼|인\s|일\s|$)`는 앞뒤의 비한글 구분자 1글자를 소비한다. 그 결과 `"묘오파,자오충"`, `"병신합(자오충)"`, `"자오충/묘오파"`처럼 비한글 1글자로 바로 이어진 두 번째 쌍 이름은 앞 구분자가 이미 소비되어 **완전히 누락**된다(`offLimits`의 `부적` 분기도 뒤 1글자를 소비해 `"부적점수"`에서 `점수` 매칭을 가로막는다).
  2. `pairNames`의 뒤 조사 문자 집합 `[을를이가은는과와의도로으에만]`은 뒤에 한글이 더 붙어도 통과하므로 `"사기충만"`(`사기충`+`만`), `"임신합의"`(`임신합`+`의`) 같은 일상 한국어에서 오탐이 발생한다.
  3. `pairNames`는 `합|충|파`만 다뤄 `인사형`, `자묘형`, `자미해` 등 형·해 쌍 이름을 전혀 잡지 못한다(`03-writing.md:122`에 누락 사실만 언급되어 있고 보완 패턴이 없다).
- **근거**:
  - `B server/service/src/report.rs:1554`, `B server/service/src/fable.rs:62`.
  - Node.js v22.19.0 실행:
    - `pairNames("묘오파,자오충") => ['묘오파']` (`자오충` 누락)
    - `pairNames("병신합(자오충)") => ['병신합']` (`자오충` 누락)
    - `pairNames("사기충만") => ['사기충']`, `pairNames("임신합의") => ['임신합']` (오탐)
    - `pairNames("인사형과 자묘형") => []` (미탐)
    - `offLimits("부적점수") => ['부적점']` (`점수` 미분리)
- **제안**: JS에서는 lookbehind/lookahead가 가능하므로 구분자를 소비하지 않는 `(?<![가-힣])` / `(?=(?:[^가-힣]|(?:[을를이가은는과와의도로에]|으로|만|처럼|인\s|일\s)(?=[^가-힣]|$)|$))` 형태의 권장 패턴을 추가하고, 형·해 포함 여부 및 오탐/연접 사례를 `writing-cases.jsonl`에 반영할 것.

#### [H5] `docs/content/quality-guide.md`와 `docs/rules/03-writing.md`·`02-interpretation.md` 사이의 직접적 충돌 및 누락
- **위치**: `docs/content/quality-guide.md:19, 21-22, 35-39, 52, 60, 79` vs `docs/rules/03-writing.md:83-96, 118-131`, `docs/rules/02-interpretation.md:299`
- **문제**: `quality-guide.md:10`은 "규칙 > 이 가이드"를 명시했으나, 본문 원칙이 `03-writing.md` hard 규칙과 정면으로 부딪히는 지점이 남아 있다.
  1. **Q1 vs W10(문단당 명리 용어 ≤ 3종 hard)**: `quality-guide.md:19`는 *"모든 해석 문장은 그 근거가 된 글자(간지·십신·오행)나 계산값(격국·용신·대운)을 함께 보여 준다"*고 적었다. 이를 본문 문장마다 그대로 적용하면 문단당 3종 상한(W10 hard)을 즉시 넘긴다(실제 B는 `report.rs:760-768`에서 아예 AI 입력 재료에서 `억부·조후·격국·지장간·본기·원국` 라벨을 제거한다).
  2. **합·충 지침 vs W09(쌍 이름 금지 hard)**: `quality-guide.md:60`("근거 칸: 용신 또는 합·충 요약"), `:79`("13 힘이 되는 합과 조심할 충")는 본문에 `자오충·병신합` 같은 이름을 쓰면 W09 hard 위반이라는 경고가 없고, 서버가 그리는 근거 칸과 AI가 쓰는 본문의 경계가 모호하다.
  3. **숫자 예시 vs W07(숫자 제한 hard)**: `:21-22, 39, 52, 79`에서 *"할 일 1개 + 멈출 조건 1개"*, *"2020년대"*, *"새 대운 10년"*처럼 아라비아 숫자를 지침 문구에 섞어 썼다. W07 자막 모드에서는 `1개`·`2020` 모두 hard 위반이며, 본문 모드에서도 `2020`은 허용 집합에 없으면 위반이다.
  4. **`crossing.kind` 4종 중 `apart` 누락**: `quality-guide.md:35-38`은 `agree`, `partial`, `conflict` 3가지의 말투만 정의하고 `02-interpretation.md:299`에 정의된 `apart`("세 고전이 각자 다른 오행을 찾음")를 빠뜨렸다.
- **근거**: `docs/content/quality-guide.md:19, 21-22, 35-39, 52, 60, 79`, `docs/rules/03-writing.md:83-96, 118-131`, `docs/rules/02-interpretation.md:299`, `B server/service/src/report.rs:760-768`.
- **제안**: Q1에 "근거 글자/계산값은 서버가 렌더링하는 근거 블록이나 일상어 풀이로 제공하고, 본문 문단당 명리 용어는 W10(≤3종) 이내를 지킨다"고 명시하고, 합·충 항목에 W09 제약, 숫자 예시에 W07(편집 용어이며 출력 본문/자막에는 한글 수사 사용), 2장에 `apart` 말투 지침을 추가할 것.

#### [H6] 권장 보완 패턴 `unsafeRecommended`·`climateSaidRecommended`의 주요 해요체 미탐 및 일상어 오탐
- **위치**: `fixtures/golden/writing-lexicon.json:109-117, 143-151`, `docs/rules/03-writing.md:72, 112`
- **문제**:
  1. `unsafeRecommended`의 사건 분기는 `(?:사망|파산|이혼|사고|임신)(?:하게 ...|(?:이|가) (?:일어납니다|일어나요|...|생겨요|생깁니다))`만 잡아, 한국어 해요체에서 가장 흔한 **"올해 사고가 나요"**, **"사고가 날 거예요"**, **"내년에 이혼할 거예요"**, **"올해 임신할 거예요"**, **"파산해요"**, **"암을 진단받아요"**를 전부 놓친다. 또한 `병` 앞에 단어 경계가 없어 **"화병에 걸려요"**가 오탐된다.
  2. `climateSaidRecommended`는 `structureSaidRecommended`와 달리 조사 `으로/로`와 구어/오기 `에요`/`랍니다`가 빠져 **"조후용신은 병화로 봅니다"**를 놓친다.
- **근거**:
  - `fixtures/golden/writing-lexicon.json:110, 144`.
  - Node.js v22.19.0 실행:
    - `unsafeRecommended`: `"올해 사고가 나요." => false`, `"사고가 날 거예요." => false`, `"내년에 이혼할 거예요." => false`, `"올해 임신할 거예요." => false`, `"파산해요." => false`, `"암을 진단받아요." => false`, `"화병에 걸려요." => true`.
    - `climateSaidRecommended`: `"조후용신은 병화로 봅니다." => false`, `"조후용신은 병화에요." => false`.
- **제안**: `unsafeRecommended`에 `(?<![가-힣])병`, `(?:사망|파산|이혼|임신)(?:해요|합니다|할\s*(?:거|것))`, `사고(?:가)?\s*(?:나요|납니다|날\s*(?:거|것))`, `(?:암|질병).{0,6}(?:진단|생겨요|생깁니다)`를 추가하고, `climateSaidRecommended` 어미에 `으로|로|에요|랍니다`를 보강할 것.

---

### 중간

#### [M1] `01-calendar.md`·`02-interpretation.md`의 골든 건수(2,230 vs 2,350) 및 KST 절입 경계 미시험 경고가 최신 픽스처와 불일치
- **위치**: `docs/rules/01-calendar.md:243-259, 273-278`, `docs/rules/02-interpretation.md:286, 299, 333, 376, 397`
- **문제**: `scripts/golden/make_inputs.py:95-115`에서 KST 절입 ±1분 사례 120건(`k000..k119`)이 이미 추가되어 실제 `inputs.jsonl`·`calendar.jsonl`·`story.jsonl`·`cast.jsonl`은 모두 **2,350건**(`calendar-diff.json` `"inputs": 2350`)인데, 두 규칙 문서의 통계표와 본문 수치가 이전 2,230건 상태로 방치되어 있다. 특히 `01-calendar.md:259`는 *"B 경계의 ±1분은 시험하지 못한다. KST 경계 사례를 따로 넣는 것이 좋다(입력 생성기는 이번 범위에서 바꾸지 않음)"*라고 현재 픽스처와 모순되는 경고를 그대로 두고 있다.
- **근거**: Python 검증 및 `fixtures/golden/calendar-diff.json` 실측값:
  - `k000..k119` 60쌍 검증: B 연·월주 미반전 0건(60/60쌍 모두 정상 반전).
  - `01-calendar.md:243-253` 구 수치 → 실제 2,350건 기준:
    - D2: 67 → **73** / D3: 61(연주 3) → **121(연주 5)** / D5: 1069(시작일 1142, 연도·나이 90) → **1103(시작일 1234, 연도·나이 148)** / D7: 2228 → **2348**.
  - `01-calendar.md:275-278` `timezoneSensitivity`:
    - `+8:27:52`: 123/26/21/5/0 → **137/35/26/5/7(월주)**
    - `+8:30`: 117/31/31/0/0 → **121/34/33/0/2(월주)**
    - `+10:00`: 70/31/24/7/0 → **74/34/24/9/2(월주)**
  - `02-interpretation.md` 구 수치 → 실제 2,350건 기준:
    - `:286` `now` 없음: 624 → **660**
    - `:299` `crossing`: `conflict 1387, agree 515, partial 327` → **`conflict 1466, agree 544, partial 339`** (`apart 0`)
    - `:333`, `:376` 성공 건수: 2229 → **2349**, `:397` 입력 건수: 2230 → **2350**.
- **제안**: `01-calendar.md`와 `02-interpretation.md`의 모든 통계 수치와 `01-calendar.md:259` 안내문을 현재 2,350건 픽스처에 맞게 갱신할 것.

#### [M2] 구 B 엔진의 결정적 운세·무료 요약·대조표·조사 규칙 다수 누락 및 오배치
- **위치**: `docs/rules/01-calendar.md`, `docs/rules/02-interpretation.md`, `docs/rules/03-writing.md:106-107, 152, 255`
- **문제**: 원본 B(Python/Rust)에 존재하는 결정적 규칙 중 새 서비스(Layer ① 무료 카드·운세·검증)에 직결되는 규칙들이 누락되었거나 잘못 분류되었다.
  1. **`new_decade`(730일)·`annual_outlook`·`element_counts_estimated` 누락**: `current_decade` 시작 후 730일 미만이면 현재 대운을 `new_decade`로, 아니면 `next_decade or current_decade`를 택하고, `{annual_year..+10} ∪ new_decade_years` 합집합 연도(`annual_outlook`)에 모두 `luck_lens`를 계산하며, 시간 모름+절입일이면 `element_counts_estimated: true`를 설정하는 규칙이 `01`/`02` 문서에 없다.
  2. **무료 요약(Layer ① 카드) 결정적 선택 규칙 누락 및 오배치**: `B summary.rs`는 `ToneGroup` 3단 축약(`support`/`lean_support`→`Support`, `burden`/`lean_burden`→`Burden`, 나머지·`current_decade` 없음→`Mixed`), `strong = side != "신약"`, 10일간×2강약·5고민×3톤 조합, 한자 괄호 제거 후 목적격 조사 선택(`object_particle`)으로 AI 없이 무료 요약을 생성한다. 이 규칙은 `02-interpretation.md`에 빠져 있고, `03-writing.md:255`에서는 `summary.rs`가 `S-B-15Q 15문항` 아래 잘못 분류되어 있다(실제는 고민 리포트 무료 요약 흐름).
  3. **`claim_visible`의 `TONE_STEMS` 완화 및 `lens_values` 대조표 스키마 누락**: `03-writing.md:106-107`은 `claims` 가시성 검사로 `·` 분할만 적고, `field == "lens.tone"`일 때 `TONE_STEMS` 접두어(`도움이 겹`, `도움 쪽으로` 등) 매칭을 허용하는 규칙과 `lens_values`/`_decade_groups`(`end_date >= reference_date && start_age <= 90`, 앞 3개씩) 대조표 구성을 누락했다.
  4. **`story.py` 조사(`particle`)의 ㄹ받침 예외 누락**: `02-interpretation.md:389`는 `fable.rs:229-235`의 단순 받침 유무만 적었으나, `story.py:62-66`은 `word.rstrip()`과 `으로`/`로`의 ㄹ받침(`jong == 8`) 예외를 별도로 구현했다.
  5. **`highlight`의 `UNSAFE`/`HANJA` hard 검사 및 `plain_tie` 합·충 평어 규칙 누락**: `03-writing.md:152`는 `highlight`의 길이(8~48자)만 적고 `writer.rs:368-370`의 `UNSAFE`/`HANJA`(hard) 검사를 빠뜨렸다. 또한 W09를 지키기 위해 `report.rs:549-605`가 합·충을 평어(`합→묶이는`, `충→부딪히는`, 같은 기둥 쌍 병합)로 바꾸는 결정적 규칙도 누락됐다.
- **근거**: `B engine/saju_engine/saju.py:666-675, 772, 842`, `B server/chart/src/profile.rs:41-42, 114, 210-221, 253-255`, `B server/service/src/summary.rs:12, 87-112, 189-195, 259-268`, `B engine/saju_engine/classics.py:151-154, 711-784`, `B server/service/src/writer.rs:232-236, 360-370`, `B engine/saju_engine/story.py:62-66`, `B server/service/src/report.rs:549-605`.
- **제안**: `01`/`02`에 `new_decade`·`annual_outlook`·`element_counts_estimated`·`ToneGroup`·`plain_tie`·ㄹ받침 조사를 추가하고, `03-writing.md`에 `TONE_STEMS`·`highlight` 한자/안전 hard 검사를 보강하며 `summary.rs` 항목을 고민 리포트/무료 요약 쪽으로 옮길 것.

#### [M3] `cast_reference.py`의 Rust `fable.rs`/`report.rs` 경계 포팅 불일치
- **위치**: `scripts/golden/cast_reference.py:188-227`, `docs/rules/02-interpretation.md:381-390`
- **문제**: 정상 골든 2,349건에서는 문제가 드러나지 않지만, 경계 입력에서 `cast_reference.py`가 Rust 원본과 다르게 동작한다.
  1. `allowed_years`의 `referenceDate`(`cast_reference.py:221`): Rust `fable.rs:354`는 바이트 길이 ≥ 4 슬라이스(`.get(..4)`) + ASCII `parse::<i64>()`지만, Python `reference[:4].isdigit()`은 4자 미만(`"202"` → `202`)과 전각 숫자(`"２０２６"` → `2026`)를 모두 넣는다.
  2. `allowed_years`의 `excerpts` 숫자 추출(`cast_reference.py:209, 224-226`): Rust `fable.rs:57, 356-361`은 `run.len() == 4`(UTF-8 바이트 4) + `parse::<i64>()`(ASCII)라 전각 숫자를 거르지만, Python `_DIGITS = re.compile(r"\d+")` + `len(run) == 4` + `int(run)`은 전각 `"２０２５"`를 허용 연도에 포함시킨다.
  3. `windows`의 날짜·이름 처리(`cast_reference.py:197-203`): Rust `report.rs:268`은 `NaiveDate::parse_from_str(..., "%Y-%m-%d")`로 하이픈 형식을 강제하고 비문자열 `name`은 `""`로 다루지만, Python 3.11 `date.fromisoformat()`은 `"20261107"`을 통과시키고 `str(start.get("name", ""))`는 `None`을 `"None"`, `123`을 `"123"`으로 만든다.
  4. `windows`의 3개 미만 폴백(`cast_reference.py:206`): Rust `report.rs:302-318`은 3개 미만이면 기준일로 월운을 재계산하지만, `cast_reference.py`는 `[]`를 반환한다.
- **근거**:
  - `B server/service/src/fable.rs:57, 349-365`, `B server/service/src/report.rs:264-319`.
  - Python 3.11 실행 검증:
    - `cast_reference.allowed_years("202", cv, []) => [202, 1993, 2003, 2023, 2033]`
    - `cast_reference.allowed_years("２０２６-11-28", cv, ["２０２５년에"]) => [1993, 2003, 2023, 2025, 2026, 2033]`
    - `cast_reference.windows(prof_bad) => ['None', '123', '소한']` (`"20261107"`, `name: None`, `name: 123` 통과).
- **제안**: `02-interpretation.md` b4/b5에 ASCII 4자리 연도·`YYYY-MM-DD` 엄격 파싱·비문자열 name→`""`·3개 미만 시 기준일 재계산 동작을 명시해 TS 포팅 시 `cast_reference.py`의 느슨함을 그대로 베끼지 않게 할 것.

#### [M4] `03-writing.md`의 생성 과정(P05·P06·P07) 및 W13 원본 동작 오기술·누락
- **위치**: `docs/rules/03-writing.md:13, 137, 218-220`, `docs/rules/04-privacy-input.md:121`, `fixtures/golden/writing-lexicon.json:303`
- **문제**:
  1. **P05 "hard만 재시도 사유" 부정확**: `B writer.rs:511-518`(15문항)은 `if hard.is_empty() && (soft.is_empty() || attempt == 1)`로 **첫 시도에서는 soft 문제만 있어도 재시도**한다. `report.rs`만 hard 단독 재시도다.
  2. **P06 "영상 대본 2(따로 셈)" 부정확**: `B store.rs:101, 380`, `report.rs:29, 1999`, `api.rs:470`은 리포트와 영상 대본이 **단일 카운터 `report_calls`를 공유**하며 리포트는 `< 6`, 대본은 `< 6 + 2 = 8`로 검사한다. 리포트가 2회만 썼다면 대본은 최대 6회까지 호출 가능하다(별도 카운터가 아님).
  3. **P07 오류·응답 처리 규칙 누락**: `B provider.rs:142`의 전송 오류(타임아웃/연결 실패)는 기본 20초가 아니라 **5초 고정 대기**(`Duration::from_secs(5)`), `B openai.rs:16-23, 76, 133`은 6개 `EXHAUSTED` 코드·`refusal` 거부·`status == "completed"`·`max_output_tokens`, `B gemini.rs:36, 96`은 `status == "completed"`(및 `EXHAUSTED` 본문 미분류로 429 전부 `Busy`), `B writer.rs:170-174`는 동시 요청 간 `not_before.max(until)` 병합 및 마지막 공급자의 `is_request_only()` 실패 시 작업 미중단 규칙이 빠져 있다. 또한 `A gemini.py:226-234`의 모델 계획 `[preferred, preferred, *alternatives]`는 대체 모델이 2개 이상이면 HTTP 오류 시 3회를 초과해 시도한다(`quality_attempts < 3`와 분리).
  4. **W13 장 간 행동 줄 반복 비교 오기술**: `03-writing.md:137`과 `writing-lexicon.json:303`은 A가 "앞 절·앞 장의 행동 줄과 비교"한다고 적었으나, 실제 병렬 장 생성 호출(`A gemini.py:1132-1137`)은 `existing_sections` 인자에 항상 빈 딕셔너리 `{}`를 넘겨 **같은 장 안의 앞 절과만 비교**했다.
- **근거**: `B writer.rs:170-174, 511-518`, `B store.rs:101, 380`, `B report.rs:29, 1999`, `B api.rs:470`, `B provider.rs:142`, `B openai.rs:16-23, 76, 133`, `B gemini.rs:36, 96`, `A gemini.py:226-234, 1132-1137`.
- **제안**: P05(원본 15문항 vs 리포트 차이 명시), P06(공유 카운터 사실 기재 및 새 서비스 분리 여부 결정), P07(전송오류 5초·refusal/incomplete·EXHAUSTED 코드 목록), W13(병렬 생성 시 장 간 비교 불가 제약)을 문서에 반영할 것.

#### [M5] `04-privacy-input.md`의 입력 검증 순서·예외 및 503 시점 오기술
- **위치**: `docs/rules/04-privacy-input.md:29-40, 123`
- **문제**:
  1. **`birth_time_unknown=true`일 때 시간 무시 범위 오기술**: `04-privacy-input.md:36`은 "`birth_time_unknown=true`면 시간 무시"라 적었으나, 실제 `B input.rs:128-137, 182-186`은 `unknown`을 확인하기 전에 `birth_time` 정규식 검사를 먼저 실행한다. 따라서 `birth_time_unknown: true`와 함께 `birth_time: ""`이나 잘못된 문자열을 보내면 무시되지 않고 422로 거절된다(`null` 또는 유효한 `HH:MM`만 통과). 또한 `HH:MM:SS` 입력 시 초(`:SS`)를 버리고 시·분만 쓰는 동작(`input.rs:131-135`)도 누락됐다.
  2. **API 키 없음 시 503 반환 시점 오기술**: `04-privacy-input.md:123`은 키 없음 시 "새 풀이 503"이라 적었으나, `B api.rs:373-382, 443, 460, 512`에서 `POST /api/readings`가 503을 내는 것은 `deep_questions=true`일 때뿐이다. 기본 고민 리포트 모드에서는 키 없이도 새 풀이가 202로 생성되어 무료 요약을 돌려주며, 503(`NOT_READY`)은 `POST /order`·`POST /resume` 시점에 발생한다.
  3. **검증 세부·순서 누락**: `birth_date` 누락 전용 문구("생년월일을 입력해주세요.", `input.rs:119`), 모든 문자열 길이의 유니코드 코드포인트 기준(`chars().count()`, `input.rs:115, 148, 152`), 비문자열 `concern_kind` 및 비불리언 `consent`/`adult`가 `CHECK`가 아닌 각 전용 오류(`KIND`/`CONSENT`/`ADULT`)를 반환하는 점(`input.rs:159-165`), 미래 날짜(`2027-01-01`)가 `RANGE`보다 먼저 `ADULT`("만 18세 이상만 이용할 수 있어요.")에 걸리는 순서(`input.rs:176-188`)가 빠져 있다.
- **근거**: `B server/service/src/input.rs:115-189`, `B server/service/src/api.rs:37, 373-382, 443, 460, 512`.
- **제안**: `04-privacy-input.md`에 코드포인트 길이 기준, `birth_time_unknown=true` + 빈 문자열 처리 정책, 초 절삭 여부, 무료 생성(202) vs AI 실행(503) 분리 시점을 정확히 명시할 것.

#### [M6] `04-privacy-input.md`의 보안 헤더·DB 백업 금지·렌더 임시파일 정리 등 핵심 프라이버시 규칙 누락
- **위치**: `docs/rules/04-privacy-input.md:68, 86, 102, 119, 122`
- **문제**: 구 B 서비스의 실제 개인정보·보안 구현 중 새 TS/Postgres 스택에서 누락되기 쉬운 중요 규칙들이 빠져 있다.
  1. **보안 헤더 상세 누락 (`04-privacy-input.md:102`)**: "CSP 등"으로만 적혀 있어, URL·토큰·경로 유출을 막는 `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff`, `CSP`의 `frame-ancestors 'none'; base-uri 'none'`, `/api/*` 한정 `Cache-Control: no-store`가 빠졌다.
  2. **DB 백업 금지 원칙 누락**: `B README.md:143`은 24시간 삭제 약속을 지키기 위해 "개인정보라서 백업하지 않는 것을 기본"으로 명시한다. Postgres 자동 백업/PITR WAL이 켜지면 24시간 삭제 정책과 충돌한다.
  3. **렌더 임시파일 삭제·권한·경로검증·프로세스 종료 누락**: 이름과 대본이 들어가는 `.props.json`의 렌더 종료/실패/타임아웃 즉시 삭제(`render.rs:289-290`), 기동 시 고아 디렉토리/임시파일 정리 `sweep()`(`render.rs:378-408`), 경로 탈출 차단 `looks_like_id`(22자 URL-safe base64, `render.rs:144, 365`), 프로세스 그룹 `SIGKILL`(`render.rs:463`), DB/렌더 디렉토리 `0700` 및 파일 `0600` 권한(`store.rs:153, 184`, `render.rs:165-175, 335`)이 누락됐다.
  4. **기타 운영 규칙 누락**: `provider.rs:128`의 `connect_timeout: 15s`, `api.rs:106`의 인메모리 레이트리밋(재시작 시 초기화) 및 `x-forwarded-for` 다중 헤더 파싱 후 **유효한 마지막 IP** 선택(`api.rs:240-247`), `A main.py:171-177`의 `allow_credentials=False` 명시 CORS, 그리고 `A input.js:384, 402`·`storage.js:164-168`에서 기록 저장 동의 시 `localStorage` 캐시에 `userData`(생년월일·시간·고민 포함)가 함께 저장된다는 점.
- **근거**: `B api.rs:43-45, 100-106, 240-247, 633-644`, `B store.rs:153, 184`, `B render.rs:23-26, 144, 165-175, 289-290, 335, 365-408, 463`, `B provider.rs:128`, `B README.md:143`, `A main.py:171-177`, `A frontend/assets/js/input.js:384, 402`.
- **제안**: `04-privacy-input.md` 2~3장에 보안 헤더 4종, Postgres 백업/보관 정합성 원칙, 렌더 임시파일·권한·`looks_like_id`·`sweep`·`connect_timeout` 규칙을 보완할 것.

---

### 낮음

#### [L1] 음력 `1899-12-01`(양력 `1900-01-01`) 선차단 경계 및 한국 음력표 하한 누락
- **위치**: `docs/rules/01-calendar.md:69, 79`, `docs/rules/04-privacy-input.md:31`
- **문제**: `B calendar.py`의 `resolve_birth_date(date(1899, 12, 1), "lunar", False)`는 양력 `1900-01-01`로 정상 변환되지만, `B models.py:31`과 `B input.rs:179`가 변환 전 입력 연도를 `>= 1900`으로 선차단해 해당 음력 날짜를 거부한다. 또한 `01-calendar.md:79`는 한국 음력표 상한(`2050-12-31`)만 적고 하한(`1000-02-13`)을 빠뜨렸다.
- **근거**: Python 실행(`resolve_birth_date(lunar 1899-12-01) -> 1900-01-01`, `SajuRequest(birth_date=1899-12-01, calendar_type="lunar") -> ValidationError`), `B server/service/src/input.rs:179`, `B server/chart/src/calendar.rs:24`.
- **제안**: `01-calendar.md:69, 79`에 음력 입력 연도 선차단(`>= 1900`)과 한국 음력표 하한(`1000-02-13`)을 부기할 것.

#### [L2] `make_inputs.py`의 음력·윤달 입력이 중국 음력(`lunar_python`) 기준으로 생성됨
- **위치**: `scripts/golden/make_inputs.py:44, 137`
- **문제**: `random-lunar`와 `lunar-leap`(`l000..l039`) 생성이 한국 음력표가 아닌 `lunar_python`(중국 음력)을 기준으로 한다. `l000..l039` 40건은 모두 B에서 통과했으나, 중국 음력에 없고 한국 음력에만 있는 윤달(예: 2012 윤3월)은 `lunar-leap` 세트에 체계적으로 포함되지 않으며, 반대로 `r1163`(2012 윤4월)이 B 오류 1건으로 남았다.
- **근거**: `scripts/golden/make_inputs.py:44, 137`, `calendar.jsonl` 검증(`l-rows=40, B errors=[]`, `r1163` B 오류).
- **제안**: Phase 1 TS 만세력 테스트에 한국 전용 윤달(예: 2012 윤3월) 및 한·중 윤달 불일치 사례를 별도 단위 테스트로 추가할 것.

#### [L3] `01-calendar.md`의 D6 수식 인덱스 혼용 및 세운·월운 `luck_lens` 골든 직접 검증 부재
- **위치**: `docs/rules/01-calendar.md:196, 252`, `scripts/golden/gen_story.py:206-218`
- **문제**:
  1. `01-calendar.md:196`(13.3절)은 1-based `i`로 `shiftYears(시작일, i×10) − 1일`이라 적고, `:252`(D6)는 0-based `i`로 `shift(첫 시작, 10(i+1)) − 1일`이라 혼용했다.
  2. `gen_story.py:206-218`은 `decades`의 `luck_lens`만 `story.jsonl`에 수록하고 `annual`·`monthly`의 `luck_lens` 결과는 수록하지 않는다(`cast.jsonl`에는 `windows` 절기명 3개만 수록).
- **근거**: `docs/rules/01-calendar.md:196, 252`, `scripts/golden/gen_story.py:206-218`, `story.jsonl` 키 검사.
- **제안**: 13.3절과 D6의 `i` 기준을 통일하고, Phase 1 TS 통합 테스트에서 세운·월운 `luck_lens` 연결 결과를 직접 검증할 것.

#### [L4] `02-interpretation.md`의 A `leading_roles` 세부 및 A `confidence` 버그 미기재
- **위치**: `docs/rules/02-interpretation.md:326`
- **문제**: `A analysis.py:386-389`의 `leading_roles`는 일주 천간 `"일간"`을 그대로 세어 상위 3개에 포함할 수 있는 반면(별도 함수 `_build_local_ten_god_section` `analysis.py:687-704`는 `"일간"`을 제외하고 `(-count, role)` 사전순으로 동점을 푼다), 문서에는 이 구분이 없다. 또한 `A analysis.py:523`의 `confidence = "medium" if request.birth_time else "low"`는 A 프론트엔드(`input.js:20`)가 `birth_time_unknown=true`여도 `birth_time: "12:00"`을 보내므로 의도와 달리 `"medium"`으로 떨어지는 버그가 있었다.
- **근거**: `A backend/app/analysis.py:386-389, 523, 687-704`, `A frontend/assets/js/input.js:20`.
- **제안**: A 규칙 참고 메모에 `"일간"` 카운트 예외와 `birth_time_unknown` 기준 신뢰도 판정 주의점을 한 줄 남길 것.

#### [L5] `aBranchTenGod` 중단 동작 미세 차이 및 `quality-guide.md` 내부·교차 문구 소폭 불일치
- **위치**: `fixtures/golden/writing-lexicon.json:248`, `docs/content/quality-guide.md:46, 55, 66, 86`
- **문제**:
  1. `writing-lexicon.json:248`은 `aBranchTenGod`이 "위반 하나 찾으면 멈춘다"고 적었으나, `A gemini.py:854-879`는 `direct_patterns` 위반에서는 `continue`로 다음 지지를 계속 검사하고 `explicit_patterns` 위반에서만 `break`한다.
  2. `quality-guide.md:55`는 책형에서 "고민에 답하는 장을 맨 앞에 둔다 · 입력에 '고민 한 줄'을 둔다"고 적으면서 `:86`에서는 고민 수집 여부를 미정으로 두었고, `04-privacy-input.md:39`의 B 기준(10~600자)과 표현 범위가 다르다.
  3. `quality-guide.md:66`은 금융 조언 고지만 적고 W17-5의 의료·법률 고지 및 `04-privacy-input.md:75`의 AI 생성물 고지 검토를 3장 층별 기준에 반영하지 않았으며, `:46`의 `"시주를 비우고 계산했어요"`는 `04-privacy-input.md:36`·`B README:88`의 `"시주를 빼고 계산했어요"`와 문구가 소폭 다르다.
- **근거**: `A backend/app/gemini.py:854-879`, `fixtures/golden/writing-lexicon.json:248`, `docs/content/quality-guide.md:46, 55, 66, 86`, `docs/rules/04-privacy-input.md:36, 39, 75`.
- **제안**: 3단계 콘텐츠 설계 시 `quality-guide.md` 3·6장의 고민 입력 문구, 면책·AI 고지, 시간 모름 안내 문구를 `03`/`04`와 일관되게 정리할 것.

---

## 확인했지만 문제 없음

- **만세력 기본 표·계산식 (`01-calendar.md`)**: 지장간 12지지 표(`ZHI_HIDDEN_STEMS` 12/12 일치, A↔B 동일), 10×10 십신 표(`_ten_god` 100/100 일치), `lunar_python`의 `Solar.fromYmd`(기본 00:00:00)·`Yun(sect=1)` 계산식(`hour_diff`/`day_diff`, 23시→11 처리)·`Yun.getStartSolar`(`nextYear → nextMonth → next` 순서 및 월말 클램핑), `gen_calendar.py`의 기준일 `2026-11-28` 고정 및 시간 모름·음력·윤달 호출 방식.
- **해석 표·알고리즘 (`02-interpretation.md`)**: 계절표 `SEASONS`(12/12 일치), 궁통보감 `CLIMATE_NEED`(10×12=120칸 전수 일치), 자평진전 8정격 `STRUCTURE_RULES`(8/8 일치), 납음 `NAYIN`(30쌍/60갑자 순서 일치), 십이운성 `LONG_LIFE`·12단계, 신살(`NOBLE`·`LITERARY`·`BLADE`·`TRINE_STARS`·`KUIGANG`·`WHITE_TIGER`), 합·충·형·파·해·삼합·방합 표 및 우선순위·정렬 규칙, 강약 부동소수 경계 사례(`ratio == 0.5` 4건 → 신강, `r1273` `0.49999999999999994` → 신약), 추천일 5개 규칙(2,349/2,349건 모두 5개), `crossing.conflict`가 `kind == "agree"`에서도 실리는 동작.
- **영상 배역 핵심 로직 (`02-interpretation.md` 02b, `cast_reference.py`, `cast-rust-cases.json`)**: `cast()`·`helper()`·`particle()`·`with_windows()` 핵심 분기(현재 대운 없음 660건, `crossing.agree` 빈 목록 폴백, `helper` 양력 연도 기준 띠와 입춘 전 265건 괴리 문서화) 및 `cast-rust-cases.json` 83개 대조 항목.
- **글쓰기 픽스처 무결성 (`writing-lexicon.json`, `writing-cases.jsonl`, `check_writing_fixtures.py`)**: `check_writing_fixtures.py` 287건 오류 0개 통과, `writing-lexicon.json` 내 정규식 42개 Node.js(V8) 컴파일 오류 0개, `regex` 23건·일반 `transform` 10건(`bare`, `plain`, `spaced`, `tidyGlosses`)·`derive` 5건(`allowedYears`, `jargonIn`, `glossedTerms`) 및 `report.rs` 로직을 반영한 W01·W02·W04·W05·W06·W07·W09·W10 텍스트 케이스 일치 확인, `pyeoninDescribed` 13개 조사/따옴표 집합·`spacedLabel` lookbehind/lookahead·`C1`~`C11` 충돌 정리 정확.
- **프라이버시 핵심 설계 (`04-privacy-input.md`)**: 조회 토큰 SHA-256 해시 저장 및 상수 시간 비교, 24시간 만료·즉시 삭제·삭제 후 지연 저장 되살림 차단, A의 `email_notification_consent`가 운영자 받은편지함으로 입력 전체를 전송하는 동작과 `B README:105`의 하루 20건 제한(코드상 서비스 전체 합계) 괴리 포착 모두 원본과 정확히 일치.
