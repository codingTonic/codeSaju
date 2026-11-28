# 02. 해석 규칙 (오행 관계 · 다섯 고전 렌즈 · 대운 판정 · 영상 배역)

작성: 2026-11-28 · 기준일(정답 데이터): **2026-11-28** (Asia/Seoul)

이 문서는 새 `packages/saju-core`가 구현할 **해석층과 배역층** 규칙이다. 원국·지장간·십성·대운 목록·세운·월운(절기 구간)은
`01-calendar.md`가 정하고, 여기서는 그 이름만 쓴다. 글쓰기·안전 규칙은 `03`, `04`가 맡는다.

- 기준 구현: 엔진 B `saju-animation/engine/saju_engine/` (`classics.py`, `story.py`, `saju.py`). 아래 `B:classics.py:L`은 이 파일의 줄 번호.
- 배역: B의 Rust `server/service/src/fable.rs`, `report_fable.rs`, `report.rs` (워킹 트리 기준, 커밋되지 않은 변경 포함).
- 참고: 엔진 A `book_saju_project 2/backend/app/saju.py`, `analysis.py`.
- 정답 데이터: `fixtures/golden/story.jsonl`, `fixtures/golden/cast.jsonl`, `fixtures/golden/luck.jsonl`, `fixtures/golden/cast-rust-cases.json` (생성: `scripts/golden/gen_story.py`, 배역 참조 구현: `scripts/golden/cast_reference.py`). 입력 2,350건, 성공 2,349건.
- 고침: 2026-11-28 리뷰 반영(`claudedocs/review-phase0-resolution.md` M1·M2·M3·L3·L4) — 건수 갱신, 10.2~10.5절(운 항목 전체·평가 문구·대조표·합충 평어)과 11b절(무료 요약 선택) 추가, b4·b5 경계 동작, `luck.jsonl`.
- B의 Rust 해석층(`server/classics/src/*.rs`)은 파이썬과 **규칙이 같다**(표 120칸 대조, 합산 순서, 동점 처리, 키 순서까지 확인). 차이는 아래 "B 파이썬 ↔ Rust" 절에만 적었다.
- "내용(content), 이어받지 않음"으로 표시한 것은 문구·표현일 뿐이라 새로 쓴다. 규칙만 옮긴다.

---

## 0. 기호와 공통 정의

| 이름 | 값 |
|---|---|
| 천간 순서 `STEMS` | 甲乙丙丁戊己庚辛壬癸 (색인 0–9, 짝수 = 양간) |
| 지지 순서 `BRANCHES` | 子丑寅卯辰巳午未申酉戌亥 (색인 0–11) |
| 자리 `POSITIONS` | year, month, day, time — 한글 연·월·일·시. "자리+간" = 천간 칸(예: 월간), "자리+지" = 지지 칸(예: 시지) |
| 오행 `ELEMENTS` | 목, 화, 토, 금, 수 (이 순서가 모든 동점·나열 순서의 기준) |
| 십성 `TEN_GODS` | 비견, 겁재, 식신, 상관, 편재, 정재, 편관, 정관, 편인, 정인 |
| 십성 무리 `CATEGORIES` | 비겁(비견·겁재), 식상(식신·상관), 재성(편재·정재), 관성(편관·정관), 인성(편인·정인) |

- 시간을 모르면 시주가 없다(자리 3개). 모든 규칙은 **있는 자리만** 본다. `scope` = 자리 4개면 `여덟 글자 기준`, 아니면 `시주를 뺀 여섯 글자 기준` (B:classics.py:671).
- `other_stems` = 일간을 뺀 천간들(자리 순). `hidden()` = 자리 순으로 각 지지의 지장간을 (자리, 지지, 천간, 순번)으로 나열, 순번 0이 본기 (B:classics.py:209-213). 지장간 표·십성 계산은 `01`.
- 천간·지지 한글 읽기, 오행은 `01`과 같다. `stem_name(s)` = 읽기+오행(예: 임수), `branch_name(b)` = 읽기(예: 자).

## 1. 오행 관계와 십성 무리의 오행

B:classics.py:30-37, 169-171.

- 상생 `GENERATES`: 목→화→토→금→수→목. 색인으로 `(e+1) mod 5`.
- 상극 `CONTROLS`: 목→토, 토→수, 수→화, 화→금, 금→목. 색인으로 `(e+2) mod 5`.
- `GENERATED_BY[x]` = x를 낳는 오행, `CONTROLLED_BY[x]` = x를 누르는 오행.
- 일간 오행 D에 대해 무리의 오행: 비겁 = D, 식상 = 생(D), 재성 = 극(D), 관성 = D를 누르는 것, 인성 = D를 낳는 것.
- 지지 오행(`ZHI_ELEMENT`): 子수 丑토 寅목 卯목 辰토 巳화 午화 未토 申금 酉금 戌토 亥수.

## 2. 계절표와 온도 글자

B:classics.py:132-139. 월지(월주의 지지)로 찾는다.

| 월지 | season_label | season | weather |
|---|---|---|---|
| 寅 | 초봄 | 봄 | 찬 기운이 남은 |
| 卯 | 봄 한가운데 | 봄 | 온화한 |
| 辰 | 늦봄 | 봄 | 습기가 도는 |
| 巳 | 초여름 | 여름 | 더워지는 |
| 午 | 한여름 | 여름 | 덥고 메마른 |
| 未 | 늦여름 | 여름 | 덥고 메마른 |
| 申 | 초가을 | 가을 | 더위가 남은 |
| 酉 | 가을 한가운데 | 가을 | 서늘하고 메마른 |
| 戌 | 늦가을 | 가을 | 메마르고 서늘한 |
| 亥 | 초겨울 | 겨울 | 추워지는 |
| 子 | 한겨울 | 겨울 | 춥고 습한 |
| 丑 | 늦겨울 | 겨울 | 얼어붙은 |

- 덥히는 천간 `丙丁`, 식히는 천간 `壬癸`. 운 판정용 더운 지지 `巳午未`, 찬 지지 `亥子丑`. 원국의 warmers/coolers 표시용 지지는 `巳午` / `亥子`(未·丑 제외, 6절 참조).
- `needs` = 겨울이면 `warm`, 여름이면 `cool`, 그 밖은 `null`.

## 3. 적천수 · 강약(신강/신약)과 억부 용신

### 3.1 무게 (B:classics.py:80-86, 389-403)

| 칸 | 무게 |
|---|---|
| 월지 | 3.0 |
| 일지 | 1.5 |
| 시지 | 1.2 |
| 연지 | 1.0 |
| 월간 | 1.2 |
| 시간 | 1.2 |
| 연간 | 0.8 |
| 일간(자기) `SELF_WEIGHT` | 1.0 (오행 합계에만 더하고 무리 합계에는 넣지 않음) |

지지의 무게는 지장간 개수에 따라 나눈다 `HIDDEN_SHARE`: 1개 (1.0), 2개 (0.7, 0.3), 3개 (0.6, 0.3, 0.1) — 지장간 순서(본기 먼저) 그대로.

계산 순서(부동소수 합산 순서가 결과에 영향을 주므로 **이 순서를 지킨다**. 실제로 판정이 바뀌는 사례 r1273이 있다: 끝의 "사람이 정할 것" 3):
1. `by_element[일간오행] += 1.0`
2. `other_stems`를 자리 순(연→월→시)으로: 그 천간의 십성 무리와 오행에 칸 무게를 더함.
3. 지지를 자리 순(연→월→일→시)으로, 각 지장간을 순서대로: `칸무게 × 몫`을 그 천간의 십성 무리와 오행에 더함.

### 3.2 비율과 판정 (B:classics.py:406-418, 432-443)

- `support = 비겁 + 인성`, `ratio = (support + 1.0) / (Σ다섯 무리 + 1.0)`. Σ는 `비겁, 식상, 재성, 관성, 인성` 순서로 왼쪽부터 더한다(Python 3.11 `sum`과 같은 단순 합산; 3.12+의 보정 합산과 다를 수 있다).
- 판정(`verdict`), 위에서부터 처음 맞는 것:

| 조건 | verdict |
|---|---|
| ratio ≥ 0.75 | 매우 강한 신강 |
| ≥ 0.55 | 신강 |
| ≥ 0.50 | 중화에 가까운 신강 |
| ≥ 0.45 | 중화에 가까운 신약 |
| ≥ 0.25 | 신약 |
| 그 밖 | 매우 약한 신약 |

- `side` = ratio ≥ 0.5 이면 `신강`, 아니면 `신약`.
- ratio는 **내부 값**이다. 화면·영상에 점수로 내보내지 않는다(B 테스트 `test_storyboard_carries_no_..._strength_number`). 정답 데이터에는 대조용으로 `force.ratio`, `force.byCategory`를 넣었다.
- 영상용 기울기 `lean` (B:story.py:253-254): 매우 강한 신강 1.0, 신강 0.65, 중화에 가까운 신강 0.3, 중화에 가까운 신약 −0.3, 신약 −0.65, 매우 약한 신약 −1.0.

### 3.3 득령·득지·득세·뿌리 (B:classics.py:436-442, 464-466)

- `helps(stem)` = 그 천간의 십성 무리가 비겁 또는 인성.
- 득령 `deukryeong` = helps(월지 본기).
- 득지 `deukji` = 일지 지장간 중 하나라도 일간과 같은 오행 **또는** 일지 본기의 무리가 인성.
- 득세 `deukse`: `around` = other_stems의 천간들 + 연지·시지의 본기(있는 것만). `helps` 개수 × 2 > len(around) 이면 참(정확히 절반은 거짓).
- 뿌리 `roots` = hidden() 순서로 일간과 같은 오행인 지장간마다 {position, branch(한글), depth: 순번 0이면 `본기` 아니면 `지장간`}. 일지 포함.

### 3.4 억부 용신 (B:classics.py:443-453)

1. 신강(ratio ≥ 0.5):
   - `cause` = 인성 > 비겁 이면 `인성`, 아니면(같으면 포함) `비겁`.
   - 후보 순서: cause가 인성이면 (재성, 식상, 관성), 비겁이면 (관성, 식상, 재성).
2. 신약:
   - `cause` = (관성, 식상, 재성) 중 무게가 가장 큰 것. 동점이면 **이 순서에서 앞선 것**.
   - 후보 순서: cause가 재성이면 (비겁, 인성), 아니면 (인성, 비겁).
3. 용신 무리 = 후보 중 무게 ≥ 0.5(`FLOW_MINIMUM`)인 첫째 → 없으면 무게 > 0 인 첫째 → 없으면 후보 첫째.
4. 용신 오행 U = 1절의 무리 오행. 나머지 역할(B:classics.py:421-429):
   - 희신 = U를 낳는 오행, 기신 = U를 누르는 오행, 구신 = 기신을 낳는 오행, 한신 = U가 낳는 오행.
   - 각 역할은 {element, category}이며 category는 그 오행이 일간에게 어떤 무리인지. 다섯 역할의 오행은 항상 서로 다르다.
5. `yongsin_presence` = 용신 무리의 위치 문자열(5.3절 `presence` 규칙).

### 3.5 기타 출력 (B:classics.py:453-473)

- `element_rank`: 오행 합계 내림차순, 동점은 목화토금수 순서(안정 정렬).
- `absent_elements`: 오행 합계가 정확히 0인 오행(목화토금수 순서).
- `flow`: element_rank[0]에서 시작해, 다음 상생 오행의 합계가 ≥ 0.5인 동안 이어 붙인다(최대 5개).
- `review` (문구는 내용, 조건은 규칙):
  - ratio < 0.25 이고 뿌리 없음 → "일간에 뿌리가 없어 세력을 따르는 종격 여부를 따로 살펴야 하는 구조"
  - ratio ≥ 0.8 → "한쪽 기운이 압도적이라 전왕격 여부를 따로 살펴야 하는 구조"
  - 종격·전왕격을 실제로 판정하지는 않는다(알림만).

## 4. 궁통보감 · 조후

B:classics.py:108-131, 536-557.

- `need = CLIMATE_NEED[일간][월지]`. 첫 글자가 1순위(`primary`), 나머지가 보좌(`supporting`, 순서 유지).
- 위치 문자열 `_stem_presence(s)`: other_stems 중 s와 같은 칸이 있으면 `"{칸·칸}에 드러남"`; 없으면 hidden()에서 s가 있는 지지 칸(중복 제거, 자리 순) `"{칸·칸} 지장간에 있음"`(본기 여부는 구분하지 않음); 없으면 `"원국에 없음"`.
- `warmers` = other_stems 중 丙丁인 칸(`월간` 형식) + 월지를 뺀 지지 중 巳·午인 칸. `coolers` = 壬癸 천간 칸 + 월지를 뺀 亥·子 칸.
- 영상: `primaryPresent` = presence에 "드러남" 또는 "본기"가 있음(조후 문자열에는 "본기"가 나오지 않으므로 사실상 "드러남"), `primaryHidden` = "지장간"이 있음 (B:story.py:248-249).

판본 주의: 1순위 120칸은 두 자료로 대조했고 보좌 글자는 판본마다 다르다(원 주석 B:classics.py:109).

| 일간 | 寅 | 卯 | 辰 | 巳 | 午 | 未 | 申 | 酉 | 戌 | 亥 | 子 | 丑 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 甲 | 丙癸 | 庚丙丁戊己 | 庚丁壬 | 癸丁庚 | 癸丁庚 | 癸丁庚 | 庚丁壬 | 庚丁丙 | 庚甲丁壬癸 | 庚丁丙戊 | 丁庚丙 | 丁庚丙 |
| 乙 | 丙癸 | 丙癸 | 癸丙戊 | 癸 | 癸丙 | 癸丙 | 丙癸己 | 癸丙丁 | 癸辛 | 丙戊 | 丙 | 丙 |
| 丙 | 壬庚 | 壬己 | 壬甲 | 壬庚癸 | 壬庚 | 壬庚 | 壬戊 | 壬癸 | 甲壬 | 甲戊庚壬 | 壬戊己 | 壬甲 |
| 丁 | 甲庚 | 庚甲 | 甲庚 | 甲庚 | 壬庚癸 | 甲壬庚 | 甲庚丙戊 | 甲庚丙戊 | 甲庚戊 | 甲庚 | 甲庚 | 甲庚 |
| 戊 | 丙甲癸 | 丙甲癸 | 甲丙癸 | 甲丙癸 | 壬甲丙 | 癸丙甲 | 丙癸甲 | 丙癸 | 甲丙癸 | 甲丙 | 丙甲 | 丙甲 |
| 己 | 丙庚甲 | 甲癸丙 | 丙癸甲 | 癸丙 | 癸丙 | 癸丙 | 丙癸 | 丙癸 | 甲丙癸 | 丙甲戊 | 丙甲戊 | 丙甲戊 |
| 庚 | 戊甲壬丙丁 | 丁甲庚丙 | 甲丁壬癸 | 壬戊丙丁 | 壬癸 | 丁甲 | 丁甲 | 丁甲丙 | 甲壬 | 丁丙 | 丁甲丙 | 丙丁甲 |
| 辛 | 己壬庚 | 壬甲 | 壬甲 | 壬甲癸 | 壬己癸 | 壬庚甲 | 壬甲戊 | 壬甲 | 壬甲 | 壬丙 | 丙戊壬甲 | 丙壬戊己 |
| 壬 | 庚丙戊 | 戊辛庚 | 甲庚 | 壬辛庚癸 | 癸庚辛 | 辛癸甲 | 戊丁 | 甲庚 | 甲丙 | 戊丙庚 | 戊丙 | 丙丁甲 |
| 癸 | 辛丙 | 庚辛 | 丙辛甲 | 辛庚 | 庚辛壬癸 | 庚辛壬癸 | 丁甲 | 辛丙 | 辛甲壬癸 | 庚辛戊丁 | 丙辛 | 丙丁 |

## 5. 자평진전 · 격국

### 5.1 격 정하기 (B:classics.py:479-504)

월지 지장간 `hidden`, 본기 십성 `main_god`.

1. main_god이 비겁 **이고** 월지가 辰戌丑未(`STORAGE_BRANCHES`)가 아니면:
   - 비견 → `건록격`; 겁재이면서 일간이 양간 → `양인격`; 겁재이면서 음간 → `월겁격`. `revealed = false`.
2. 그 밖(본기가 비겁이 아니거나, 월지가 辰戌丑未):
   - 월지 지장간을 순서대로(본기 먼저) 보며, other_stems에 **같은 천간**이 있고 그 천간의 무리가 비겁이 아니면 첫 번째 것을 투출로 잡는다 → `{그 천간의 십성}격`, `revealed = true`.
   - 투출이 없고 main_god이 비겁이 아니면 → `{main_god}격`.
   - 투출이 없고 main_god이 비겁(辰戌丑未 월지에서만 가능) → `월겁격`.
3. `basis` 문장은 내용(이어받지 않음).

가능한 격: 정관격, 편관격, 정재격, 편재격, 정인격, 편인격, 식신격, 상관격, 건록격, 양인격, 월겁격 (정답 데이터에 11개 모두 나옴).

### 5.2 격별 규칙표 (B:classics.py:89-106)

| 격 | rule | mode | 돕는 글자 helpers (target) | 깨는 글자 breakers (target) |
|---|---|---|---|---|
| 정관격 | 정관 | 순용 | 재성, 인성 | 상관, 편관 |
| 편관격 | 칠살 | 역용 | 식신, 인성 | 재성, 정관 |
| 정재격·편재격 | 재 | 순용 | 식상, 관성 | 비겁 |
| 정인격·편인격 | 인수 | 순용 | 관성 | 재성 |
| 식신격 | 식신 | 순용 | 재성 | 편인 |
| 상관격 | 상관 | 역용 | 재성, 인성 | 정관 |
| 양인격 | 양인 | 역용 | 관성 | (없음) |
| 건록격·월겁격 | 록겁 | 별도 취용 | 관성, 재성, 식상 | (없음) |

target은 십성 이름(예: 상관) 또는 무리 이름(예: 재성)이다. 이유 문구(reason)는 내용.

### 5.3 위치(where)·드러남(visible)·presence (B:classics.py:215-240)

- `where(target)`: target이 십성 이름이면 그 십성과 같은지, 무리 이름이면 그 무리인지로 맞춘다.
  - `stems`: other_stems 중 맞는 칸(`연간` 형식, 일간 제외).
  - `mains`: hidden() 중 순번 0이고 맞는 칸(`일지` 형식, 일지 포함).
  - `hidden`: hidden() 중 순번 ≥1이고 맞는 칸.
- `visible` = stems 또는 mains가 비어 있지 않음.
- `presence` 문자열: 조각 = [`"{stems를 ·로}에 드러남"`(있으면), `"{mains를 ·로} 본기"`(있으면)]; 둘 다 없고 hidden이 있으면 `"{hidden 중복 제거 ·} 지장간에만 있음"`; 조각을 `", "`로 잇고, 아무것도 없으면 `"원국에 없음"`.

### 5.4 판정과 메모 (B:classics.py:505-525)

- helped = helpers 중 하나라도 visible, broken = breakers 중 하나라도 visible.

| 조건 | verdict |
|---|---|
| helped, not broken | 성격 조건을 갖춘 편 |
| helped, broken | 성격과 파격 요소가 함께 있는 편 |
| not helped, broken | 파격 요소가 두드러진 편 |
| 둘 다 아님, mode = 순용 | 돕는 글자와 깨는 글자가 모두 흐린 편 |
| 둘 다 아님, mode ≠ 순용 | 격을 다스릴 글자가 드러나지 않은 편 |

- notes: 월지가 辰戌丑未면 "월지가 진·술·축·미라 여러 기운이 섞인 잡기 월령"; 원국 관계(8절) 중 scope 지지, positions에 month, 이름에 "충", adjacent = true 인 것들이 있으면 "월지가 {이름·이름}을 받아 격의 바탕이 흔들릴 수 있음".

## 6. 연해자평 · 뼈대

B:classics.py:39-47, 188-191, 245-273.

- 천간 십성(`stem_ten_gods`: other_stems), 본기 십성(`main_ten_gods`: 각 지지 순번 0), 지장간 십성(`hidden_ten_gods`: 순번 ≥1).
- `hidden_only` = 천간·본기에 없고 지장간에만 있는 십성(TEN_GODS 순서). `missing` = 어디에도 없는 십성(TEN_GODS 순서).
- `month_command.ten_god` = 월지 본기 십성. `category_presence` = 무리마다 5.3절 presence.
- 십이운성: `LONG_LIFE` 장생지 = 甲亥 乙午 丙寅 丁酉 戊寅 己酉 庚巳 辛子 壬申 癸卯. 양간은 `(지지색인 − 장생색인) mod 12`, 음간은 `(장생색인 − 지지색인) mod 12`를 단계 색인으로 → 장생, 목욕, 관대, 건록, 제왕, 쇠, 병, 사, 묘, 절, 태, 양. 자리마다(있는 자리) 일간 기준.
- 배우자: 자리 = 일지(본기 십성·십이운성), 별 = 남성 `재성`, 여성 `관성` + presence. (궁 이름 PALACES 문구와 배우자 해석은 내용. B의 집필 지침은 "성별로 배우자를 정해 읽지 않는다"고 옮겨 읽는다 — 04와 함께 볼 것.)

## 7. 삼명통회 · 납음과 신살

B:classics.py:49-62, 174-185, 278-310.

- 60갑자 색인 `(6×천간색인 − 5×지지색인) mod 60`. 납음 = `NAYIN[색인 // 2]` (해중금, 노중화, 대림목, 노방토, 검봉금, 산두화, 간하수, 성두토, 백랍금, 양류목, 천중수, 옥상토, 벽력화, 송백목, 장류수, 사중금, 산하화, 평지목, 벽상토, 금박금, 복등화, 천하수, 대역토, 차천금, 상자목, 대계수, 사중토, 천상화, 석류목, 대해수). 자리마다.
- 공망: 일주 색인의 순(旬) 시작 `start = 색인 // 10 × 10`, 공망 지지 = BRANCHES[(start+10) mod 12], BRANCHES[(start+11) mod 12]. positions = 일지를 뺀 자리 중 그 지지인 칸.
- 신살(이 순서로 추가):
  1. 일간 기준, 원국 지지(일지 포함) 중 해당 지지가 있으면: 천을귀인 `甲戊庚→丑未, 乙己→子申, 丙丁→亥酉, 壬癸→巳卯, 辛→午寅`; 문창귀인 `甲巳 乙午 丙申 丁酉 戊申 己酉 庚亥 辛子 壬寅 癸卯`; 양인 `甲卯 丙午 戊午 庚酉 壬子`(음간 없음).
  2. 일지 기준, 이어서 연지 기준: 그 지지가 속한 삼합 무리 `申子辰 / 寅午戌 / 巳酉丑 / 亥卯未`의 (역마, 도화, 화개) = `寅酉辰 / 申卯戌 / 亥午丑 / 巳子未`. 기준 자리를 뺀 지지 칸 중 해당 지지가 있으면 추가. 단, **같은 이름·같은 positions**가 이미 있으면 건너뛴다(일지·연지 기준이 같은 칸을 가리킬 때 중복 제거).
  3. 일주가 庚辰·庚戌·壬辰·戊戌이면 괴강, 甲辰·乙未·丙戌·丁丑·戊辰·壬戌·癸丑이면 백호 (positions 빈 목록).
- 각 신살 {name, basis(일간 기준/일지 기준/연지 기준/일주 간지), positions}.

## 8. 합·충·형·파·해 (원국)

B:classics.py:64-77, 315-384.

| 종류 | 짝 |
|---|---|
| 천간합(→오행) | 甲己 토, 乙庚 금, 丙辛 수, 丁壬 목, 戊癸 화 |
| 천간충 | 甲庚, 乙辛, 丙壬, 丁癸 |
| 지지합(→오행) | 子丑 토, 寅亥 목, 卯戌 화, 辰酉 금, 巳申 수, 午未 화 |
| 지지충 | 子午, 丑未, 寅申, 卯酉, 辰戌, 巳亥 |
| 형 | 寅巳, 巳申, 寅申, 丑戌, 戌未, 丑未, 子卯 · 자형(같은 지지 둘) 辰午酉亥 |
| 파 | 子酉, 丑辰, 寅亥, 卯午, 巳申, 未戌 |
| 해 | 子未, 丑午, 寅巳, 卯辰, 申亥, 酉戌 |
| 삼합(가운데가 왕지) | 申子辰 수, 亥卯未 목, 寅午戌 화, 巳酉丑 금 |
| 방합 | 寅卯辰 목, 巳午未 화, 申酉戌 금, 亥子丑 수 |

- 목록 순서: (1) 천간 짝 i<j(자리 순, 일간 포함) → 합이면 `"{앞}{뒤}합"`, 충이면 `"…충"`(앞뒤는 STEMS 순서로 정렬한 한글 읽기). (2) 지지 짝 i<j → 종류를 **충, 합, 형, 해, 파** 순서로 모두 모은다; 같은 지지면 자형만. 이름 = BRANCHES 순으로 정렬한 두 읽기 + 첫 종류 + (나머지가 있으면 `"({·} 겸함)"`). element는 첫 종류가 합일 때만 합 오행. (3) 삼합 표 순서, 이어서 방합 표 순서로: 원국 지지에 무리 셋이 다 있으면 `삼합`/`방합`, 삼합 무리 중 둘만 있고 그 둘에 가운데 글자가 있으면 `반합`. 이름 = 있는 글자 읽기를 무리 순서로 이은 것 + 공백 + 종류, adjacent = true, positions = 그 글자가 있는 자리 전부.
- `adjacent` = 두 자리 색인 차가 1.

## 9. 세 렌즈 겹쳐 보기 (synthesis)

B:classics.py:562-585.

- `wanted`(키 순서 고정): `적천수 억부` = [용신 오행, 희신 오행]; `궁통보감 조후` = [1순위 천간의 오행]; `자평진전 격국` = 격의 helpers target마다 그 무리의 오행(십성 이름이면 그 십성의 무리) — 중복 제거, 순서 유지.
- 오행마다(목화토금수 순서) 그것을 찾는 렌즈 이름(`억부`, `조후`, `격국`, wanted 키 순서) 목록 → 정확히 2개면 `agree[오행]`, 3개면 `all_three`에 넣는다. `agree`의 키 순서는 목화토금수.
- `conflicts`(문구는 내용, 조건은 규칙): avoided = {기신 오행: 기신, 구신 오행: 구신}. 조후 1순위 오행이 avoided면 하나; 격국 wanted 오행 중 avoided이고 1순위 오행과 다른 것마다 하나.

## 10. 운(대운·세운·월운) 읽기 · `luck_lens`

B:classics.py:590-661. 운 기둥 하나(천간 S, 지지 B)를 원국과 렌즈로 읽는다. B의 대운·세운·월운 항목 모두에 같은 규칙으로 붙는다 (B:classics.py:682-693).

- 억부: S 오행의 역할, B **지지 오행**의 역할(3.4의 다섯 역할 중 하나). 하나라도 용신·희신이면 도움 쪽, 하나라도 기신·구신이면 부담 쪽.
- 조후: P = 1순위 천간의 오행, supporting = 보좌 천간들.
  - warm = S∈丙丁 또는 B∈巳午未; cold = S∈壬癸 또는 B∈亥子丑.
  - eases = (needs=warm 이고 warm) 또는 (needs=cool 이고 cold); worsens = (warm 필요 + cold) 또는 (cool 필요 + warm).
  - 도움 쪽 = P ∈ {S오행, B오행} 또는 eases 또는 (S ∈ supporting 이고 not worsens).
  - 부담 쪽 = (P를 누르는 오행) ∈ {S오행, B오행} 또는 worsens.
  - climate 문구(내용): 덥히는/식히는/찬 기운을 더하는/더운 기운을 더하는.
- 격국: gods = (S의 십성, B 본기의 십성). helpers의 target이 gods 중 하나의 십성 이름 또는 무리와 같으면 도움 쪽; breakers도 같은 방식으로 부담 쪽.
- 각 렌즈의 reading: 둘 다 → `엇갈림`, 도움만 → `도움`, 부담만 → `부담`, 아무것도 → `중립`.
- **toneKey**: net = (도움 개수) − (부담 개수) (세 reading 중).
  - net ≥ 2 → `support`; net = 1 → `lean_support`; net = −1 → `lean_burden`; net ≤ −2 → `burden`.
  - net = 0: 세 reading이 모두 중립이면 `even`, 아니면 `mixed`.
  - 한글 tone 문구(TONES, B:classics.py:143-147)는 내용이지만 B 문서들은 키로 다시 찾는다.
- 운과 원국의 관계 `relations`: S와 원국 각 천간(일간 포함)의 천간합·충, B와 원국 각 지지의 지지 관계(8절 이름 규칙), 그리고 B가 속한 삼합/방합 무리의 나머지 두 글자가 **둘 다** 원국에 있으면 `"{무리 읽기} 삼합|방합"` 완성(운에는 반합 없음).

### 10.1 대운 지도 (영상의 강, B:story.py:109-123)

- 대운 목록(`01`)에서 렌즈가 붙은 것 중 `start_age(세는나이) ≤ 90`인 것만, 원래 순서.
- `startYear` = transition_date 앞 4자리, `endYear` = end_date 앞 4자리.
- `when` (기준일 `today`, ISO 날짜 문자열 비교): end_date < today → `past`; 아니면 transition_date ≤ today → `now`; 아니면 `later`. `now`는 많아야 하나. 1936년 이전 출생(현재 대운이 90세 초과)이나 첫 대운이 아직 시작되지 않은 아이는 `now`가 없다(정답 데이터 660건). 주의: 이 `now`는 **지도(세는나이 90 이하)** 기준이다. 나이 제한이 없는 "지금 대운"(`current_decade`, 01 문서 13.4절)은 따로 있고 무료 요약(11b절)은 그쪽을 쓴다.

### 10.2 렌즈가 붙는 운 항목 전체 (B:classics.py:682-693, B:saju.py:640-675)

`luck_lens`는 아래 항목 모두에 같은 규칙으로 붙는다(간지가 올바른 것만, 같은 객체는 한 번).

| 항목 | 고르는 규칙 | 정답 |
|---|---|---|
| `decades` 11개 | 01 문서 13.3절 | `story.jsonl` `decades`(90세 이하만) |
| `current_decade`, `next_decade`, `new_decade` | 01 문서 13.4절(730일 규칙). 대운 목록의 같은 항목을 가리킨다 | `luck.jsonl` `currentDecade`, `nextDecade`, `newDecade` |
| `current_year`, `next_year` | 01 문서 14절 | `luck.jsonl` `annualOutlook`의 앞 두 항목과 같다 |
| `annual_outlook` | `{annualYear..+9} ∪ new_decade_years`, 해마다 7월 1일의 세운 간지 | `luck.jsonl` `annualOutlook` |
| `current_month`, `monthly_flow` 12개 | 01 문서 15절 | `luck.jsonl` `monthly` |

### 10.3 평가 문구와 핵심 어구 (B:classics.py:143-154, B server/classics/src/tables.rs:278)

toneKey ↔ 한글 평가 문구 `TONES`, 그리고 본문이 문구를 풀어 써도 알아보는 핵심 어구 `TONE_STEMS`. 문구 자체는 내용이지만 **키 ↔ 문구 ↔ 어구의 대응은 규칙**이다(무료 요약 11b절과 글 검사 03 W08이 이 표로 되찾는다).

| toneKey | TONES 문구 | TONE_STEMS 어구 |
|---|---|---|
| support | 도움이 겹치는 구간 | 도움이 겹 |
| lean_support | 도움 쪽으로 기운 구간 | 도움 쪽으로 |
| burden | 부담이 겹치는 구간 | 부담이 겹 |
| lean_burden | 부담 쪽으로 기운 구간 | 부담 쪽으로 |
| mixed | 평가가 엇갈리는 구간 | 평가가 엇갈 |
| even | 쏠림이 적은 구간 | 쏠림이 적 |

### 10.4 계산 대조표 `lens_values` (B:classics.py:711-784, B server/service/src/facts.rs:84-100) — 15문항 전용, 참고

15문항 글쓴이가 본문에 적은 계산값(`claims`: fact_id·field·value)을 대조하는 표다(검사 규칙은 03 W08). 새 제품이 claims 방식을 쓰면 이 구성을 따르고, 쓰지 않으면 이식하지 않는다. 골든 없음 — 값은 모두 `story.jsonl`의 같은 이름 필드에서 조립되므로 쓰게 되면 단위 테스트로 확인할 것.

- 공통 규칙: 목록은 `·`로 잇고(중복 제거, 순서 유지), 빈 목록은 `"없음"`이 되며 **값이 `"없음"`인 칸은 표에서 뺀다**.
- `center`: `label`(일간 라벨), `gan_element`(읽기+오행). 기둥마다(`year`·`month`·`day`·`time`): `gan_zhi_ko`, `stem_ten_god`, `branch_main_ten_god`.
- `skeleton`: `day_master`, `month_ten_god`, `stem_ten_gods`, `main_ten_gods`, `hidden_only`, `missing`, `spouse_star`, `spouse_palace_ten_god`, `stage_{자리}`(십이운성).
- `structure`: `name`, `mode`, `verdict`. `season`: `season`(season_label), `primary`(1순위 이름, 예: 병화), `supporting`.
- `force`: `verdict`, `side`, `deukryeong`(득령/실령), `deukji`(득지/실지), `deukse`(득세/실세), 다섯 역할 이름(용신·희신·기신·구신·한신 → 무리), `{역할}_오행`.
- `encyclopedia`: `stars`(신살 이름), `void`(공망 지지), `nayin_{자리}`. `relations`: `names`. `synthesis`: `agree`, `all_three`, `agree_{오행}`(그 오행을 찾는 렌즈 이름).
- `decade_map`(대운이 있을 때만): `_decade_groups` — 대운 중 `end_date ≥ reference_date`이고 `start_age ≤ 90`인 것만 보아, tone이 부담·부담 쪽이면 `burden`, 도움·도움 쪽이면 `support` 무리에 `"{시작 연도}~{끝 연도}년 {간지 읽기} 대운"`을 넣고 **무리마다 앞 3개**를 `burden_1..3`, `support_1..3`으로. (지난 대운과 90세 뒤 대운은 빠진다. 03 W07의 숫자 허용과 맞물린다.)
- 운 항목마다 `luck_lens_values`: `lens.force`, `lens.season`, `lens.structure`(각 reading), `lens.tone`(TONES 문구), 관계가 있으면 `lens.relations`(이름을 `·`로).

### 10.5 운의 합·충을 쉬운 말로 `plain_tie` (B server/service/src/report.rs:549-605) — 03 W09와 짝

글쓴이에게 주는 자료에는 합·충 **이름을 넣지 않고** 아래 규칙으로 바꾼 말을 넣는다(이름을 주면 본문이 그대로 옮겨 W09 위반이 된다). 입력은 `luck_lens`의 `relations` 항목 `{name, with, label}`이다(`with` = 원국 자리 `year|month|day|time`, 삼합·방합 완성이면 `chart`).

1. `with = chart`(삼합·방합 완성): `"타고난 사주의 두 글자와 모여 {오행} 기운을 이루는 관계"`. 오행은 label 끝 괄호 안의 글자.
2. 그 밖: 자리 말 = year `태어난 해`, month `태어난 달`, day `태어난 날`, time `태어난 시`(그 밖의 값은 `타고난 사주`) + `"의 글자와"`.
3. 종류 말: 이름의 **셋째 글자부터** 한 글자씩 보아 합 `묶이는`, 충 `부딪히는`, 형 `긴장하는`, 해 `서운함이 쌓이는`, 파 `어긋나는`(나머지 글자·괄호·공백은 무시). `자오충(형 겸함)`이면 [부딪히는, 긴장하는]. 하나도 없으면 `얽히는`.
4. 병합: 같은 자리 말이 나오면(같은 기둥과 천간 관계·지지 관계가 함께 있을 때) 종류 말을 중복 없이 한 줄로 합친다. 출력 = `"{자리 말} {종류 말을 ·로} 관계"`, 처음 나온 자리 순서.

골든: `luck.jsonl`의 `annualOutlook[].relations`, `monthly[].relations`가 입력(`{name, with}`)을 담고 있다. 출력 문장은 Rust에만 있어 골든 없음 — 위 네 규칙을 단위 테스트로 확인할 것(예: `[{name:"병신합", with:"month"}, {name:"자오충", with:"month"}]` → `["태어난 달의 글자와 묶이는·부딪히는 관계"]`).

## 11. 영상 스토리보드 `build_story`가 정하는 값

B:story.py:145-265. 자막·장면 길이·제목 문구는 내용(3단계에서 새로 설계, 이어받지 않음). 규칙 값만:

- `dayMaster` = {stem, stemKo(읽기), element}. 일간별 이미지 문구 `DAY_MASTER_IMAGES`는 내용.
- `season` = 2·4절 값 + `primaryPresent`, `primaryHidden`.
- `force` = {verdict, side, lean, useful {category, element}}.
- `structure` = {name, mode, verdict} (+ 옛 읽기/오늘 읽기 문구는 내용).
- `crossing` (B:story.py:163-185, 259-260):
  - avoided = {기신 오행, 구신 오행}.
  - `conflict` = 1순위 오행이 avoided면 `{lens: "조후", element}`; 아니면 격국 wanted 중 avoided인 첫 오행 `{lens: "격국", element}`; 아니면 null. **kind와 무관하게 항상 계산해 싣는다**(kind가 agree여도 conflict가 있을 수 있음).
  - `kind`: all_three가 있으면 `agree`; 아니면 conflict가 있으면 `conflict`; 아니면 agree의 첫 키가 있으면 `partial`; 아니면 `apart`. (정답 데이터: conflict 1466, agree 544, partial 339, apart 0 — apart는 단위 테스트로 따로 확인할 것.)
  - `agree` = all_three가 비어 있지 않으면 all_three, 아니면 agree의 키 목록(목화토금수 순서).
- `decades` = 10.1절.
- 맺음 문장은 내용이지만 조건은 규칙: 신강이면 "다듬고", 신약이면 "받치고"; needs별 역할 cool 식히는 / warm 덥히는 / null 기르는; 용신 오행 = 1순위 오행이면 한 번만 쓴다.

## 11b. 무료 요약의 선택 규칙 (AI 없음, 새 제품 ① 카드 층과 직결)

B server/service/src/summary.rs:1-6, 87-112, 173-268. 풀이를 만들자마자 **AI 없이** 보여 주는 요약이다. 글(기질 20개, 방향 15개)은 내용이라 이어받지 않고, **무엇으로 고르는가**만 규칙이다.

| 값 | 규칙 | 출처 |
|---|---|---|
| `strong` | `force.side ≠ "신약"`이면 true(신강 쪽 글). side가 없거나 다른 값이어도 true | summary.rs:259-262 |
| 기질 글 | 일간 읽기(갑~계) 10 × `strong` 2 = 20칸 중 하나 | summary.rs:11-84, 173-178 |
| `ToneGroup` | **지금 대운**(`current_decade`, 01 문서 13.4절 — 나이 제한 없음)의 평가 문구를 10.3절 표로 키로 되돌려: support·lean_support → `support`, burden·lean_burden → `burden`, 그 밖(mixed·even·모르는 문구) → `mixed`. **지금 대운이 없으면 `mixed`** | summary.rs:87-112, 189-195 |
| 방향 글 | 고민 종류(love·work·money·people·other) 5 × ToneGroup 3 = 15칸 중 하나. 방향 글은 고민에 답하지 않는다(답은 리포트 몫) | summary.rs:122-180 |
| 근거 문장 | `일간 {읽기}{오행}({천간}{오행 한자})` + (강약 판정이 있으면) `, 적천수 기준 {verdict}` + `, 태어난 달 {월지 읽기}{오행}({월지}{오행 한자})` + 목적격 조사 + ` 바탕으로 기질을 골랐고, ` + 지금 대운이 있으면 `지금 대운 {간지 읽기}({간지}) {시작 연도}~{끝 연도}년이 {평가 문구}이라 고민을 볼 방향을 골랐어요.`, 없으면 `지금 대운이 계산되지 않아 평가가 엇갈리는 흐름으로 보고 방향을 골랐어요.` (문구는 내용, 조립 순서와 조건은 규칙) | summary.rs:197-256 |
| 목적격 조사 | 괄호 풀이 `(漢字)`를 뗀 뒤(03 `plain`) 마지막 글자가 받침 있는 한글 음절이면 `을`, 아니면 `를`: `신강을`, `사화(巳火)를` | summary.rs:182-187 |
| `timeUnknown` | `time_known == false` | summary.rs:266 |
| 출력 키 순서 | temperament, direction, evidence, timeUnknown | summary.rs:263-267 |

- 글 자체의 제약(기질 150~250자, 방향 120~200자, 세 글 합계 400~700자, '요'로 끝남, 괄호 밖 한자·단정어 없음)은 03 문서 3장 S-B-REPORT.
- 정답: `luck.jsonl`의 `summaryPick {strong, toneGroup}`과 `currentDecade`. 90세 뒤에도 대운이 이어지는 사람은 `story.jsonl`의 지도에는 `now`가 없어도 `currentDecade`와 `toneGroup`은 있다(정답 2,349건 중 지도에 `now`가 없는 660건 가운데 377건이 그렇다. 나머지 283건은 지금 대운이 없어 `mixed`). 분포: support 978, mixed 795, burden 576. 시간 모름 + 절입일이라 `elementCountsEstimated`가 true인 것은 7건.

## 12. 엔진 A의 해석 규칙과 A↔B 비교

A의 `saju.py`는 B `saju.py`와 거의 같은 파일이다(B가 A에서 복사해 시작, B:engine/SOURCE.md). 규칙 단위로:

| 항목 | 규칙 | A | B | 권고 |
|---|---|---|---|---|
| day_master.polarity | 일간 색인 짝수 → 양, 홀수 → 음 | A:saju.py:598 | B:saju.py:678 | 같음 |
| day_master.label | `"{읽기}{오행} 일간"` | 같음 | 같음 | 규칙으로 옮김 |
| day_master.archetype | 일간별 10칸 표(개척하는 큰나무형 …) | A:95 | B:113 (같은 표) | 내용, 이어받지 않음 |
| day_master.hashtags | 일간별 표 | A:108 | B:126 | 내용, 이어받지 않음 |
| month_command | 월지, 월지 오행, 월지 본기 천간, 그 십성 (label 문구는 내용) | A:663 | B:750 | 같음. 정답 `monthCommand` |
| 추천일 5개 | 아래 12.1 | A:763-804 | B:859-901 | 알고리즘 동일. 정답 `specialDates` |
| space_profile | 일간 오행으로 `SPACE_DIRECTION_MAP` 한 칸 고르기 | A:683 | B:765 (+ "길한 방위 판정이 아님" 안내) | 고르는 규칙만 옮김, 표 문구는 내용. B 안내 유지 |
| organ_profile | A: 보이는 글자 수 0 또는 ≥3인 오행 → 장기 목록, 없으면 일간 오행 장기 | A:674-681 | B:761: 항상 빈 목록 + "장기·체질·질병을 판정하지 않음" | **충돌 → B**. 건강 판정은 하지 않는다(04) |
| shadow_profile.element_imbalances | 보이는 글자 수 0 또는 ≥3인 오행마다 한 줄 (조건 같음) | A:694 (결핍·과다 단정 문구) | B:779 (판정하지 않는 문구) | 조건만 옮김, 문구는 **B 쪽 태도**로 새로 씀 |
| shadow_profile.ten_god_shadows | (일간 제외 천간 십성 ∪ 모든 본기 십성) 중 TEN_GOD_TERMS 순서로 | A:704 (성향 단정) | B:789 (확인 질문) | 조건만 옮김, 문구는 B 태도 |
| interpretation_limits | A: "격국·조후·통근·합충 종합 판정 안 함, 용신·신강약 자동 확정 안 함" | A:754 | B:845: 다섯 고전 규칙으로 각각 계산해 나란히 보여 줌 | **충돌 → B** (이 문서 전체가 B 기준) |
| 월운 구간 | A: 매월 15일 표본, 절기 KST 보정 없음 | A:479 | B: 절입 시각으로 이어 감(UTC+9) | **B**. 계산은 `01` 소관 |
| 연주·월주 | A: lunar-python 그대로(UTC+8 절입) | A:537 | B: KST를 1시간 당겨 UTC+8 표와 비교 | **B**. `01` 소관. 절기 경계 출생은 월지가 달라져 계절·격국·강약이 모두 바뀜 |

A `analysis.py`의 결정적 규칙(이번 정답 데이터 밖, 리포트층 입력 필요):
- 관심 분야 분류 `focus_domain_for_request` (A:analysis.py:70-74, 142-147): 고민 문장에 career(이직·취업·직장·커리어·퇴사·직무·승진·사업) → relationship(연애·사랑·결혼·만남·소개팅·재회·이별) → money(돈·재물·투자·부업·금전·수입·지출) 순서로 키워드가 처음 맞는 분야, 없으면 general.
- 요약의 대표 십성 `leading_roles` (A:analysis.py:386-389): 모든 기둥의 천간 십성(일주는 `일간`)과 본기 십성을 세어 많은 순 3개(동점은 먼저 센 것). `일간`이라는 낱말도 그대로 세므로 **상위 3개에 `일간`이 들어갈 수 있다**. 같은 파일의 다른 함수 `_build_local_ten_god_section`(A:analysis.py:687-704)은 십성 10개만 세고(`일간` 제외) `(−개수, 이름)` 사전순으로 2개를 고른다 — 한 제품 안에서 두 집계가 달랐다. 새로 만들 때는 `일간`을 빼고 동점 규칙을 하나로 정할 것.
- A의 신뢰도 `confidence = "medium" if request.birth_time else "low"`(A:analysis.py:523)는 버그다. A 화면은 시간 모름이어도 `birth_time: "12:00"`을 함께 보내므로(A frontend/assets/js/input.js:20, 35) 늘 medium이 된다. 시간 모름 여부는 `birth_time_unknown`(= `timeKnown`)으로 판단할 것.
- 장·절 제목, 대체 답변 문구는 내용.

### 12.1 추천일 5개 (A:saju.py:173-199, 763-804 = B:saju.py:191-217, 859-901)

- 다섯 무리를 이 순서로: (비견, 겁재), (식신, 상관), (편재, 정재), (편관, 정관), (편인, 정인). 무리 이름표·행동 문구는 내용.
- `cursor = 기준일 + 4일`. 무리 i마다 `offset = 0..23`으로 `cursor + offset` 날짜의 일진 천간(그 날 00:00의 일주, `01`)을 일간 기준 십성으로 바꿔 무리에 들면 고른다. 고르면 `cursor = 그 날 + gaps[i]`, gaps = (13, 8, 13, 8, 8). 24일 안에 없으면 그 무리는 건너뛰고 cursor는 그대로.
- 천간은 10일 주기라 실제로는 언제나 5개가 나온다(정답 2349건 모두 5개). 길일·흉일로 부르지 않는다.

## 13. B 파이썬 ↔ Rust

- 해석층(`server/classics`): 규칙 차이 없음. 주의점만: (1) 부동소수 합산 순서(3.2절)는 Rust와 Python 3.11이 같다. (2) Rust `build_story`는 `start_age`가 실수이면 멈춘다(Python은 비교함) — 정상 입력에서는 차이 없음. (3) Rust는 highlights를 타입으로 받으므로 "번호가 정수" 거르기가 호출자 몫.
- 배역은 Rust에만 있다. 파이썬 참조 구현 `scripts/golden/cast_reference.py`가 줄 번호를 달아 옮겼다.

---

## 02b. 영상 배역 규칙 (Cast)

출처: `server/service/src/fable.rs` (워킹 트리), `report_fable.rs`, `report.rs`, `server/core/src/lib.rs`. 입력은 11절의 스토리(`build_story` 결과)다.

### b1. 표

- 일간 → 캐릭터 (fable.rs:17-28): 갑 큰 나무, 을 풀꽃, 병 해, 정 등불, 무 산, 기 밭, 경 쇳덩이, 신 보석, 임 큰 강, 계 이슬. 한글 읽기(stemKo)로 찾는다.
- 오행 낱말 (fable.rs:31): 목 나무, 화 불, 토 흙, 금 쇠, 수 물.
- 띠 (fable.rs:151-164, 子..亥): 쥐, 소, 호랑이, 토끼, 용, 뱀, 말, 양, 원숭이, 닭, 개, 돼지.
- 오행의 달 (fable.rs:166-172): 목 `2월 초~4월 초`, 화 `5월 초~7월 초`, 토 `1·4·7·10월 무렵(계절이 바뀌는 달)`, 금 `8월 초~10월 초`, 수 `11월 초~1월 초`.

### b2. `cast(story)` (fable.rs:241-294)

다음 중 하나라도 없으면 배역 없음(null): `dayMaster.stemKo`가 문자열이고 캐릭터 표에 있음, `dayMaster.element`가 오행, 만날 오행(아래), `season.season`이 비어 있지 않은 문자열.

| 필드 | 규칙 |
|---|---|
| stem, stemKo | dayMaster.stem(없으면 ""), dayMaster.stemKo |
| character | b1 표 |
| element | 일간 오행 me |
| season, seasonLabel | story.season.season, story.season.label(없으면 "") |
| companions | [me, me를 낳는 오행] (비겁·인성) |
| burden | me를 누르는 오행 (관성) |
| meeting | `crossing.agree`의 **첫 원소**가 오행이면 그것, 아니면(빈 목록·오행 아님) `force.useful.element`. 둘 다 아니면 배역 없음 |
| hardship | toneKey ∈ {burden, lean_burden} 이고 when ∈ {past, now}인 첫 대운; 없으면 toneKey만 맞는 첫 대운; 없으면 null |
| peace | toneKey ∈ {support, lean_support} 이고 when ∈ {now, later}인 첫 대운; 없으면 toneKey만 맞는 첫 대운; 없으면 null |
| now | when = now인 첫 대운, 없으면 null |
| helper | b3. 첫 대운이 없으면 null |

- 대운 값은 `{ganZhiKo, startYear, endYear, startAge, endAge}` 순서. 고른 대운에 ganZhiKo가 비었거나 숫자가 정수가 아니면 다음 후보로 넘어가지 않고 null (Decade::from_story, fable.rs:88-96).
- 출력 키 순서 (fable.rs:203-216): stem, stemKo, character, element, season, seasonLabel, companions, burden, meeting, hardship, peace, now, helper, (windows — 비어 있지 않을 때만, 맨 끝).

### b3. 도우미 `Helper::new(element, birth_year)` (fable.rs:176-194, 273-277)

- `birth_year` = 첫 대운의 `startYear − startAge + 1` (세는나이 역산). 정답 2349건 모두 양력 출생 연도와 같았다.
- zodiac = 지지 색인 0..11 중 지지 오행이 element인 것의 띠(子부터 순서). 예: 수 → [쥐, 돼지], 토 → [소, 용, 양, 개].
- years = `birth_year − 12 ..= birth_year + 12` 중 `(year − 4) mod 12`의 지지 오행이 element인 해(오름차순). **해는 양력 연도 숫자로만 센다** — Rust 주석은 "해는 입춘에 시작"이라 하지만 코드는 입춘을 보지 않는다(아래 "사람이 정할 것" 1).
- months = b1 오행의 달.

### b4. 리포트 영상의 세 문 `windows` (report.rs:54, 264-319; report_fable.rs:281-290)

- 기준일의 월운(`01`의 절기 구간) 앞에서부터, 시작·끝 절입 날짜가 있고 렌즈가 붙은 항목 3개의 **시작 절기 이름**.
- 경계 동작(report.rs:264-319, 참조 구현도 이대로): 날짜는 **`YYYY-MM-DD`(하이픈) 형식만** 인정한다 — `20261107`이나 문자열이 아닌 값이면 그 항목을 건너뛴다. 렌즈가 객체가 아니면 건너뛴다. 절기 이름이 문자열이 아니면 빈 문자열 `""`로 둔다(Python의 `str(None)`처럼 `"None"`이 되면 안 됨).
- 저장된 항목에서 3개를 못 채우면 저장분을 버리고 **기준일(`reference_date`)로 월운 3개를 다시 계산해 렌즈를 붙인 뒤** 같은 조건으로 거른다(이때는 3개 미만일 수 있다). `reference_date`가 `YYYY-MM-DD`가 아니거나 `classics`·`pillars`가 없으면 빈 목록. 엔진이 만든 프로필은 늘 12개가 저장돼 있어 정답 데이터에서는 이 경로를 타지 않는다.
- 리포트를 쓰는 날로 다시 계산한다(`refresh_windows`, report.rs:1949). 기준일 2026-11-28 → `[입동, 대설, 소한]`.
- 리포트 배역 = `cast` + `windows`(끝에 추가). 열다섯 문항 영상의 배역에는 windows가 없다.

### b5. 함께 쓰는 작은 규칙

- `particle(word, 받침있음, 받침없음)` (fable.rs:229-235): 마지막 글자가 한글 음절이고 `(코드−0xAC00) mod 28 ≠ 0`이면 앞의 것. 빈 문자열·한글이 아닌 끝 글자는 받침 없음으로 본다.
- 파이썬 스토리보드의 `particle` (B:story.py:55-66)은 한 가지가 더 있다: 붙일 조사가 **`으로`/`로`** 일 때는 받침이 없거나 **ㄹ받침(종성 번호 8)** 이면 `로`, 그 밖의 받침이면 `으로`(`물로`, `불로`, `나무로`, `책임으로`). 다른 조사(을/를, 이/가, 과/와)는 위와 같다. Rust `fable.rs`의 `particle`에는 이 예외가 없으므로 `으로/로`를 붙일 일이 있으면 story.py 규칙을 쓴다. (story.py 쪽은 낱말 끝 공백을 떼고 본다 — B:story.py:51-55.) 골든 없음(자막 문구는 내용이라 정답에 넣지 않았다) — 단위 테스트로 확인: `("물","으로","로") → 물로`, `("책임","으로","로") → 책임으로`, `("나무","으로","로") → 나무로`.
- `allowed_years` (fable.rs:343-365, 글쓰기 검사는 03): hardship·peace·now의 startYear·endYear + 기준 연도 + 재료(JSON 문자열)에서 숫자 묶음 중 **ASCII 숫자 정확히 4글자**이고 1900–2199인 것. 정렬된 집합.
  - 기준 연도 = `referenceDate`의 **앞 4바이트**를 부호 있는 정수로 읽은 값. 4바이트보다 짧거나(`"202"`) ASCII 숫자가 아니면(전각 `"２０２６…"`) 기준 연도 없음. Rust `parse::<i32>`처럼 앞 4바이트에 부호를 허용한다: `"+2026-11-28"` → 202(`portEdges` 사례). TS 구현은 `src/interpretation/cast/allowed-years.ts`.
  - 재료의 전각 숫자 묶음(`２０２５`)은 연도가 아니다(Rust는 바이트 길이 4와 ASCII 파싱을 요구). JS의 `\d`는 ASCII뿐이라 `/\d+/g`로 찾고 길이 4를 보면 같은 결과다.
  - 참조 구현의 이전 판은 이 둘을 느슨하게 받았다(리뷰 M3). 지금은 Rust와 같고 `cast-rust-cases.json`의 `portEdges`가 확인한다.
- 고민 종류별 장면 (report_fable.rs:22-43): love facing, work workbench, money scales, people companions, other pond; 장면 순서 birth, nature, letter, doors, crossroads, {종류 장면}, ritual. 열다섯 문항 영상은 birth, nature, companions, hardship, meeting, crossroads, meadow, ritual (fable.rs:34-43). 장면 구성은 3단계에서 새로 설계하므로 참고용.

---

## 정답 데이터 형식

`scripts/golden/gen_story.py`가 입력 2,350건을 기준일 2026-11-28로 돌린다(Python 3.11, 엔진 B를 읽기 전용으로 import, 같은 입력이면 같은 바이트).

- `story.jsonl` 한 줄 = `{id, referenceDate, timeKnown, scope, dayMaster{stem,stemKo,element,polarity,label}, monthCommand, season{label,season,weather,needs,primaryStem,primaryElement,primaryPresent,primaryHidden,primaryPresence,supporting,warmers,coolers}, force{side,verdict,ratio,byCategory,lean,deukryeong,deukji,deukse,cause,useful,roles,yongsinPresence,roots,elementRank,absentElements,flow,review}, structure{name,rule,mode,revealed,verdict,helpers[{target,visible,presence}],breakers,notes}, skeleton, encyclopedia, relations, synthesis{wanted,agree,allThree}, crossing{kind,agree,conflict}, decades[{ganZhi,ganZhiKo,startYear,endYear,startAge,endAge,transitionDate,endDate,readings{force,season,structure},roles,climate,relations,toneKey,when}], specialDates[{group,date,ganZhi,tenGod}]}`.
- `cast.jsonl` 한 줄 = `{id, cast (b2 출력 또는 null), windows}`.
- `luck.jsonl` 한 줄 = `{id, elementCountsEstimated, uncertainPillars, currentDecade, nextDecade, newDecade, newDecadeYears, annualYear, annualOutlook[], monthly[], summaryPick{strong, toneGroup}}`.
  - `currentDecade`·`nextDecade`·`newDecade` = `{ganZhi, transitionDate, endDate, startAge, toneKey}` 또는 null (01 문서 13.4절).
  - `annualOutlook[]` = `{year, ganZhi, readings{force,season,structure}, roles[천간 역할, 지지 역할], climate, relations[{name, with}], toneKey}` — 10~20개(10.2절).
  - `monthly[]` = `{start(시작 절기 이름), startDate, ganZhi, readings, roles, climate, relations, toneKey}` — 12개. 앞 3개의 `start`가 `cast.jsonl`의 `windows`와 같다.
  - 이 파일로 세운·월운의 `luck_lens`(10절), 새 대운 730일 규칙, 무료 요약 선택(11b절)을 직접 대조한다.
- 엔진이 거부한 입력은 세 파일 모두 `{id, error}`.
- `cast-rust-cases.json` = Rust 단위 테스트 기대값을 손으로 옮긴 것(배역 6건, 조사 3건, 허용 연도 3건, 장면 2건, 절기 구간 7건). 여기에 Rust 소스를 읽어 정한 경계 사례 `portEdges`(허용 연도 3건, 절기 구간 2건 — Rust 테스트가 아니라 added)를 더했다. 생성기가 먼저 이것을 모두 검사(88개)하고 실패하면 멈춘다. 스크립트 글 검사 테스트는 03/04 소관이라 옮기지 않았다(파일의 `notTranscribed`).

## 사람이 정할 것

1. **도우미 해의 경계**: Rust 주석(입춘 기준)과 코드(양력 연도 숫자)가 다르다. 정답은 코드를 따랐다. 1월~입춘 전 태어난 사람의 "같은 띠" 판단이 달라진다.
2. **조후 보좌 글자 판본**: 1순위 120칸은 대조됐지만 보좌 글자는 판본 차이가 있다. 보좌는 운의 조후 판정(10절)에 쓰이므로 판본을 확정할지 정해야 한다.
3. **부동소수 동등성**: 강약 비율은 경계값(0.25/0.45/0.5/0.55/0.75/0.8)과 `≥`로 비교한다. 정답 데이터에서 ratio가 정확히 0.5인 것이 4건(r0092, r0202, r1115, r1509 → 신강), **0.49999999999999994인 것이 1건(r1273 → 신약)** 있다. r1273은 산술상 0.5인데 부동소수 오차로 신약이 됐다. TS(IEEE double)가 3.1절 순서대로 왼쪽부터 더하면 같은 값이 나오므로 정답과 맞출 수 있다. 다만 정수 연산(무게 ×10)으로 바꿔 오차를 없앨지는 정해야 한다 — 바꾸면 r1273이 정답과 달라진다.
4. `crossing.conflict`가 kind = agree에서도 실리는 점, `apart`가 정답에 한 건도 없는 점 — 그대로 둘지.
5. 배우자 별을 성별로 정하는 규칙(6절)을 새 서비스에서 쓸지(04 안전 규칙과 함께).
