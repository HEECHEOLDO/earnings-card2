"""미국 일봉을 모으는 동안 게시된 연간 수익률·월봉을 동기화 직전에 다시 읽는다."""
from pathlib import Path
import re
import subprocess
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from publish_data import code_conflicts, git, diff, decode, verify, verify_prices, RETURNS, MONTHLY, PAIR


def check_additions(monthly, previous):
    from collect_chart_us import checked_history
    old, new = previous['items'], monthly['items']
    if old.keys() - new.keys():
        raise ValueError('일봉 수집 중 월봉 종목 삭제')
    added = new.keys() - old.keys()
    if not added:
        return
    listed = decode(Path('data/chart/us_list.json').read_bytes())['items']
    for code in sorted(added):
        if not re.fullmatch(r'[A-Z0-9][A-Z0-9.-]*', code) or code not in listed:
            raise ValueError('새 월봉 종목의 일봉 확인 필요')
        path = Path('data/chart/us') / (code + '.json')
        chart = decode(path.read_bytes())
        verify(str(path), chart)
        days, weeks = chart['d'], chart['w']
        if not days or not weeks or checked_history(new, code, days, weeks) != (days, weeks):
            raise ValueError('새 월봉으로 일봉·주봉 재검토 필요 ' + code)
    print('신규 월봉과 기존 차트 대조 통과', len(added))


def chart_conflicts(upstream):
    """게시와 같은 파이썬 의존성 규칙을 쓰되 일봉의 입력과 알 수 없는 경로는 보호한다."""
    blocked = code_conflicts('collect_chart_us', upstream)
    for path in upstream:
        if path.endswith('.py'):
            continue  # 위에서 확인
        if path.startswith('data/') and path.endswith('.json'):
            if path.startswith('data/chart/') or path in ('data/us/index.json', 'data/mcap_us.json'):
                blocked.add(path)
        elif not (path in ('WORKLOG.md', 'AGENTS.md', 'CLAUDE.md', 'config/tabs.json')
                  or (path.startswith('docs/') and path.endswith('.md'))
                  or (path.startswith('logo/') and path.endswith('.png'))
                  or (path.startswith('assets/styles/') and path.endswith('.css'))
                  or ('/' not in path and path.endswith('.html'))):
            blocked.add(path)
    return blocked


def refresh():
    git('fetch', '--no-tags', 'origin', 'main')
    tip = git('rev-parse', 'FETCH_HEAD')
    upstream = diff('HEAD', tip)
    if not upstream & PAIR:
        return
    # 이 시점에는 두 파일이 아직 동기화 전이다. 재계산 결과나 미커밋 자료는 덮지 않는다.
    if git('status', '--porcelain', '--', *sorted(PAIR)):
        raise ValueError('동기화 전 수익률·월봉에 로컬 변경이 있음')
    # 코드, 종목 목록, 차트가 함께 바뀌면 이전 기준으로 모은 일봉을 섞지 않는다.
    conflicts = chart_conflicts(upstream)
    if conflicts:
        raise ValueError('동기화 중 코드 또는 일봉 관련 파일이 동시 변경됨 ' + str(sorted(conflicts)[:5]))
    if any(not git('ls-tree', tip, '--', p).startswith('100644 blob ') for p in PAIR):
        raise ValueError('수익률·월봉 원본 누락 또는 파일 모드 변경')
    returns, monthly = (decode(git('show', tip + ':' + p, raw=True)) for p in (RETURNS, MONTHLY))
    previous = decode(git('show', 'HEAD:' + MONTHLY, raw=True))
    verify(RETURNS, returns, decode(git('show', 'HEAD:' + RETURNS, raw=True)))
    verify(MONTHLY, monthly, previous)
    verify_prices(returns, monthly)
    check_additions(monthly, previous)
    for code, item in previous['items'].items():
        if any(item.get(k) != monthly['items'][code].get(k) for k in ('s', 'v', 'asof', 'n')):
            raise ValueError('일봉 검증에 사용한 월봉 변경 ' + code)
    # 분기·강제 전환 금지. 로컬의 새 일봉은 그대로 두고 그 위에서 sync_nc를 한 번만 실행한다.
    git('merge', '--ff-only', tip)
    print('미국 일봉 동기화 기준 갱신', tip[:12])


if __name__ == '__main__':
    try:
        refresh()
    except (ValueError, OSError, subprocess.CalledProcessError, KeyError, TypeError) as error:
        reason = str(error) if isinstance(error, ValueError) else type(error).__name__
        sys.exit('미국 일봉 동기화 보류 — ' + reason)
