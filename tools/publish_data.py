"""자동 수집의 마지막 커밋 하나를 최신 main과 대조해 일반 푸시한다. 충돌 시 원본을 보존한다."""
from contextlib import contextmanager
from fnmatch import fnmatchcase
import json
import re
from pathlib import Path
import subprocess
import sys
import tempfile
import time

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from validate_data import decode, references, verify, INDEX
from logo_index import INDEX as LOGOS, verify_logos
from market_integrity import PAIR, RETURNS, MONTHLY, verify_prices

POLICY = json.loads((HERE.parent / 'config/collectors.json').read_text(encoding='utf-8'))
ANCHOR = 'data/anchor.json'
FLOW = {'data/flow/' + name + '.json' for name in ('index', '_hold', '_tabdiff')}


def git(*args, cwd=None, raw=False, stdin=None):
    out = subprocess.check_output(['git', *args], cwd=cwd, input=stdin)
    return out if raw else out.decode().strip()


def diff(a, b):
    return set(git('diff', '--no-renames', '--name-only', '-z', a, b).split('\0')) - {''}


def allowed(job, path):
    if path.startswith('data/') and not (path.endswith('.json') or path == 'data/assets/names.txt'):
        return False
    if path.startswith('logo/') and not path.endswith('.png'):
        return False
    return any((fnmatchcase(path, pattern) and path.count('/') == pattern.count('/'))
               or (not Path(pattern).suffix and path.startswith(pattern + '/')) for pattern in POLICY[job])


def merge_anchor(old, mine, remote):
    """둘 중 하나만 바꾼 시장을 보존한다. 같은 시장에서 값이 갈리면 중단한다."""
    out = {}
    for k in set(old) | set(mine) | set(remote):
        if k not in mine or k not in remote:
            raise ValueError('기준점 키 누락 ' + k)
        if k == 'updated':
            out[k] = max(mine[k], remote[k])
        elif mine[k] == remote[k] or old.get(k) == remote[k]:
            out[k] = mine[k]
        elif old.get(k) == mine[k]:
            out[k] = remote[k]
        else:
            raise ValueError('기준점 충돌 ' + k)
    return {k: out[k] for k in remote}


def merge_flow(old, mine, remote):
    """검산을 마친 자료만 사용한다. 같은 종목이 다른 값으로 바뀌었으면 보류한다."""
    if not all(isinstance(d.get('items'), dict) for d in (old, mine, remote)):
        raise ValueError('손익 흐름 목록 형식')
    if any({k:v for k,v in d.items() if k not in ('updated', 'items')} !=
           {k:v for k,v in old.items() if k not in ('updated', 'items')} for d in (mine, remote)):
        raise ValueError('손익 흐름 목록 설명 변경')
    merged = dict(remote, items=dict(remote['items']))
    absent = object()
    for code in old['items'].keys() | mine['items'].keys():
        a, b, c = (data['items'].get(code, absent) for data in (old, mine, remote))
        if b == a or b == c:
            continue
        if a != c:
            raise ValueError('손익 흐름 목록 충돌 ' + code)
        if b is absent:
            merged['items'].pop(code, None)
        else:
            merged['items'][code] = b
    if 'updated' in old:
        merged['updated'] = max(mine['updated'], remote['updated'])
    return merged


def check_commit(job, base, candidate):
    """작업 디렉터리 대신 실제로 올라갈 Git 객체를 점검한다."""
    files = set(git('ls-tree', '-r', '--name-only', '-z', candidate).split('\0'))
    records = git('diff', '--raw', '--no-abbrev', '--no-renames', '-z', base, candidate).split('\0')
    required, deletions = set(), set()
    with subprocess.Popen(['git', 'cat-file', '--batch'], stdin=subprocess.PIPE, stdout=subprocess.PIPE) as batch:
        def read(oid):
            batch.stdin.write((oid + '\n').encode())
            batch.stdin.flush()
            header = batch.stdout.readline().split()
            if header[1] != b'blob':
                raise ValueError('잘못된 Git 객체')
            content = batch.stdout.read(int(header[2]))
            if batch.stdout.read(1) != b'\n':
                raise ValueError('객체 읽기 실패')
            return content
        try:
            # 변경하지 않은 짝 파일도 후보 커밋에서 읽는다. 작업 사본이나 이전 main과 섞지 않는다.
            if any(p == LOGOS or p.startswith(('logo/us/', 'logo/kr/')) for p in records[1::2]):
                if LOGOS not in files:
                    raise ValueError('로고 목록 누락')
                verify_logos(decode(read(candidate + ':' + LOGOS)), files)
            if PAIR.intersection(records[1::2]):
                if PAIR - files:
                    raise ValueError('수익률·월봉 파일 누락')
                verify_prices(*(decode(read(candidate + ':' + name)) for name in (RETURNS, MONTHLY)))
            for meta, path in zip(records[::2], records[1::2]):
                _, mode, before, after, status = meta.split()
                if not allowed(job, path):
                    raise ValueError('담당 경로 밖 변경 ' + path)
                if status == 'D' and job in ('collect_us', 'collect_us_ifrs') and path.startswith('data/us/') and path not in INDEX:
                    deletions.add(path)
                    continue
                if status not in ('A', 'M') or mode != '100644':
                    raise ValueError('예상하지 않은 삭제 또는 파일 모드 ' + path)
                content = read(after)
                try:
                    if path.endswith('.json'):
                        data = decode(content)
                        previous = decode(read(before)) if status == 'M' else None
                        verify(path, data, previous)
                        required.update(references(path, data))
                    elif path.endswith('.png'):
                        if not content.startswith(b'\x89PNG\r\n\x1a\n') or not content.endswith(b'IEND\xaeB`\x82'):
                            raise ValueError('PNG 손상')
                    elif not (path.endswith(('.html', '.txt')) and content.strip()):
                        raise ValueError('예상하지 않은 형식 또는 빈 파일')
                except (KeyError, TypeError, ValueError, IndexError, AttributeError) as error:
                    raise ValueError(f'{path}: {error}') from error
        finally:
            batch.stdin.close()
    if batch.returncode:
        raise ValueError('커밋 검증 중단')
    if deletions:
        if 'data/us/index.json' not in records or len(deletions) > 1:
            raise ValueError('해외 실적 삭제 범위와 목록 확인 필요')
    if required - files:
        raise ValueError('참조 파일 누락 ' + str(sorted(required - files)[:5]))


@contextmanager
def snapshot(tip):
    # 매 재시도는 새 작업 사본에서 시작한다. 원래 수집 결과나 미커밋 파일을 바꾸지 않는다.
    with tempfile.TemporaryDirectory() as folder:
        dest = Path(folder) / 'candidate'
        git('worktree', 'add', '-q', '--detach', str(dest), tip)
        try:
            yield dest
        finally:
            git('worktree', 'remove', '--force', str(dest))


def check_flow_overlap(base, mine, tip, own, upstream):
    """종목 파일과 검증 보류 목록을 서로 다른 실행이 바꾼 경우도 대조한다."""
    def codes(paths):
        return {Path(p).stem for p in paths if p.startswith('data/flow/') and p not in FLOW}
    local, remote = codes(own), codes(upstream)
    differences = set()
    for path in (own | upstream) & FLOW:
        old, left, right = (decode(git('show', r + ':' + path, raw=True))['items'] for r in (base, mine, tip))
        for code in old.keys() | left.keys() | right.keys():
            if old.get(code) != left.get(code):
                local.add(code)
            if old.get(code) != right.get(code):
                remote.add(code)
            if left.get(code) != right.get(code):
                differences.add(code)
    conflict = differences & local & remote
    if conflict:
        raise ValueError('손익 흐름 원본과 목록 동시 변경 ' + str(sorted(conflict)[:8]))


# 작업별로 확인한 독립 경로만 제외한다. 공통 모듈, 미확인 코드, 다른 작업은 종전대로 막는다.
# 테스트에서 각 작업의 실행 파일과 전이 의존성이 아래 모듈을 참조하지 않는지 확인한다.
AUDIT_FX = frozenset({'collect_audit.py', 'collect_fx_kr.py',
                      'tools/test_audit_recovery.py', 'tools/test_fx_kr.py'})
INDEPENDENT = {
    'collect_cash': AUDIT_FX,
    'collect_chart_us': AUDIT_FX,
    'collect': frozenset({'add_tab.py', 'flow_audit.py',
                          'tools/test_flow_audit_columns.py', 'tools/test_tabs.py'}),
}


def code_conflicts(job, upstream):
    changed = {p for p in upstream if p.endswith('.py') or
               p in ('config/collectors.json', f'.github/workflows/{job}.yml')}
    return changed.difference(INDEPENDENT.get(job, ()))


def prepare(job, base, mine, tip):
    own, upstream = diff(base, mine), diff(base, tip)
    if job in ('collect_flow', 'flow_cum') and upstream:
        check_flow_overlap(base, mine, tip, own, upstream)
    if any(not allowed(job, p) for p in own):
        raise ValueError('수집 경로 밖 변경')
    conflicts = code_conflicts(job, upstream)
    if conflicts:
        raise ValueError('수집 코드가 바뀌어 최신 main에서 다시 실행해야 합니다. ' + str(sorted(conflicts)[:5]))
    # 이미 반영된 변경은 건너뛴다. 같은 파일의 다른 버전을 줄 단위로 병합하지 않는다.
    if upstream:
        own &= diff(tip, mine)
    shared = own & upstream
    merged = {}
    for path in shared & (FLOW | {ANCHOR}):
        combine = merge_anchor if path == ANCHOR else merge_flow
        merged[path] = combine(*(decode(git('show', ref + ':' + path, raw=True)) for ref in (base, mine, tip)))
        shared.remove(path)
        own.remove(path)
    if shared:
        raise ValueError('동시 변경으로 게시 보류 ' + str(sorted(shared)[:8]))
    if base == tip:
        return mine
    with snapshot(tip) as wd:
        if own:
            paths = ('\0'.join(sorted(own)) + '\0').encode()
            git('--literal-pathspecs', 'restore', '--source=' + mine, '--staged', '--worktree',
                '--pathspec-from-file=-', '--pathspec-file-nul', stdin=paths, cwd=wd)
        for path, data in merged.items():
            (wd/path).write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
            git('add', '--', path, cwd=wd)
        if not git('diff', '--cached', '--name-only', cwd=wd):
            return tip
        git('commit', '-q', '-C', mine, cwd=wd)
        return git('rev-parse', 'HEAD', cwd=wd)


def publish(job, attempts=5):
    if job not in POLICY:
        raise ValueError('등록되지 않은 작업')
    mine = git('rev-parse', 'HEAD')
    base = git('rev-parse', 'HEAD^')
    if job in ('collect_flow', 'flow_cum'):
        # 실패해도 게시 후보를 재대조할 수 있게 코드만 남긴다. 파일 내용·임의 경로는 출력하지 않는다.
        paths = diff(base, mine)
        codes = sorted(Path(p).stem for p in paths if re.fullmatch(r'data/flow/[A-Z0-9][A-Z0-9.-]{0,15}\.json', p))
        print('손익 흐름 게시 전 후보', mine[:12], '파일', len(paths), '종목', len(codes), flush=True)
        for start in range(0, len(codes), 50):
            print('후보 코드', ' '.join(codes[start:start + 50]), flush=True)
    for i in range(attempts):
        git('fetch', '--no-tags', 'origin', 'main')
        tip = git('rev-parse', 'FETCH_HEAD')
        if subprocess.run(['git', 'merge-base', '--is-ancestor', base, tip]).returncode:
            raise ValueError('main 기준 커밋 확인 불가')
        if subprocess.run(['git', 'merge-base', '--is-ancestor', mine, tip]).returncode == 0:
            return
        candidate = prepare(job, base, mine, tip)
        if candidate == tip:
            print('이미 같은 결과입니다.')
            return
        check_commit(job, tip, candidate)
        if subprocess.run(['git', 'push', 'origin', candidate + ':refs/heads/main']).returncode == 0:
            print('검증 후 게시', job, candidate[:12])
            return
        if i + 1 < attempts:
            time.sleep(5)
    raise ValueError('게시 재시도 한도 초과')


if __name__ == '__main__':
    try:
        publish(sys.argv[1])
    except (ValueError, OSError, subprocess.CalledProcessError) as e:
        sys.exit(f'자동 게시 중단 — {e}')
