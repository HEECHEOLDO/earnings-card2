"""저장된 원본은 읽기만 한다. 자동 게시와 전체 점검이 공유하는 형식·관계 검사."""
import argparse
import json
from math import isfinite
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from data_checks import financial_issue
sys.path.insert(0, str(ROOT / "tools"))
from logo_index import INDEX as LOGOS, verify_logos
from market_integrity import chart_issue, verify_prices, RETURNS, MONTHLY

COMPANY = re.compile(r'data/(?:[0-9][A-Z0-9]{5}|us/[A-Z0-9.-]+|unlisted/\d{8})\.json')
CHART = re.compile(r'data/chart/(kr|us|idx)/([^/]+)\.json')
INDEX = {'data/index.json', 'data/us/index.json', 'data/unlisted/index.json'}
COUNTED = {'data/returns.json', 'data/monthly_us.json', 'data/chart/us_list.json'}


def pairs(items):
    result = dict(items)
    if len(result) != len(items):
        raise ValueError("중복 JSON 키")
    return result


def finite(s):
    n = float(s)
    if not isfinite(n):
        raise ValueError("유한하지 않은 숫자")
    return n


def decode(raw):
    obj = json.loads(raw, object_pairs_hook=pairs, parse_float=finite, parse_constant=finite)
    if not isinstance(obj, (dict, list)):
        raise ValueError("객체 또는 배열이 아님")
    return obj


def verify_mcap(data):
    # rank.html의 국내 현재 순위 50개가 한 시장만으로 갱신되지 않도록 게시 전에 확인한다.
    stocks = data.get("stocks") if isinstance(data, dict) else None
    if not isinstance(stocks, dict) or not stocks:
        raise ValueError("시총 종목 목록 누락")
    seen = set()
    for market in ("kospi", "kosdaq"):
        rows = data.get(market)
        if not isinstance(rows, list):
            raise ValueError(market + " 시총 순위 누락")
        ordinary = 0
        for row in rows:
            code = row.get("code") if isinstance(row, dict) else None
            if not isinstance(code, str) or not re.fullmatch("[0-9][A-Z0-9]{5}", code) or code in seen:
                raise ValueError(market + " 시총 종목코드 오류 또는 중복")
            seen.add(code)
            cap = row.get("cap")
            if type(cap) not in (int, float) or not isfinite(cap) or cap <= 0:
                raise ValueError(market + " 시총 값 오류")
            stock = stocks.get(code)
            if not isinstance(stock, dict) or stock.get("m") != market or stock.get("c") != cap:
                raise ValueError(market + " 시총 순위와 종목 원본 불일치")
            ordinary += code.endswith("0")
        if ordinary < 50:
            raise ValueError(market + " 시총 순위 50종목 미달")


def verify(path, data, previous=None):
    if previous is not None and type(previous) is not type(data):
        raise ValueError("최상위 자료형 변경")
    if COMPANY.fullmatch(path):
        if data.get("code") != Path(path).stem or not (data.get('annual') or data.get('quarterly')):
            raise ValueError("종목코드 불일치 또는 실적 누락")
        for field in ('annual', 'quarterly'):
            for row in data.get(field) or []:
                for key in ('rev', 'op', 'ni', 'dps', 'dps_adj', 'payout', 'yield'):
                    val = row.get(key)
                    if val is not None and type(val) not in (float, int):
                        raise ValueError("숫자 형식 오류 " + key)
        issue = financial_issue(data, previous or {})
        if issue:
            raise ValueError(issue)
    elif path == "data/mcap.json":
        verify_mcap(data)
    elif CHART.fullmatch(path):
        issue = chart_issue(CHART.fullmatch(path)[1], data, previous)
        if issue:
            raise ValueError(issue)
    elif path in INDEX:
        rows = data['companies']
        if previous and len(rows)*10 < len(previous['companies'])*9:
            raise ValueError('실적 목록이 10% 넘게 감소해 검토 필요')
        codes = {r['code'] for r in rows}
        if not rows or len(rows) != len(codes) or len(codes) != data['count']:
            raise ValueError('실적 목록 개수 또는 중복')
        if any(not re.fullmatch('[A-Z0-9.-]+', c) or c in ('.','..') for c in codes):
            raise ValueError("목록 종목코드 형식")
    elif path in COUNTED or path in ('data/flow/index.json', 'data/holders/index.json', 'data/cash.json'):
        items = data['items']
        if not isinstance(items, dict) or not items or (path in COUNTED and len(items) != data['count']):
            raise ValueError('목록 비어 있음 또는 개수 불일치')
        old_items = (previous or {}).get('items', {})
        if old_items and len(items)*10 < len(old_items)*9:
            raise ValueError('목록이 10% 넘게 감소해 검토 필요')
        if path == 'data/returns.json':
            for code, item in items.items():
                if any(v is not None and type(v) not in (int, float) for v in item['years'].values()):
                    raise ValueError('수익률 형식 ' + code)
                old = (previous or {}).get('items', {}).get(code, {})
                if old.get('asof') and (item.get('asof') or '') < old['asof']:
                    raise ValueError('수익률 기준일 후퇴 ' + code)
    elif path == 'data/anchor.json':
        for key in ('kr', 'us'):
            if not isinstance(data[key]['items'], dict) or not data[key]['items']:
                raise ValueError('기준점 누락 ' + key)
    elif re.fullmatch(r'data/flow/(?!_)[^/]+\.json', path) and data.get('code') != Path(path).stem:
        raise ValueError('손익 흐름 종목코드 불일치')


def references(path, data):
    if path in INDEX:
        return {str(Path(path).parent / (r['code'] + '.json')) for r in data['companies']}
    if path == 'data/holders/index.json':
        return {'data/holders/' + c + '.json' for c in data['items']}
    if path in ('data/chart/us_list.json', 'data/flow/index.json'):
        prefix = 'data/chart/us/' if 'chart' in path else 'data/flow/'
        return {prefix + c + '.json' for c in data['items']}
    if path == 'data/anchor.json':
        part = data['kr']
        return {'data/chart/kr/' + c + '.json' for c in set(part['items']) | set(part.get('young', []))}
    return set()


def audit(root):
    paths = {p.relative_to(root).as_posix() for p in (root/'data').rglob('*.json')}
    indexes = INDEX | COUNTED | {'data/anchor.json', 'data/flow/index.json', 'data/holders/index.json'}
    missing = indexes - paths
    if missing:
        raise ValueError('필수 파일 누락 ' + str(sorted(missing)))
    referenced = set()
    for path in indexes:
        referenced.update(references(path, decode((root/path).read_bytes())))
    if (root/LOGOS).exists():
        verify_logos(decode((root/LOGOS).read_bytes()),
                     (p.relative_to(root).as_posix() for p in (root/'logo').glob('*/*.png')))
    verify_prices(decode((root/RETURNS).read_bytes()), decode((root/MONTHLY).read_bytes()))
    errors, skipped = [], []
    for path in sorted(paths):
        try:
            data = decode((root/path).read_bytes())
            # 상장 폐지 등으로 목록에서 제외된 보관 파일은 구문 검사만 하고 별도로 보고한다.
            if CHART.fullmatch(path) and path not in referenced and not (data.get('d') or data.get('w')):
                skipped.append(path)
                continue
            verify(path, data, data)
        except (ValueError, KeyError, TypeError, IndexError, AttributeError, OverflowError) as e:
            errors.append(f'{path}: {e}')
    errors += ['참조 파일 누락 ' + x for x in sorted(referenced - paths)]
    print(f'JSON {len(paths)}개 · 참조 경로 {len(referenced)}개 · 미사용 빈 차트 {skipped} · 문제 {len(errors)}개')
    if errors:
        raise ValueError('\n'.join(errors[:30]))


if __name__ == '__main__':
    argparse.ArgumentParser(description=__doc__).parse_args()
    audit(ROOT)
