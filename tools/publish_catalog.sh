#!/usr/bin/env bash
# 목록 생성 직후의 전용 커밋 하나만 전달한다. 작업자 변경이나 다른 수집 결과를 선택적으로 덮어쓰지 않는다.
set -euo pipefail
base=$(git rev-parse HEAD^)
if ! git diff --quiet "$base" HEAD -- . ':!catalog.txt' ':!catalog.json' ':!catalog/*.txt'; then
  echo "목록 외 변경이 포함되어 있어 중단합니다." >&2
  exit 1
fi
for attempt in 1 2 3 4 5; do
  git fetch --no-tags origin main
  tip=$(git rev-parse FETCH_HEAD)
  if git merge-base --is-ancestor HEAD "$tip"; then exit 0; fi
  if ! git diff --quiet "$base" "$tip" -- catalog catalog.txt catalog.json config/tabs.json tools/build_catalog.js '*.html' '*.js'; then
    echo "목록 또는 화면 소스가 바뀌었습니다. 최신 main에서 목록을 다시 생성하세요." >&2
    exit 1
  fi
  if [ "$tip" != "$base" ]; then
    git rebase --onto "$tip" "$base"
    base=$tip
  fi
  if git push origin HEAD:main; then exit 0; fi
  if [ "$attempt" -lt 5 ]; then sleep 10; fi
done
exit 1
