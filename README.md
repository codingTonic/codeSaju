# paseoSaju

생년월일로 계산한 사주를 **카드 · 짧은 세로 영상 · 긴 책형 리포트** 세 가지 깊이로 보여 주는 서비스입니다.
계획은 [`docs/plan.md`](docs/plan.md), 결정 기록은 [`docs/decisions.md`](docs/decisions.md)에 있습니다.

## 구조

```
apps/web          Next.js (화면 + API)
apps/worker       작업 처리 프로세스 (pg-boss 대기열)
packages/db       Postgres 연결 (Drizzle)
packages/golden   정답 데이터(fixtures/golden) 읽기 — 계산 구현을 원본 엔진 결과와 대조
docs/rules        유지하는 규칙: 만세력 · 해석 · 글쓰기 검사 · 개인정보
fixtures/golden   원본 엔진으로 만든 정답 데이터 (scripts/golden에서 생성)
```

## 처음 실행

필요한 것: Node 22, pnpm 12, Postgres 17.

```bash
pnpm install
cp .env.example .env            # DATABASE_URL, TEST_DATABASE_URL을 내 환경에 맞게
createdb paseo_saju && createdb paseo_saju_test
pnpm dev                        # web: http://localhost:3000, worker 함께 실행
```

## 검사

```bash
pnpm check        # lint + typecheck + test (테스트는 TEST_DATABASE_URL의 DB를 씀)
pnpm build
```

## 영상 렌더

숏폼 MP4(1080×1920, 30fps, h264·yuv420p, 소리 없음)는 worker의 `video.render` 작업이 Remotion으로 만든다.

```bash
pnpm --filter @paseo/video browser:ensure   # Chrome Headless Shell(약 140MB)을 packages/video/node_modules/.remotion에 받음
```

- 받지 않아도 첫 렌더(또는 렌더 테스트) 때 같은 자리로 자동으로 받는다. 인터넷이 없는 서버는 미리 받아 둘 것.
- 결과 폴더: `RENDER_DIR`(기본 저장소 루트의 `renders/`, git 제외). 파일 이름은 입력의 해시뿐이라 이름·생년월일이 경로에 들어가지 않는다. 폴더 0700, 파일 0600.
- 보관: worker가 시작할 때와 5분마다 24시간 지난 영상과 쓰다 만 파일을 지운다(`docs/rules/04-privacy-input.md` 2.3).
- 한 번에 한 편, 한 편 최대 10분. 실패하면 한 번만 다시 시도한다.
- 번들은 `packages/video/node_modules/.cache/paseo-video-bundle`에 소스 해시별로 남겨 다시 쓴다.
- 라이선스: Remotion은 개인과 직원 3명 이하 회사는 무료, 그보다 크면 회사 라이선스가 필요하다 — https://remotion.dev/license

## 정답 데이터 다시 만들기

원본 프로젝트(읽기 전용)와 Python 3.11 + lunar_python이 필요합니다. 결과는 매번 같은 바이트로 나옵니다.

```bash
PYTHONDONTWRITEBYTECODE=1 python3 scripts/golden/make_inputs.py
PYTHONDONTWRITEBYTECODE=1 python3 scripts/golden/gen_calendar.py
PYTHONDONTWRITEBYTECODE=1 python3 scripts/golden/gen_story.py
scripts/golden/pack.sh            # git에는 압축본(.jsonl.gz)만 올림
```
