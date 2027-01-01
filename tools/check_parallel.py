"""개발자용 게시 전 대조. 원격 main을 읽기만 하며 로컬 파일과 인덱스도 바꾸지 않는다."""
import json
import os
from pathlib import Path
import subprocess
import sys


def git(*args):
    return subprocess.check_output(
        ['git', '--no-optional-locks', *args], stderr=subprocess.DEVNULL,
        env={**os.environ, 'GIT_TERMINAL_PROMPT': '0'})


def paths(*args):
    return set(git(*args).decode().split('\0')) - {''}


def parents(files):
    return {str(p) for f in files for p in Path(f).parents if p != Path('.')}


def check():
    # 작업 루트 상대 경로로 통일. 공용 FETCH_HEAD가 다른 fetch로 바뀌는 것을 피한다.
    os.chdir(os.fsdecode(git('rev-parse', '--show-toplevel').rstrip(b'\n')))
    if git('ls-files', '-u', '-z'):
        print('미해결 병합이 있습니다. 푸시를 중단합니다.')
        return 2
    git('fetch', '--no-tags', '--no-write-fetch-head', 'origin',
        'refs/heads/main:refs/remotes/origin/main')
    tip = git('rev-parse', 'refs/remotes/origin/main').strip().decode()
    head = git('rev-parse', 'HEAD').strip().decode()
    base = git('merge-base', head, tip).strip().decode()
    diff = ('diff', '--no-ext-diff', '--no-renames', '--name-only', '-z')
    upstream = paths(*diff, base, tip)
    local = (paths(*diff, base, head) | paths(*diff, '--cached', head)
             | paths(*diff) | paths('ls-files', '--others', '--exclude-standard', '-z'))
    # 파일을 디렉터리로 바꾸거나 이름을 옮긴 경우에도 원격 경로를 보호한다.
    overlap = (upstream & (local | parents(local))) | (local & parents(upstream))
    print(f'기준 {base[:12]} · main {tip[:12]} · 원격 변경 {len(upstream)} · 내 변경 {len(local)}')
    if overlap:
        print('경로 경합', len(overlap), '건. 양쪽 변경을 비교한 후 통합하고 다시 검증하세요.')
        for path in sorted(overlap)[:20]:
            print(json.dumps(path, ensure_ascii=False))
        return 2
    if base != tip:
        print('main이 앞서 있습니다. 작업을 보존하고 최신 main을 반영한 뒤 다시 검증하세요.')
        return 1
    print('경로 경합 없음. 푸시 전 변경 범위와 관련 검사를 별도로 확인하세요.')
    return 0


if __name__ == '__main__':
    try:
        sys.exit(check())
    except (OSError, ValueError, subprocess.CalledProcessError):
        sys.exit('원격 main 또는 공통 기준을 확인하지 못했습니다. 푸시를 중단합니다.')
