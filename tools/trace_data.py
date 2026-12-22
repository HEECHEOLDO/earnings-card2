"""게시 권한과 각 화면이 읽을 수 있는 JSON 경로를 연결한다. 외부 호출·파일 변경 없음."""
import argparse
from collections import Counter, defaultdict
import json
from pathlib import Path
import re
import sys
from urllib.parse import urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parent))
from check_project import Page, ROOT
from publish_data import POLICY, allowed


def readers():
    config = json.loads((ROOT / 'config/tabs.json').read_text(encoding='utf-8'))
    direct, prefixes = defaultdict(set), defaultdict(set)
    for tab in config['tabs'] + config['utility']:
        name = tab['id']
        page = Page()
        page.feed((ROOT / (name + '.html')).read_text(encoding='utf-8'))
        sources = list(page.scripts)
        for ref in page.refs:
            u = urlsplit(ref)
            if u.scheme or u.netloc or not u.path.endswith('.js'):
                continue
            sources.append((ROOT / u.path.lstrip('/')).read_text(encoding='utf-8'))
        for source in sources:
            for literal in re.findall(r"""['"`](?:\./)?(data/[\w./-]*)['"`]""", source):
                if literal.endswith('.json'):
                    direct[literal].add(name)
                elif literal.endswith('/'):
                    prefixes[literal].add(name)
    return direct, prefixes


def trace(path, direct, prefixes):
    # 루트의 'data/' + 코드 패턴은 국내 개별 파일에 한정해 추정한다.
    candidates = set()
    for prefix, names in prefixes.items():
        if path.startswith(prefix) and (prefix != 'data/' or re.fullmatch(r'data/[0-9][A-Z0-9]{5}\.json', path)):
            candidates.update(names)
    return {'path': path, 'writers': sorted(k for k in POLICY if allowed(k, path)),
            'literal': sorted(direct.get(path, ())), 'possible': sorted(candidates - set(direct.get(path, ())))}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('paths', nargs='*', help='예: data/returns.json (생략하면 전체 집계)')
    parser.add_argument('--json', action='store_true', help='경로별 JSON 줄 출력')
    args = parser.parse_args()
    direct, prefixes = readers()
    paths = args.paths or sorted(f.relative_to(ROOT).as_posix() for f in (ROOT/'data').rglob('*.json'))
    count = Counter()
    for path in paths:
        row = trace(path, direct, prefixes)
        count[len(row['writers'])] += 1
        if args.json or args.paths:
            print(json.dumps(row, ensure_ascii=False))
    if not args.json and not args.paths:
        print(f'총 {len(paths)}개 · 담당 없음 {count[0]} · 단독 {count[1]} · 공동 {len(paths)-count[0]-count[1]}')
        print('공동은 쓰기 허용 범위가 겹치는 경로다. 실제 충돌·실행 여부는 로그를 확인한다.')


if __name__ == '__main__':
    main()
