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

## 정답 데이터 다시 만들기

원본 프로젝트(읽기 전용)와 Python 3.11 + lunar_python이 필요합니다. 결과는 매번 같은 바이트로 나옵니다.

```bash
PYTHONDONTWRITEBYTECODE=1 python3 scripts/golden/make_inputs.py
PYTHONDONTWRITEBYTECODE=1 python3 scripts/golden/gen_calendar.py
PYTHONDONTWRITEBYTECODE=1 python3 scripts/golden/gen_story.py
scripts/golden/pack.sh            # git에는 압축본(.jsonl.gz)만 올림
```
