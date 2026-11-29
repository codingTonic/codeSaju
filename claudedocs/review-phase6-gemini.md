# 6단계 종합 점검 리뷰 (Gemini)

작성일: 2026-11-29 · 리뷰어: gemini (독립 점검)  
대상 저장소: `/Users/codetonic/Documents/paseo/paseoSaju`

---

## 1. 한 줄 총평

**계산·규칙·보안·복구 아키텍처는 배포 직전 수준으로 매우 탄탄하지만, 2030 사용자가 첫눈에 공유하고 돈을 낼 이유(시각 매력·바이럴 고리·‘위/아래 글자’ 없는 자연스러운 책 문장·배포 분리 대응)를 한 번 더 다듬어야 제품으로서 완성된다.**

---

## 2. 영역별 발견

### 1) UI/UX

- **[높음] 카드 1과 공유 PNG에 캐릭터 그림이 빠져 첫인상·공유 욕구가 크게 떨어짐**
  - **근거**: `claudedocs/review-assets/m-03-result-card1.png`, `d-02-result-cards.png`, `apps/web/components/reading/card-view.tsx:19-69`, `apps/web/lib/client/card-image.ts:105-239`.
  - `packages/video/out/stills/characters.png`에 완성도 높은 10종 일간 캐릭터가 이미 있는데, 정작 첫 결과인 카드 1(‘풀꽃’)은 글 몇 줄 아래로 어두운 여백이 절반 가까이 비어 있다. 저장되는 4:5 PNG(`card-image.ts`)도 텍스트와 오행 막대만 그리며 하단 서명이 `"사주 카드"`뿐이다.
  - **제안**: 10종 캐릭터 SVG를 공용 모듈로 분리해 카드 1 화면과 저장 PNG에 배치하고, 5장 카드를 모바일에서 세로 나열(`grid gap-6`) 대신 가로 스와이프 덱(또는 상단 `카드 · 영상 · 책` 점프 탭)으로 압축해 영상·책 버튼이 첫 화면 흐름 안에 드러나게 개선한다.

- **[높음] “장마다 차례로 나와요 / 다 쓴 장부터 바로 보여 드려요” UX 약속과 실제 동작 불일치**
  - **근거**: `apps/web/app/page.tsx:21`, `apps/web/components/result/book-panel.tsx:72`, `apps/worker/src/jobs/reading-book.ts:85-105`, `packages/writer/src/generate/book.ts:701-787`.
  - 랜딩과 책 패널은 `"기본편을 쓰는 중이에요. 다 쓴 장부터 바로 보여 드려요"`라고 안내하지만, `writeBookBasic`·`writeBookDeep`은 한 편의 모든 호출(2호출, 실측 50~90초)이 끝난 뒤에야 반환하며 `runReadingBook`도 마지막에 `patchReading`을 한 번만 호출한다. 사용자는 1분 이상 빈 화면에서 기다려야 한다.
  - **제안**: `writePart`에 `onCallComplete` 콜백을 두어 1호출(서두·1장)이 통과하는 즉시 `patchReading`으로 DB에 반영해 15~20초 안에 첫 장부터 읽을 수 있게 한다.

- **[중간] 동의 시트 문구가 영상 정책(P11)과 모순되고, 영상·책 공통 동의 범위가 불분명함**
  - **근거**: `claudedocs/review-assets/d-01-consent.png`, `apps/web/components/result/consent-sheet.tsx:86-88, 108-111` vs `apps/web/components/start/reading-form.tsx:345`, `apps/web/components/result/video-panel.tsx:82`.
  - 입력 화면과 영상 패널은 `"고민 글은 영상에 넣지 않아요"`라고 적었으나, 영상을 눌러 띄운 동의 시트는 `"AI에 보내는 것: 계산 결과(쉬운 말로 바꾼 것), 별명, 적어 준 고민"`, `"고민을 AI에 보내 영상의 글을 쓰는 데 동의해요"`라고 표시한다. 또한 한 번 동의해 `session`이 생기면 이후 책 요청 때는 재동의를 받지 않는데, 시트에는 영상·책 공통 동의임이 드러나지 않는다.
  - **제안**: 영상 요청 시에는 `"고민 글은 영상 AI에는 보내지 않고, 나중에 ‘책으로 읽기’를 누를 때만 책 AI에 보내요"`처럼 실제 데이터 흐름과 정확히 일치시키고, 한 번 동의로 이 풀이의 영상·책에 함께 적용됨을 명시한다.

- **[중간] `design.md`의 근거 칸·고민 추가 권유·보정 끄기가 화면에 축소되거나 누락됨**
  - **근거**: `apps/web/components/result/book-panel.tsx:167-224`, `apps/web/lib/client/reading-model.ts:34-43`, `packages/content/src/book-plan.ts:614-616`, `packages/content/src/notices.ts:53`, `apps/web/components/result/notice-list.tsx`.
  - ① `design.md` §5.8은 원국표·오행 분포·대운 목록과 장별 `evidenceIds` 연결을 설계했으나, 현재 화면은 책 맨 아래 `<details>`에 평문 8줄만 두고 `evidenceIds`를 쓰지 않는다.
  - ② `buildBookPlan`이 만든 `offers`(고민 미입력/종류만 입력 시 1·4장 추가 권유)가 `BookPanel`에 렌더링되지 않는다.
  - ③ `notices.ts`의 LMT `toggle: "이 보정 끄기"`도 `NoticeList`가 표시하지 않는다.
  - **제안**: 최소한 `offers`(고민 추가 버튼→`/start` 이동)와 원국 4기둥·대운 요약 표는 책 하단 근거 칸에 반영하고, 장별 `evidenceIds`를 근거 항목 강조/앵커로 연결한다.

- **[낮음] 입력 폼 키 입력마다 전체 만세력 재계산·오류 문구 말투 혼용·랜딩 캡처 이상 확인 필요**
  - **근거**: `apps/web/components/start/reading-form.tsx:90`, `packages/contract/src/input.ts:13, 18, 24`, `claudedocs/review-assets/m-01-landing.png`.
  - ① `useMemo(() => checkForm(form, koreanToday()), [form])`가 고민 글 한 글자 입력할 때마다 `validateReading` → `computeChart` 전체를 실행한다. 생년월일·시각·달력이 바뀔 때만 계산을 검증하도록 분리하는 편이 가볍다.
  - ② `input.ts`의 오류 문구가 `"…사이여야 합니다."` / `"…사용할 수 있습니다."`(합니다체)와 `"만 18세 이상만 이용할 수 있어요."`(해요체)로 섞여 있다.
  - ③ `m-01-landing.png`에서 헤더와 히어로가 세 번 반복돼 찍혔다. 코드상(`apps/web/app/page.tsx`) 단순 `min-h-dvh` 레이아웃이라 캡처 스크립트 이슈로 보이나, 모바일 사파리·크롬 실기기에서 스크롤 중복 렌더링이 없는지 확인이 필요하다.

---

### 2) 콘텐츠 품질

- **[높음] 명리 용어 대체 표현(‘위 글자·아래 글자·위아래의 기운’)이 사주 초보자에게 암호처럼 읽힘**
  - **근거**: `packages/content/src/plain.ts:152` (`위 글자는 …, 아래 글자는 …`), `claudedocs/review-assets/sample-output.md:29, 33, 48, 50, 63, 65, 67, 76`.
  - 실제 Gemini 기본편 견본에 `"위아래의 기운이 서로 엇갈리며"`, `"위 글자의 강한 보탬 덕분에"`, `"아래 글자가 든든한 보탬으로 돌아서고"`, `"위 글자의 짐이 무겁게 느껴질 수 있으니"`가 10회 가까이 나온다. 천간(겉으로 드러나는 생각·흐름)과 지지(현실 생활의 바탕)를 모르는 2030 독자에게 ‘위 글자/아래 글자’는 뜻이 잡히지 않는다.
  - **제안**: `plain.ts:152`의 재료를 `"겉으로 드러나는 기운(천간)은 …, 생활 바탕을 이루는 기운(지지)은 …"`처럼 생활 뜻으로 바꿔 넘기고, 본문 프롬프트에도 ‘위 글자·아래 글자’를 설명 없이 그대로 옮기지 말라는 지침을 추가한다.

- **[높음] 기본편 1장·3장·4장의 재료 겹침으로 인한 해석 반복과 일부 일반론(바넘) 잔존**
  - **근거**: `claudedocs/review-assets/sample-output.md:29-33`(1장), `63-67`(3장), `76-80`(4장), `packages/writer/src/generate/material.ts:149-160`.
  - 1장(마음에 걸린 질문), 3장(올해와 내년), 4장(돈: 새는 곳과 쓰는 기준)이 모두 `now`·`years`·`good`을 공통으로 받으면서 `"2022년부터 이어지는 10년 흐름은 위아래가 엇갈리고"`, `"2026년은 태어난 달과 어긋나는 관계"`, `"2027년은 아래 글자가 힘을 보태며"`를 세 장에서 거듭 되풀이한다.
  - 4장 세 번째 문단(`"습관적으로 손이 가는 배달 음식이나 가벼운 군것질, 스트레스를 달래려 결제하는 자잘한 쇼핑"`)은 사주 근거와 연결이 약한 일반 재테크 조언에 가깝고, 행동 칸도 여러 장에 걸쳐 ‘지출 기록·한도 정하기·결제 미루기’ 계열로 수렴한다(`phase4-live-run.md` §7.6 관찰과 일치).
  - **제안**: 장별 재료 구성을 명확히 나눈다 — 1장은 `고민 글 + 지금 대운 + 좋은 기운(결정 하나)`, 3장은 `2026 vs 2027 대비`, 4장은 `원국 십신·재성/식상 성향 + 소비 패턴(대운 반복 최소화)`. 행동 칸은 장마다 서로 다른 축(구조/기록/관계·환경/예외 규칙)으로 분산되도록 프롬프트 지시를 구체화한다.

- **[중간] W07 과잉 회피로 어색한 한글 수량 표기 발생 + ‘대운·절기’ 첫 언급 풀이 누락**
  - **근거**: `claudedocs/review-assets/sample-output.md:46` (`"매일 저녁 다섯 분씩"`), `54` (`"천 원 단위의"`), `29·46·76`, `packages/writer/src/generate/prompts.ts:108-111`.
  - W07은 `5분`을 허용하지만 모델이 숫자 위반을 피하려 `"다섯 분씩"`(5명처럼 읽히는 비문)을 썼다. 또한 `BODY_SYSTEM` 110~111행이 요구한 `"대운(10년마다 바뀌는 큰 흐름)"`, `"절기(계절이 바뀌는 마디)"` 첫 언급 풀이가 견본 기본편 전체에 한 번도 나오지 않았다.
  - **제안**: 프롬프트에 `5분`·`3번`·`2가지`는 아라비아 숫자로 쓰는 것이 자연스럽다는 예시를 명시하고, 책 본문의 ‘대운’·‘절기’ 첫 언급 풀이는 1호출/2호출에서 누락 시 soft 경고나 프롬프트 체크로 보강한다.

- **[낮음] 카드 문장이 안전하고 정중하지만 2030이 공유하고 싶어지는 ‘한 줄 펀치’는 다소 약함**
  - **근거**: `packages/content/src/temperament.ts:10-135`, `claudedocs/review-assets/m-03-result-card1.png`.
  - `"부드럽게 휘어도 꺾이지 않아서, 낯선 자리에서도 금세 뿌리를 내려요."`처럼 온화하지만, 2030이 “완전 내 얘기”라며 공유할 만한 구체적 장단점 대비(예: “겉은 유연한데 속 기준이 단단해서, 안 맞는 자리엔 오래 못 버텨요” 식의 결)가 들어가면 공유 전환이 높아진다.

---

### 3) 영상 품질

- **[높음] 렌더된 MP4의 0~0.5초가 암전에 가까워 SNS 피드 첫 3초 훅에 치명적**
  - **근거**: `claudedocs/review-assets/d-03-video-panel.png`, `apps/web/components/result/video-player.tsx:17`, `packages/video/src/composition/scenes/opening.tsx:13-51`, `packages/video/src/composition/text.tsx:149`.
  - 웹 플레이어는 `initialFrame={60}`(2초 지점)으로 썸네일을 우회했지만, 실제 MP4의 0프레임에서는 캐릭터(`pop(t, 8)`), 제목(`ease(t, 6, 14)`), 이름표(`ease(t, 30, 14)`)가 모두 페이드 인 전이라 화면이 비어 있다. 릴스·쇼츠·틱톡·카톡 전송 시 자동 썸네일과 0.3초 프리뷰가 어둡게 잡혀 이탈을 유발한다.
  - 첫 장면 자막(`"풀꽃 같은 당신의 돈 고민"`, `"돈 고민을 안고 온 오늘"`)도 3초 안에 엄지를 멈추게 할 구체적 호기심이 약하다.
  - **제안**: 0프레임부터 캐릭터와 제목을 즉시 보이게(opacity 1, scale 0.95→1.0 탄성만 부여) 바꾸고, 첫 장면 자막은 고민 종류와 캐릭터의 대비가 드러나는 호기심형 문장(예: `"뻗어 나가는 풀꽃, 돈이 새는 이유"`)으로 프롬프트 예시를 보강한다.

- **[높음] 맺음 카드의 가짜 버튼(‘카드 보기’)과 AI 생성물 표시·브랜드 유입 고리 누락**
  - **근거**: `packages/video/out/stills/dew-money/08-ritual.png`, `packages/video/src/composition/scenes/ritual.tsx:97-115`, `packages/video/src/composition/labels.ts:5`, `docs/content/design.md` §7.
  - 영상 끝의 라임색 펄스 버튼 `"카드 보기"`는 저장된 MP4나 SNS에서는 눌리지 않는 가짜 UI로 보인다. 반면 `design.md` §7에 약속된 `"AI 생성물 표시 자리(맺음 카드 하단)"`는 구현되지 않았고, 외부 공유 시 유입을 만들 서비스 이름·주소도 빠져 있다.
  - **제안**: `"카드 보기"` 버튼 대신 서비스명/짧은 안내 배지(예: `"내 사주 캐릭터 보기 · [서비스명]"`)로 바꾸고, 카드 하단에 작은 글씨의 AI 생성물 고지 슬롯(P6 확정 전 자리 표시)을 추가한다.

- **[중간] 일부 장면의 정보 과밀·배경 달 겹침·우측 SNS 안전영역 근접**
  - **근거**: `packages/video/out/stills/lantern-love/05-meeting.png`, `lantern-love/07-months.png`, `tree-none/contact.png`, `packages/video/src/composition/scenes/meeting.tsx:93`, `opening.tsx:61`.
  - ① `05-meeting.png`: 7초 안에 도움 카드(띠·달·출생연도 4개) + 캐릭터 + 기운 아이콘/생활 뜻 + 2줄 자막이 동시에 떠 시각 부담이 크다(도움 카드가 있는 경우 8~9초로 늘리거나 항목을 띠·달 2줄로 압축 검토).
  - ② `07-months.png`와 `tree-none/contact.png` 5장면에서 배경 달(`orb`)이 `"1월 5일"` 날짜 알약 및 대운 패널 모서리와 겹쳐 가독성을 방해한다(`DecadeScene`처럼 `orb={false}` 또는 위치 조정 필요).
  - ③ `meeting.tsx:93`(`restX = 820`)과 `opening.tsx:61`(`spots[1] = [868, 780]`)의 기운 스프라이트가 `SAFE_AREA.right = 950` 경계에 바짝 붙어 릴스/틱톡 우측 액션 아이콘과 겹칠 위험이 있다.
  - ④ `packages/video/out/stills/field-work/`, `gem-people/`에는 P15 이전 파일(`06-crossroads.png`, `07-doors.png`)이 남아 있어 QA 자산 정리가 필요하다.

- **[낮음] 배경음악 3곡 톤 편차 및 Content ID 사전 검증 필요**
  - **근거**: `packages/video/public/music/LICENSES.md`, `packages/video/src/composition/music.ts`.
  - `tense.mp3`(Cinematic Cello Arpeggio Trailer)는 아기자기한 2D 동화 캐릭터 톤에 비해 다소 무거울 수 있으며, 1분 영상 내 3곡 전환은 급하게 느껴질 수 있다. `LICENSES.md`에 적어 둔 대로 공개 전 YouTube 비공개 업로드로 Content ID 등록 여부를 반드시 점검해야 한다.

---

### 4) 설계·아키텍처

- **[높음] `apps/web`과 `apps/worker`의 로컬 파일시스템(`RENDER_DIR`) 강결합 — 컨테이너 분리 배포 시 장애**
  - **근거**: `apps/web/lib/server/readings.ts:237-275`, `apps/worker/src/jobs/video-render.ts:14, 138-147`, `docs/plan.md:26`.
  - `downloadVideo`와 `removeReading`이 웹 프로세스에서 DB에 저장된 절대 경로(`row.renderPath`)를 직접 읽고 삭제한다. `plan.md`대로 렌더 워커를 Chrome 컨테이너로 분리 배포하면 공유 볼륨 없이는 다운로드 404 및 파일 삭제 실패가 발생한다.
  - **제안**: `RenderStorage` 인터페이스(로컬 FS 구현 + S3/R2 구현)를 도입하고 DB에는 절대 경로 대신 오브젝트 키(`<readingId>/<hash>.mp4`)만 저장한다.

- **[높음] 대기열 만료·프로세스 중단 시 DB 상태 영구 고착(`queued`/`running`) 및 큐 폭주 제어 부재**
  - **근거**: `packages/db/src/queue.ts:20-28`, `apps/worker/src/jobs/video-render.ts:28-38, 123-130`, `apps/web/lib/server/readings.ts:187, 215`, `docs/rules/04-privacy-input.md` §3.
  - ① `retentionSeconds: 3600` 만료로 pg-boss가 작업을 폐기하거나 `retryLimit` 도중 워커가 비정상 종료되면 `readings.video.status`·`bookBasic.status`가 `"queued"`/`"running"`에 멈춰 `busyOrDone()` 때문에 재시도할 수 없다.
  - ② `04-privacy-input.md` §3이 요구한 렌더 대기열 상한(“대기 포함 전체 6편·풀이당 3편”)과 단기 버스트 제한(“같은 주소 10분에 3건”)이 구현되지 않았다.
  - **제안**: `render-sweep.ts`의 5분 정리에 stale 작업(`updatedAt` 또는 시작 시각 기준 15~20분 초과 `queued`/`running`) 자동 `failed` 복구를 추가하고, 렌더 대기 수 상한·10분 버스트 리밋을 넣는다.

- **[중간] 프로덕션 배포 시 환경변수·라우트 안전장치 미비**
  - **근거**: `apps/web/lib/server/client-ip.ts:7-16`, `apps/web/lib/server/config.ts:24-35`, 실측 `curl http://127.0.0.1:3000/design` (`200 OK`).
  - ① `TRUST_PROXY=false`(기본값)로 프록시 뒤에 배포하면 모든 요청 IP가 `"unknown"`으로 묶여 전체 사용자가 `dailyLimitPerIp`(기본 5건)을 나눠 쓰며 서비스가 즉시 429로 막힌다. 반대로 CDN+LB 다단 프록시 환경에서는 마지막 1개 IP만 보면 프록시 IP로 묶일 수 있다.
  - ② `IP_HASH_SECRET` 미설정 시 멀티 인스턴스마다 다른 랜덤 키가 생성돼 IP별 하루 상한이 분산된다.
  - ③ 내부 미리보기 라우트 `/design`, `/design/content`, `/design/video`가 프로덕션 가드 없이 HTTP 200으로 열려 있다.
  - **제안**: `NODE_ENV === "production"`에서 `IP_HASH_SECRET` 필수화, `TRUST_PROXY_HOPS` 설정 지원, `/design*` 라우트에 프로덕션 404 가드를 추가한다.

- **[중간] 책 호출의 추론 토큰 미제한 지연 + 상업 배포 시 Remotion 라이선스 확인**
  - **근거**: `claudedocs/phase4-live-run.md` §10.3(책 호출 1건 추론 9,114토큰·93초), `packages/writer/src/generate/book.ts:501-505`, `apps/web/components/result/video-player.tsx:18`.
  - 자막 호출은 `thinkingLevel: "low"`로 지연을 4~6초로 안정화했으나, 책 호출은 제한이 없어 단일 호출이 93초까지 튀는 사례가 있었다. 책 호출에도 `low`/`medium` 수준별 품질·지연 실측을 권장한다.
  - 또한 `@remotion/player`·`@remotion/renderer`를 사용하므로 향후 4인 이상 법인 등 상업 확장 시 Remotion Company License 비용을 운영 계획에 미리 반영해야 한다.

---

### 5) 규칙 (`03-writing.md` W01~W21)

- **[중간] W07(숫자) 프롬프트 압박과 W04/W18/W19의 누적 제약이 문체를 방어적·단조롭게 만듦**
  - **근거**: `docs/rules/03-writing.md` W04·W07·W18·W19, `claudedocs/review-assets/sample-output.md`, `claudedocs/phase4-live-run.md` §10.3.
  - 안전·품질 규칙이 실측에서 바넘 문장·추상어·단정 예언을 효과적으로 막아 낸 성과는 크다. 다만 금지어 목록이 두꺼워지면서 모델이 안전한 어휘(`기운`, `흐름`, `결`, `균형`)로만 쏠리고(견본 기본편에서 ‘기운’ 25회+, ‘흐름’ 17회+), 이미 허용된 `5분`까지 `"다섯 분씩"`으로 피해 쓰는 부작용이 나타났다.
  - **제안**: 프롬프트의 금지 목록을 늘리기보다, 허용되는 자연스러운 일상 수량·표현 예시를 늘리고 5장 ‘규칙 변경 제안’의 소폭 보정을 검토한다.

- **[중간] 독자 가독성 관점에서 빠진 규칙 3가지**
  - **근거**: `packages/writer/src/check/reader-words.ts`, `claudedocs/review-assets/sample-output.md`, `claudedocs/phase4-live-run.md` §10.5.
  - ① 본문에서 ‘위 글자’·‘아래 글자’를 설명 없이 쓰는 표현(W21 취지와 동일하게 초보자가 모름).
  - ② 책 본문에서 ‘대운’·‘절기’가 처음 등장할 때 쉬운 풀이가 실제로 붙었는지 여부(현재 프롬프트 지시만 있고 기계 검사 없음).
  - ③ 4단계 실측에서 반복 관찰된 어색한 어미 `~셔요`(보셔요·멈추셔요·마셔요) 정리.
  - **제안**: `~셔요`는 `~세요` 계열로 프롬프트 금지 + soft/auto 검토, ‘위 글자/아래 글자’는 재료 단계(`plain.ts`)에서 제거, ‘대운/절기’ 첫 언급 풀이는 본문 체크(soft 이상) 추가를 권장한다.

---

### 6) 개인정보·안전 (`04-privacy-input.md`)

- **[높음] ‘내 정보 지우기’ 즉시 삭제 시 `pgboss.job`에 저장된 영상 `props`가 최대 24시간 잔존**
  - **근거**: `apps/web/lib/server/readings.ts:268-276`, `apps/worker/src/jobs/video-render.ts:19, 37, 155-158`, `packages/db/src/queue.ts:2`.
  - `reading.video`·`reading.book` 큐는 `readingId`만 넣어 안전하지만, `video.render` 큐는 `props: VideoProps`(캐릭터·계절·대운 연도·도우미 출생연도 대역·자막) 전체를 `pgboss.job` 레코드에 복사하고 `deleteAfterSeconds: 24 * 60 * 60`으로 남긴다. 사용자가 `DELETE /api/readings/:id`로 즉시 삭제해도 `pgboss.job`의 `props`는 지워지지 않는다.
  - **제안**: `VideoRenderJob` payload도 `{ readingId }`만 넘기고, `registerVideoRender`가 실행 시 `readings.video.props`를 DB에서 읽도록 바꾼다. 이렇게 하면 `readings` 행 삭제 한 번으로 모든 데이터가 즉시 제거된다.

- **[높음] 공개 전 필수 법률 확인 항목(P6·T22) 및 화면 내 초안 문구 정리**
  - **근거**: `claudedocs/review-assets/d-01-consent.png`, `apps/web/components/result/consent-sheet.tsx:127-133`, `apps/web/app/privacy/page.tsx:33-37, 94-97, 105-108`, `docs/decisions.md` P6·T22.
  - 배포 전 법률 전문가 확인이 꼭 필요한 4가지:
    1. **개인정보 국외 이전 동의**: Google Gemini API(해외 서버)로 별명·고민 글·해석 결과를 전송하므로 이전받는 자·국가·항목·보유기간·거부권 고지 및 별도 동의 절차 확정.
    2. **AI 기본법 생성형 AI 고지**: 책 화면/HTML/PDF뿐 아니라 공유되는 **숏폼 MP4 영상**에도 AI 생성 표시가 필요한지 확인 및 반영.
    3. **Postgres 백업·PITR vs 24시간 삭제 약속(T22)**: 관리형 DB 자동 백업/WAL 보관이 24시간을 넘길 경우 `readings` 테이블을 백업에서 제외하거나 처리방침에 백업 보관 기간을 명시.
    4. **성인 확인 시점 통일**: `design.md` §1.1(입력 시 성인 확인)과 현재 코드(AI 동의 시점 확인)의 차이를 정리하고, 만 14세 미만 아동의 브라우저 입력에 대한 안내 문구 검토.

- **[중간] 렌더 도중 삭제 시 웹 측 잔여 폴더 정리 및 `ownRenderPath` 기준 경로 검증**
  - **근거**: `apps/web/lib/server/readings.ts:237-241, 273-274`.
  - `removeReading`은 `row.renderPath`가 null이면(렌더 진행 중 삭제) 폴더를 지우지 않아 워커 비정상 종료 시 5분 sweep 전까지 부분 파일이 남을 수 있다. 또한 `ownRenderPath`가 `RENDER_DIR` 하위 경로인지까지 검증하면 경로 탈출 방어가 더 견고해진다.

- **[낮음] Gemini `store: false` 옵션 호환성 및 결제 등급 약관 최종 확인**
  - **근거**: `packages/writer/src/generate/gemini.ts:234`, `docs/rules/04-privacy-input.md` §2.1.
  - `@google/genai` 호출에 `store: false`를 전달하고 있는데, 실제 Google API에서 해당 옵션의 동작 여부(무시 vs 오류)와 보낸 데이터가 모델 학습에 쓰이지 않는 결제 등급(Paid Tier) 키 사용 여부를 7단계 배포 체크리스트로 확정해야 한다.

---

### 7) 사업성

- **[높음] 무료→유료 전환 경계와 원가 구조가 전략 근거(`product-strategy-summary.md`)와 엇갈림**
  - **근거**: `docs/references/product-strategy-summary.md` §2~§4, `docs/references/market-research.md`, `apps/web/components/result/result-view.tsx`, `video-panel.tsx:96`, `book-panel.tsx:152`.
  - 시장 전략의 핵심 결론은 **“무료와 유료의 경계는 구체적 시기와 맞춤 해답(특히 재물·연애·이직 고민)”**이다.
  - 그런데 현재 화면은 ① 무료 카드 5장에서 이미 대운 연도와 다가오는 3개월 날짜별 행동 배지까지 상당 부분 공개하고 있고, ② CPU·메모리·대기열 병목이 가장 큰 **숏폼 영상**이 주 강조 버튼(`bg-accent`)인 반면, 결제 의향이 가장 높을 **책 기본편(고민 답)**이 보조 버튼(`border-fg`)으로 밀려 있다.
  - **제안**: 향후 유료화를 염두에 둔다면 ① 무료 카드는 “캐릭터 + 오행 지도 + 고민 방향 한 줄 + 다가오는 달 예고(티저)” 수준으로 호기심을 남기고, ② 가장 가치가 높은 **맞춤 고민 책 기본편**을 중심 상품(990~2,900원대 검증 후보)으로 전면 배치하며, ③ 비용이 큰 MP4 렌더는 브라우저 미리보기 무료 + MP4 저장/공유를 번들 또는 업셀링(혹은 심화편 포함 패키지)으로 묶는 구조를 검토한다.

- **[중간] 공유 결과물에 서비스 유입 고리(브랜드·링크)가 없어 바이럴 전환이 끊김**
  - **근거**: `apps/web/lib/client/card-image.ts:28`, `packages/video/src/composition/scenes/ritual.tsx:97-113`.
  - 카드 PNG 하단 `"사주 카드"`, 영상 끝 `"카드 보기"`만으로는 친구가 SNS에서 결과물을 봐도 서비스 이름이나 접속 주소를 알 수 없다.
  - **제안**: 카드 PNG와 영상 엔딩에 서비스명·짧은 주소(또는 QR)를 작게 넣고, “내 캐릭터는 ○○ · 친구에게 보내기(개인정보 없는 랜딩 링크 복사)” 버튼을 카드 영역에 둔다.

- **[중간] 24시간 삭제·비로그인 구조에서 재방문(리텐션) 장치가 전무함**
  - **근거**: `docs/references/market-research.md` §시즌성(12월 말~1월 초 급증), `apps/web/lib/client/storage.ts:1-2`.
  - 개인정보 최소 수집 원칙을 지키면서도 재방문을 만들려면, 개인정보 없는 **절기/월운 알림용 캘린더(.ics) 저장**(예: “12월 7일 흐름 바뀌는 날”)이나 `T18`에 합의한 선택적 기기 저장(입력 원문 제외, 결과만 24시간 보관)을 검토할 만하다.

- **[낮음] 배포 전 가격·후킹 메시지 검증(Phase 1) 장치 준비 필요**
  - **근거**: `docs/references/product-strategy-summary.md` §4 Phase 1.
  - 결제를 당장 붙이지 않더라도, 공개 초기에는 “심화편/PDF 소장본 유료 알림 받기” 같은 비식별 클릭 카운트나 간단한 만족도(도움이 됐나요? 1~2문항)를 붙여 결제 의향과 재물/연애/일 비중을 실측하는 것이 안전하다.

---

## 3. 가장 먼저 고칠 5가지

1. **`video.render` 큐 payload에서 `props` 제거 + 배포 전 `RenderStorage` 추상화 및 stale 작업 복구**
   - **이유**: ‘내 정보 지우기’ 즉시 삭제 약속 위반(`pgboss.job`에 24시간 잔존)과 컨테이너 분리 배포 시 MP4 다운로드 404·작업 영구 고착이라는 운영 치명 결함을 한 번에 막는다.
2. **책 생성의 호출별 중간 저장(`onCallComplete`) 연결 + 동의 시트 문구(P11) 정합성 수정**
   - **이유**: 현재 화면이 약속한 “다 쓴 장부터 바로 보여 드려요”가 동작하지 않아 1분 이상 이탈을 유발하고, 영상 동의 시트가 “고민 글을 영상 AI에 보낸다”고 잘못 고지하고 있어 신뢰에 직결된다.
3. **카드 1·공유 PNG에 10종 캐릭터 시각화 추가 + 카드/영상 엔딩에 서비스 유입 고리·AI 표시 자리 반영**
   - **이유**: 이미 만들어 둔 최고의 자산(캐릭터 SVG)이 첫 화면 카드에서 빠져 있어 공유 욕구와 바이럴 유입이 크게 손실되고 있다. 영상 엔딩의 가짜 버튼(‘카드 보기’)과 MP4 0프레임 암전도 함께 고쳐야 SNS 공유가 살아난다.
4. **책 재료의 ‘위 글자/아래 글자’ 일상어 전환 + 기본편 1·3·4장 재료 분리**
   - **이유**: 실제 Gemini 견본에서 가장 두드러진 품질 저하 원인이다. 초보자가 이해 못 하는 ‘위/아래 글자’를 없애고 장별 재료를 나누면 같은 Flash 모델로도 체감 품질이 크게 올라간다.
5. **프로덕션 보안·운영 가드(`/design*` 차단, `IP_HASH_SECRET`·`TRUST_PROXY` 검증, P6·T22 법률 확정)**
   - **이유**: 공개 직전 사고(전체 사용자 IP `"unknown"` 429 마비, 내부 QA 페이지 노출, 국외 이전·AI 기본법·백업 고지 미비)를 원천 차단하기 위해 필수다.

---

## 4. 잘된 점 (유지할 것)

1. **규칙과 골든 데이터에 묶인 모노레포 분리**: `saju-core`(2,349건 골든 대조) → `content`(결정적 사실·카드·계획) → `writer`(394+ 사례 검사기) → `video` → `web/worker`의 책임 분리가 명확하고, 계산 오류나 환각이 본문에 스며들기 어려운 구조다.
2. **문장·장면 단위 부분 고치기(`repair.ts`, `video.ts`)**: 2차 시도에서 걸린 문장·장면만 고쳐 출력 토큰을 약 1/10, 지연을 절반 이하로 줄이면서 통과한 글을 흔들지 않는 설계가 매우 실용적이다(Flash급 모델 운용의 핵심 강점).
3. **프라이버시 퍼스트 설계와 보안 헤더 완성도**: 카드 브라우저 계산(P8), AI에 생년월일 미전송(T16), 토큰 SHA-256 해시·상수 시간 비교·404 은닉(T17), 요청별 nonce CSP(`'strict-dynamic'`, `frame-ancestors 'none'`, `no-referrer`, `no-store`) 구현이 수준급이다.
4. **비전공자 눈높이 개선(P14·P15)과 캐릭터 SVG 자산**: ‘열 해’ 제거, 날짜 우선+절기 보조, 숏폼 ‘지금의 대운’ 단일화, 오행의 생활 뜻(`elementMeaning`) 도입, 10종 캐릭터 표정(기본·힘듦)까지 독자 피드백이 제품에 정확히 반영되었다.
5. **실패에 정직한 복구 설계(T15·P11)와 렌더 중 삭제 감시**: 가짜 글로 때우지 않고 끝난 장·자막을 유지해 ‘이어서 쓰기’와 렌더 재시도를 지원하며, 렌더 중 삭제를 3초 주기로 감시(`deletionWatch`)해 Chrome을 중단하는 완성도가 높다.

---

## 5. 규칙 변경 제안

계산 정확도와 핵심 안전 규칙(예언·점수·단정 금지, 생년월일 AI 미전송)은 그대로 유지하되, 아래 3건은 근거를 들어 조정을 제안한다.

1. **W07(본문 숫자) — 허용 일상 수량의 자연스러운 사용 안내 및 기간 단위 소폭 보강**
   - **근거**: `claudedocs/review-assets/sample-output.md:46`에서 허용 범위인 `5분`을 모델이 `"다섯 분씩"`으로 과잉 회피해 비문이 되었고, `"3일"`, `"1주일"` 같은 2030 일상 기간 표현을 `"사흘"`, `"이틀"`로만 써야 해 어색하다.
   - **제안**: 계산 날짜·금액·비율 금지는 그대로 두고, ① 프롬프트에 `5분`·`3번`·`2가지`는 아라비아 숫자를 권장한다고 명시하고, ② `EVERYDAY_UNITS`에 계산 날짜와 혼동되지 않는 짧은 기간 표현(`일 동안`, `주일`)을 허용 목록에 추가하는 방안을 검토한다.

2. **W21(독자가 모르는 말) 확장 + W20(표기)에 `~셔요` 정리 추가 (강화 제안)**
   - **근거**: 4단계 실측(`phase4-live-run.md` §10.5)에서 `보셔요·멈추셔요·마셔요`가 반복됐고, 실제 기본편 견본(`sample-output.md`)에서 ‘위 글자/아래 글자’가 설명 없이 10회 가까이 쓰였으며 ‘대운·절기’ 첫 언급 풀이가 누락됐다.
   - **제안**: `~셔요` 어미를 W20(또는 W01)에서 잡거나 프롬프트+auto로 정리하고, W21(본문 모드)에 설명 없는 `위 글자`·`아래 글자` 방지 및 `대운`·`절기` 첫 언급 풀이 누락 체크(soft)를 추가한다.

3. **04 규칙 §1.2 및 `design.md` §1.1(성인 확인 시점) 문서-코드 동기화**
   - **근거**: `design.md` §1.1은 입력 화면에서 성인 확인을 받도록 적었으나, P8(카드 브라우저 계산) 확정 뒤 구현(`apps/web/lib/client/form.ts:116`, `consent-sheet.tsx`)은 서버·AI 전송 시점으로 이동했다.
   - **제안**: 카드 단계에서는 서버 수집이 전혀 없으므로 현재 구현(AI·서버 전송 시점 성인 확인)을 공식 규칙으로 확정하고 `04-privacy-input.md`·`design.md`를 맞추거나, 서비스 전체를 만 18세 이상으로 제한할 경우 `/start` 입력 폼에 성인 확인을 복원할지 제품 결정으로 명시한다.
