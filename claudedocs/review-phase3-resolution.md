# 3단계 콘텐츠 설계 리뷰 처리 결과

- 리뷰: `claudedocs/review-phase3-content-gemini.md` (H1~H7, M1~M6, L1~L3)
- 반영 대상: `docs/content/design.md`(전면 개정), `apps/web/lib/{facts,words,temperament,cards,storyboard,book-plan,concern,notices}.ts`, `apps/web/components/reading/{card-view,storyboard-view,book-plan-view}.tsx`, `apps/web/app/design/content/page.tsx`, `apps/web/test/{cards,storyboard}.test.ts`, `apps/web/test/content-helpers.ts`
- 판정: **반영** = 리뷰 제안대로 / **부분** = 사실 확인 후 일부 다르게 또는 일부만 / **기각** = 사실과 다르거나 적용하지 않음
- 근거 수치: 정답 입력 2,350건 중 거절된 r1163을 뺀 2,349건, 기준일 2026-11-28, `computeReading`(P5 보정 포함)으로 직접 센 값.

## 판정표

| # | 리뷰 주장 확인 (엔진 근거) | 판정 | 바꾼 것 |
|---|---|---|---|
| H1 | 입력 표에 성인 확인이 없음 — 맞음(04 1.2 `adult`). `currentDecade === null`은 첫 대운 전과 열한 번째 대운이 끝난 뒤 두 경우 — 맞음(`decades.ts:59`, 첫 대운 전 80건 / 끝난 뒤 203건). 성인 확인이 있으면 첫 대운 전은 서비스에서 나오지 않는다(대운 시작은 열 살 안쪽) | 반영 | 입력 표에 성인 확인(만 18세, 한국 날짜, 범위 검사를 앞에). `nowDecade()`가 now/first/after로 나누고, 카드 4는 after에서 연도를 쓰지 않음. 카드는 항상 5장(`CARD_COUNT`, 테스트) |
| H2 | `DecadeRef`·`LuckRow`·`monthCommand.branch`는 한자만 — 맞음(`luck.ts:31`, `story.ts:42`). `nextDecade` null 분기 없음 — 맞음 | 반영 | 설계 2장에 칸별 한글 읽기 경로 표. 대운 한글은 `chart.luck.decades`를 `startDate === transitionDate`로 찾음(`decadeFacts`), 월운은 `chart.monthly[i].ganzhiKo`. 카드 4 "이번 열 해가 계산된 마지막 큰 흐름이에요." 나이는 세는나이라 카드에서 빼고 연도·'YYYY년 M월'로 고정 |
| H3 | 그래프(`elementCounts`, 겉 글자)와 문장(`force.elementRank`·`absentElements`, 지장간 가중 `strength.ts:116,147`)이 다른 기준 — 맞음. 겉엔 없고 속에 있는 오행이 1,348건. 반대(겉에 있는데 `absentElements`)는 0건이라 세 갈래 나눔이 빠짐없다 | 반영 | `surfaceElements()`로 그래프·문장 모두 겉 기준. 최다 동률(2개 "나무와 불이 많아요", 3개 이상 "…비슷하게 많아요"), 여럿 빔, "겉엔 없지만 속(지장간)에 있어요", `elementCountsEstimated` 안내 |
| H4 | 카드 3(`force.useful`)과 영상(`cast.meeting` = `crossing.agree[0]` 먼저, `cast.ts:80`)이 다름 — 맞음, **1,387건(59%)**이 다르다. verdict 6단계를 side 2단계로 뭉갬 — 맞음. `force.review` 미사용 — 맞음(94건에 값) | 반영 | `goodElement()` = cast.meeting 규칙, 카드 3·영상 만나는 기운·도움 카드·`/design` 시안이 같은 값(테스트로 고정). conflict·apart면 보조 기운 한 줄. 중화 근처는 "안팎의 힘이 비교적 고른 편이에요". `force.review`는 5·8장 재료 |
| H5-1 | `helper.months`에 월 숫자가 있어 자막 W07과 충돌 — 맞음(`helper.ts:6`) | 반영 | `HelpCard`로 분리해 화면이 겹쳐 그림. AI 재료에는 띠와 계절 이름만. 테스트: 재료의 숫자는 네 자리 자막 허용 연도뿐, `helper.months` 문자열 없음 |
| H5-2 | 90세 넘으면 `cast.now`가 null — 맞음(지도는 `startAge ≤ 90`, `decades.ts:26`, 660건). 그러나 제안한 `decades.at(-1)`은 **지난 대운을 '지금'으로 부르게 된다**. 그중 377건은 나이 제한 없는 `luck.currentDecade`가 있다 | 부분 | 갈림길 장면은 `luck.currentDecade`(없으면 첫 대운, 둘 다 없으면 연도 없는 '긴 흐름을 지나온 시기' 문구). 마지막 대운을 쓰는 안은 기각 |
| H5-3 | `buildCast`가 windows를 안 채움 — 사실이나, 초안은 `buildCastRow().windows`를 썼으므로 버그는 아니었다. 3개 미만 처리 누락은 맞음 | 부분 | 출처를 `luck.monthly.slice(0,3)`로 명시(`windowFacts`). 2개면 6초, 1개면 5초, 0개면 장면 생략. 정답 입력은 모두 3개 |
| H5-4 | 공유 영상 프라이버시·W14 누락 — 맞음(04 1.3, 03 W14) | 반영 | `concernRule`: 이름·회사·숫자 금지(prompt), 고민 숫자는 자막 허용 숫자가 아님(기계), W14 자막에도 hard |
| H6-1 | 본문 허용 숫자에 6·7장 값이 없음 — 맞음(03 W07 본문 허용 집합) | 반영 | `CallPlan.allowedNumbers`를 호출별로 계산(공통 + 6장 대운 연도·세는나이 + 7장 열 해 연도). 테스트: 6장 대운 값과 7장 전환 해가 해당 호출 집합에 있음 |
| H6-2 | `CastDecade`에 렌즈 값이 없음 — 맞음. `peace`는 미래까지, `hardship`도 과거·지금에 없으면 아무 대운이나 찾음(`cast.ts:116-117`) → '지금까지'는 틀린 말 — 맞음 | 반영 | 6장은 `story.decades`의 StoryDecade 전체. 형태 4가지(both 2,141 / hardship-only 3 / peace-only 204 / neither 1), 한쪽·없음은 하한 600 + 지금 대운 대비, 비는 쪽 문장에서 '지금까지' 제거(테스트) |
| H6-3 | `newDecade` null 가능, 지금 대운과 같을 수 있음 — 맞음(`decades.ts:62`, 같음 531건, 없음 203건). 10년 나열은 W11 위험 | 반영 | 7장 형태 fresh/next/remaining, `annualOutlook`를 `year`로 조인, "기조 + 전환이 큰 해 3~4개 + 초·중·후반 챙길 것"(규칙은 설계 5.5) |
| H6-4 | 8장 W10 충돌, `crossing.conflict`·`encyclopedia` 재료 누락 — 맞음 | 반영 | 8장 재료에 synthesis·crossing.kind·conflict·encyclopedia·review, 지침 "문단 하나에 고전 하나나 둘" |
| H7-1 | 카드 1이 6가지 첫 문장, 11b의 20·15 선택 규칙 미사용 — 맞음(02 11b, `summaryPick`) | 반영 | `lib/temperament.ts` 기질 20개(일간 × strong), 방향 15개(종류 × toneGroup, 큰 글씨 + 한 문장). 고민 종류가 있으면 카드 3이 '고민의 방향' |
| H7-2 | 고민 입력의 즉시 보상 없음 — 맞음 | 반영 | 카드 3 방향(AI 없음), 숏폼 첫 장면에 고민 종류 한 줄 |
| H7-3 | 첫 17초 훅 없음, 7초에 120자 — 맞음 | 반영 | 첫 장면(3초, 1줄 ≤22자) = 캐릭터 + 고민 종류 또는 지금 열 해 한 줄. 고민 장면은 무거운 짐 바로 뒤(4번째). 자막 1~2줄, 줄당 12~22자, 장면 ≤44자. 장면 8개 53.5초 |
| H7-4 | 고민 없음 3장의 기준이 '고민과 겹치는 흐름' 그대로 — 맞음 | 반영 | `focusAxes()`: 올해 세운 십신 축을 원국 무게 순으로 1~2개 → 3장 초점. 권유 "고민을 적으면 1장과 4장을 더해 다시 써요." |
| H7-5 | 카드 5 행동 배지 | 반영 | `TONE_BADGES` 여섯 개(확신하는 말 없음) |
| M1 | 카드 전에 AI 동의를 받음, 부분 입력 미정 — 맞음(04 3장: 카드는 키 없이도 동작) | 반영 | 동의는 영상·책을 처음 누를 때. 세 상태(없음/종류만/종류+글) 정의, 1~9자는 오류·빈 글은 종류만. 제안: 카드 계산을 브라우저에서(saju-core는 순수 TS) → 생년월일은 영상·책 요청 때만 기기를 떠남(확인 필요) |
| M2 | P5 안내가 서머타임 하나뿐 — 맞음 | 부분 | `lib/notices.ts` 8종(서머타임·127.5°·지방평균시·건너뛴 시각·두 번 있던 시각·날짜 이동·시간 모름·절입일). **지방평균시 끄기는 엔진(`toKoreanStandardTime`)에 옵션이 없어** 화면 자리만 두고 6단계로 넘김(saju-core 수정 금지 범위) |
| M3 | 1·4장 안전 고지·T9·T12·W17-12, other 스키마 — 맞음 | 반영 | `SAFETY_NOTES`·`safetyNotesFor()`(돈은 항상, 건강·법률·통제폭력은 글의 낱말로), 장별 `guide`. 장 id enum은 호출마다 그 호출의 장으로 만든다(other 별도 계약 불필요) |
| M4 | 호출 불균형, Q3·Q4 칸 없음, W03 순서 미정, 근거 칸에 월운·세운 없음 — 맞음 | 반영 | 기본편: 글 있음 (서두·1)/(2·3·4), 종류만 (서두·2)/(3·4), 없음 한 번. 심화편 (5·6)/(7·8·9)를 7·9장 축소로 2,000~2,600 / 2,000~2,800에 맞춤. 장별 JSON 칸(choice·doOne·stopCondition·flipCondition·doNot 등) + `evidenceIds` enum. W03 용어 목록·W11 행동 칸을 호출 순서대로 넘김. 근거 칸에 세운·월운 |
| M5 | 층 사이 반복 기준 없음 — 맞음(03 W11 마지막 줄) | 반영 | 설계 6장 층별 역할표 + 검사 범위. 코드: 고단한 대운이 갈림길 대운과 같으면 짐 장면에서 연도를 빼고 "지금 열 해" |
| M6 | 60초 초과 위험, TTS·예산·부분 실패·보관 미정 | 부분 | 지금 정함: ≤60초(목표 58, 현재 53.5), TTS 없음, 음악 매핑, 부분 실패 UX, 04 보관 규칙 연결, `specialDates` 미사용. **예산 값(리뷰 제안 2/4/4)은 4단계 비용 보고 뒤로 명시적으로 넘김** |
| L1 | 명사형 배지와 해요체 혼재, `monthly[0]`은 이미 시작된 절기 — 맞음(`Chart.monthly` "기준일이 든 달부터") | 반영 | 카드 칸 구분(큰 글씨·본문·배지·안내·근거), 카드 5 제목 "이번 절기부터 세 달" + 날짜 |
| L2 | 득령·득지·득세 가독성, 서두 하한, 형·파·해 — 맞음 | 부분 | 근거 줄 "계절의 힘·내 자리의 뿌리·주변의 힘", 서두 하한 250, 근거 칸 형·파·해는 접기. 원국표 한자 병기는 P2와 맞물려 **사용자 확인**으로 남김 |
| L3 | 심화편 훅 부족 | 반영 | `deepTeaser`: 고단한(없으면 평안한) 시절 + 새 열 해를 계산값으로 한 줄. 같은 대운이면 한 번만 |

기각한 것: H5-2의 "마지막 대운으로 대체" 제안만(위 이유). 나머지는 모두 반영 또는 부분 반영.

## 검사 (apps/web)

- `test/cards.test.ts` 18개: 템플릿 20·15개 규칙 검사, 정답 2,349건 × 고민 상태 11가지(없음 + 종류 5 × 글 있음/종류만)마다 카드 5장·키 순서·한자 0자·lexicon 금지 패턴(`certain`·`offLimitsRecommended`·`unsafeRecommended`·`formalEnding`)·점수 표기·받침 조사·'요.' 끝맺음·카드 3 좋은 기운 = `cast.meeting`. 카드 1 기질 선택, 카드 2 겉 기준(최다·빔·속에 있음·추정), 카드 3 verdict, 카드 4 first/now/after(세 경우 모두 정답에 있음), 카드 5 배지, 계산 안내.
- `test/storyboard.test.ts` 25개: 같은 2,349 × 11에서 ≤60초(≤58), 첫 장면 훅(3초, 1줄 ≤22자), 고민 장면은 짐 바로 뒤, 세 문 = 절기 수, 자막 계획 제약, 재료 숫자 ⊂ 자막 허용 연도, 도움 카드 달 미포함, 만나는 기운 = 카드 3 = 도움 카드. 자막 허용 연도 구성. 책: 고민 상태별 기본편 합계, 6장 형태별 심화편 합계, 호출 수·고민 글 전송, 돈 안전 문장, 6장 StoryDecade·허용 숫자·'지금까지' 없음, 7장 열 해 조인·전환 해 3~4개·구간·심화 한 줄.
- 실행: 저장소 루트 `pnpm lint`·`pnpm typecheck`·`pnpm test`(전체 202개, web 48개, web 약 13초)·`pnpm build` 모두 통과. `/design/content` 네 가지 쿼리와 `/design` 200 확인.
