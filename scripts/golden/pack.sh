#!/usr/bin/env bash
# 큰 정답 데이터를 git에 넣을 압축본(.jsonl.gz)으로 만든다.
# -n: 파일 이름·시각을 넣지 않아 같은 내용이면 같은 바이트가 나온다.
# 원본 .jsonl은 .gitignore 대상이다. 테스트는 .gz를 직접 읽는다.
set -euo pipefail
cd "$(dirname "$0")/../../fixtures/golden"
for name in calendar story luck cast; do
  gzip -n -9 -c "$name.jsonl" > "$name.jsonl.gz"
  echo "packed $name.jsonl.gz ($(wc -c < "$name.jsonl.gz" | tr -d ' ') bytes)"
done
