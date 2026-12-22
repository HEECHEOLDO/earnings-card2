"""시세 수집기, 전체 검사와 게시 후보가 공유하는 데이터 검증. 네트워크 호출 없음."""
from datetime import date
import json
import os
from pathlib import Path
import re
import tempfile

from data_checks import positive, valid_chart

RETURNS = 'data/returns.json'
MONTHLY = 'data/monthly_us.json'
PAIR = {RETURNS, MONTHLY}


def day(value):
    if not isinstance(value, str) or not re.fullmatch(r'\d{4}-\d{2}-\d{2}', value):
        raise ValueError('날짜 형식 확인')
    return date.fromisoformat(value)


def chart_issue(market, data, old=None):
    if not valid_chart(data):
        return '차트 값 또는 날짜 순서'
    for key in ('d', 'w'):
        before, after = (old or {}).get(key), data.get(key)
        if before and (not after or after[-1][0] < before[-1][0]):
            return '차트 최종일 후퇴 ' + key
    if market in ('us', 'kr'):
        if data.get('u') != ('USD' if market == 'us' else 'KRW'):
            return '통화 확인'
        if any(date(t // 10000, t // 100 % 100, t % 100).weekday() > 4
                                    for t, _ in data.get('d', [])):
            return '거래일 확인'
        if data.get('w') and data.get('d') and data['d'][-1] != data['w'][-1]:
            return '일봉·주봉 마지막 종가 불일치'
    return ''


def verify_prices(returns, monthly):
    """두 파일은 서로 다른 탭에 사용된다. 최근 종가와 원래 월봉 기준일은 하나여야 한다."""
    items, series = returns['items'], monthly['items']
    for code, row in items.items():
        if row.get('market') not in ('KR', 'US') or not row.get('years'):
            raise ValueError('시장·수익률 누락 ' + code)
        day(row['asof'])
        for year, pct in row['years'].items():
            if not re.fullmatch(r'\d{4}', year) or (pct is not None and
                    (type(pct) not in (float, int) or not -100 <= pct < float('inf'))):
                raise ValueError('연도·수익률 확인 ' + code)
        if (row['market'] == 'US' or row.get('nc')) and code not in series:
            raise ValueError('해외 월봉 누락 ' + code)
    for code, record in series.items():
        row = items.get(code, {})
        if row.get('market') != 'US':
            raise ValueError('월봉의 해외 수익률 누락 ' + code)
        start, end = day(record['s'] + '-01'), day(record['asof'])
        values = record['v']
        size = (end.year - start.year) * 12 + end.month - start.month + 1
        if not isinstance(values, list) or not values or len(values) != size or not positive(values[-1]) or any(
                v is not None and not positive(v) for v in values):
            raise ValueError('월봉 기간·금액 확인 ' + code)
        nc = row.get('nc')
        if nc != record.get('nc'):
            raise ValueError('수익률·월봉 최근 종가 불일치 ' + code)
        if nc is None:
            if day(row['asof']) != end:
                raise ValueError('수익률·월봉 기준일 불일치 ' + code)
            continue
        if (not isinstance(nc, list) or len(nc) != 3 or not positive(nc[0]) or not positive(nc[1])
                or nc[2] != row['asof'] or day(nc[2]) < end or row.get('ncb') != record['asof']
                or (row.get('av') or {}).get('asof') != record['asof']):
            raise ValueError('해외 종가 연결 기준 확인 ' + code)
        year = nc[2][:4]
        if row['ncb'][:4] == year:
            base = row['av'].get('y')
            if type(base) not in (float, int) or not -100 <= base < float('inf'):
                raise ValueError('연장 전 수익률 확인 ' + code)
            expected = round(((1 + base / 100) * (nc[1] / nc[0]) - 1) * 100, 2)
            if row['years'].get(year) != expected:
                raise ValueError('같은 연도 종가 연장 수익률 불일치 ' + code)


def save_json_files(files):
    """전체 직렬화 후 파일별로 교체한다. 두 파일의 게시 단위는 검증된 Git 커밋이다."""
    ready = {}
    try:
        for path, obj in files.items():
            path = Path(path)
            with tempfile.NamedTemporaryFile('w', dir=path.parent, prefix='.' + path.name,
                                             delete=False, encoding='utf-8') as f:
                ready[path] = f.name
                json.dump(obj, f, ensure_ascii=False, allow_nan=False, separators=(',', ':'))
            os.chmod(f.name, (path.stat().st_mode & 0o777) if path.exists() else 0o644)
        for path, tmp in ready.items():
            os.replace(tmp, path)
    finally:
        for tmp in ready.values():
            Path(tmp).unlink(missing_ok=True)
