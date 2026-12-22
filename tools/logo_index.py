"""실제 배포하는 PNG 경로에서 스크리닝용 로고 목록을 만든다."""
import argparse
from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from market_integrity import save_json_files

INDEX = 'data/logos.json'


def inventory(paths):
    result = {'kr': [], 'us': []}
    for path in paths:
        parts = path.split('/')
        if (len(parts) == 3 and parts[0] == 'logo' and parts[1] in result
                and parts[2].endswith('.png')):
            result[parts[1]].append(parts[2][:-4])
    return {market: sorted(codes) for market, codes in result.items()}


def verify_logos(index, files):
    for market, actual in inventory(files).items():
        if not actual or actual != index.get(market):
            raise ValueError(f'{market} 로고 목록과 PNG 불일치')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write', action='store_true')
    args = parser.parse_args()
    path = ROOT / INDEX
    data = json.loads(path.read_text(encoding='utf-8'))
    files = [p.relative_to(ROOT).as_posix() for market in ('kr','us')
             for p in (ROOT/'logo'/market).glob('*.png') if p.is_file()]
    actual = inventory(files)
    for market, codes in actual.items():
        if not codes:
            raise ValueError('로고 폴더 누락 ' + market)
        print(market, len(codes), '추가', len(set(codes)-set(data[market])),
              '제외', len(set(data[market])-set(codes)))
    if args.write and any(data[m] != actual[m] for m in actual):
        data.update(actual, updated=datetime.now(timezone(timedelta(hours=9))).date().isoformat())
        save_json_files({path: data})
    verify_logos(data, files)


if __name__ == '__main__':
    main()
