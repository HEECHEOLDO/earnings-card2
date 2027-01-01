#!/bin/sh
# Run from a private worktree. All checks are read-only with respect to tracked files.
set -eu
cd "$(git rev-parse --show-toplevel)"
git fetch --no-tags --no-write-fetch-head origin refs/heads/analysis-live:refs/remotes/origin/analysis-live
if ! git merge-base --is-ancestor origin/analysis-live HEAD; then
  echo '분석 브랜치가 앞섰거나 갈라졌습니다. 원격 변경을 직접 검토하고 통합하세요.' >&2
  exit 2
fi
if [ -n "$(git status --porcelain --untracked-files=all)" ]; then
  echo '미커밋 작업을 보존한 후 다시 확인하세요.' >&2
  exit 2
fi
python3 -I tools/check_parallel.py
