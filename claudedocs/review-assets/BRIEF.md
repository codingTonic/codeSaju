# 6단계 종합 점검 의뢰서 (2026-11-29)

세 리뷰어(Claude Fable, Gemini, Grok)가 **같은 자료를 각자 독립적으로** 점검합니다. 서로의 의견은 보지 않습니다.

## 서비스 한 줄
생년월일로 계산한 사주를 **① 카드 5장(AI 없이, 브라우저 계산) → ② 1분 안팎 세로 숏폼 영상(코드로 그린 그림 + AI 자막) → ③ 긴 책형 리포트(기본편 → 심화편)**로 보여 주는 한국어 서비스. 대상: 사주를 잘 모르는 한국 2030. 아직 배포 전(서버 미정).

## 꼭 읽을 것 (저장소 `/Users/codetonic/Documents/paseo/paseoSaju`)
- 계획·결정: `docs/plan.md`, `docs/decisions.md`(P1~P15, T1~T22)
- 규칙: `docs/rules/01-calendar.md`, `02-interpretation.md`, `03-writing.md`(W01~W21), `04-privacy-input.md`
- 콘텐츠 설계: `docs/content/design.md`, `docs/content/quality-guide.md`, 디자인 `docs/design/theme.md`, `color-guide.md`
- 시장·기획 참고: `docs/references/product-strategy-summary.md`, `market-research.md`
- 실측 기록: `claudedocs/phase4-live-run.md`

## 볼 것 (화면·결과물)
- 화면 캡처: `claudedocs/review-assets/` — `m-*`(휴대폰 390px), `d-*`(데스크톱). `d-03-video-panel.png`는 영상 첫 프레임(페이드 인 직전) 캡처라 어두움 — 지금은 2초 지점부터 보이게 고쳤음.
- 영상 장면 정지 화면: `packages/video/out/stills/<견본>/NN-*.png`, `contact.png`, 캐릭터 시트 `packages/video/out/stills/characters.png`
- 실제 Gemini 출력 견본(자막·책 기본편): `claudedocs/review-assets/sample-output.md`
- 렌더된 MP4: `packages/video/out/renders/*.mp4` (열어 볼 수 있으면)

## 코드 (필요한 만큼)
`packages/saju-core`(계산·해석), `packages/content`(카드·장면·책 계획), `packages/writer`(검사기·생성기·프롬프트), `packages/video`(그림·렌더), `packages/contract`(입력 검사·API 형식), `packages/db`, `apps/web`(화면·API), `apps/worker`(작업), `e2e/`.

## 점검 영역 (모두 보되, 강점이 있는 영역은 더 깊게)
1. **UI/UX**: 첫 화면 → 입력 → 카드 → 동의 → 영상 → 책 흐름, 휴대폰 사용성, 정보 위계, 문구가 사주를 모르는 사람에게 쉬운지, 공유 욕구를 만드는지.
2. **콘텐츠 품질**: 카드 문장, 숏폼 자막, 책 본문(견본) — 구체성, 바넘 문장, 반복, 사주 근거와 현실 조언의 연결, 2030에게 와닿는지.
3. **영상 품질**: 캐릭터·장면·자막·전환·음악 구성, 첫 3초 훅, SNS 공유성.
4. **설계·아키텍처**: 모노레포 구조, 계산/생성/렌더 분리, 대기열·예산·실패 처리, 테스트 전략, 배포 전 위험.
5. **규칙**: 03 글쓰기 규칙이 품질을 지키는지, 반대로 글을 지나치게 묶어 밋밋하게 만드는지, 빠진 규칙.
6. **개인정보·안전**: 04 규칙 이행, 동의 흐름, 보관·삭제, 공개 전 법률 확인 항목.
7. **사업성**: 무료 카드 → 영상 → 책 흐름이 결제 의향(참고 자료 기준)으로 이어질 구조인지, 빠진 것.

## 원칙 (바꾸지 말 것)
- 계산·안전 규칙은 유지(느슨하게 하자는 제안은 근거를 들어 '규칙 변경 제안'으로 따로 표시).
- 사용자 문구는 쉬운 한국어, 날짜·숫자 먼저, 용어는 첫 등장 때 풀이.
- 서비스 AI 모델은 Flash급(P12).

## 결과물
`claudedocs/review-phase6-<리뷰어>.md` 한 파일만 만든다(다른 파일 수정 금지, 커밋 금지, 설치 금지, 개인정보·키 출력 금지).
형식(한국어):
1. 한 줄 총평
2. 영역별 발견(심각도 높음/중간/낮음, 근거 파일·화면·문장 인용, 구체적 제안)
3. 가장 먼저 고칠 5가지(우선순위와 이유)
4. 잘된 점(유지할 것) 3~5가지
5. 규칙 변경 제안(있으면, 근거와 함께)
