# paseoSaju 계획

작성: 2026-11-28

## 방향
- 참고 원본: `/Users/codetonic/Documents/cusor/book_saju_project 2`(책형 리포트), `/Users/codetonic/Documents/cusor/saju-animation`(그림동화 영상)
- **유지하는 것은 규칙뿐**: 만세력 계산, 해석(십신·오행·신강약·용신·대운 판정), 영상 배역, 글쓰기 검사, 개인정보.
- 나머지(기술 스택, 코드 구조, 화면 디자인, 운영 기반, 콘텐츠 형식)는 새로 만든다. 원본 코드는 규칙과 정답 데이터를 뽑는 데만 쓴다.
- 디자인 색은 `docs/design/color-guide.md`, `docs/design/color-palettes.json`을 따른다.

## 콘텐츠: 한 번 계산, 세 가지 깊이
| 층 | 형식 | 대상 |
|---|---|---|
| ① 카드 | 핵심 키워드·오행·일간 캐릭터 카드, 바로 공유 (AI 없이 즉시) | 가볍게 보고 공유 |
| ② 숏폼 | 1분 안팎 세로 영상, 화면 재생 + MP4 | SNS에 올리는 사람 |
| ③ 책형 리포트 | 장·절 구성의 긴 리포트, PDF·HTML | 자세히 읽고 싶은 사람 |

## 기술 구성 (TypeScript 통일, pnpm 모노레포)
```
packages/saju-core   계산·해석·배역 규칙 (lunar-javascript, 순수 함수)
packages/writer      Gemini 호출, zod 응답 형식, 글쓰기 검사, 재시도
packages/video       Remotion 장면 (코드로 그린 SVG)
apps/web             Next.js (화면 + API), Tailwind, shadcn/ui, Motion, 모바일 우선
apps/worker          렌더·AI 작업 (pg-boss 대기열, Postgres + Drizzle)
```
테스트: Vitest(단위·정답 대조), Playwright(E2E). 로컬 DB는 Homebrew Postgres 17(Docker 미설치, 2026-11-28 결정). 렌더 worker는 Chrome이 필요해 배포 시 컨테이너로(7단계에서 Dockerfile 작성).

## 단계
| 단계 | 할 일 | 통과 기준 |
|---|---|---|
| 0. 규칙 추출 | 규칙 문서(`docs/rules/`), 원본 엔진으로 정답 데이터(`fixtures/golden/`), 글쓰기 검사 사례 | 문서·정답 완성, Gemini(Antigravity) 교차 검토 |
| 1. 기반 | git, 모노레포, 린트·타입·CI, Next.js 뼈대, DB(로컬 Homebrew Postgres) | 빈 앱 실행, CI 명령 통과 |
| 2. saju-core | 규칙을 TypeScript로 구현 | 정답 데이터와 100% 일치 |
| 3. 콘텐츠 설계 | 카드·숏폼 장면·책 목차 새로 설계, 색은 color-guide 기준 | 사용자 확인 (시안·장면안) |
| 4. AI 생성 | Gemini, 응답 형식, 글쓰기 검사, 재시도, AI 없는 모드 | 검사 사례 전부 통과 |
| 5. 영상 | 새 장면(SVG), 미리보기, worker 렌더, MP4 저장 | 샘플 렌더, 장면 눈 확인 |
| 6. 화면 | 입력 → 카드 → 숏폼 → 책, 공유·내려받기 | Playwright 통과 |
| 7. 운영 | 요청 제한, 개인정보, 배포 설정 | 실제 Gemini로 끝까지 성공 |

범위 밖(요청 시 추가): 로그인, 결제.
협업: Antigravity(Gemini)를 먼저 쓰고(0단계 규칙 누락 검토, 3단계 시안), Grok은 추가 시각이 필요할 때만. Codex(GPT)는 쓰지 않음.
