"""수집 없이 종목별 기준일을 대조한다. 시세가 다른 날은 숫자 오류로 세지 않는다."""
from collections import Counter
from datetime import date, datetime, timedelta
import json
from pathlib import Path
import re
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))

from data_checks import US_LAST_SESSION, comparable_return, positive, valid_chart


def read(path):
    with open(path, encoding="utf-8") as stream:
        return json.load(stream)


def stamp(raw):
    try:
        return date.fromisoformat(str(raw).replace("-", "")[:8])
    except ValueError:
        return None


def last(chart):
    rows = chart.get("d") or []
    return stamp(rows[-1][0]) if rows else None


def us_plan(dates, spx, yesterday, candidates, limit=8):
    """첫 수집은 기존대로. 지수와 98%가 완료되면 미갱신분만 날짜별 순환한다."""
    while yesterday.weekday() > 4:
        yesterday -= timedelta(days=1)
    if not dates or not spx or spx < yesterday:
        return None
    current = sum(bool(d and d >= yesterday) for d in dates.values())
    if current * 100 < len(dates) * 98:
        return None
    behind = sorted(c for c in candidates if c not in US_LAST_SESSION
                    and (not dates.get(c) or dates[c] < yesterday))
    if len(behind) <= limit:
        return behind
    i = yesterday.toordinal() * limit % len(behind)
    return (behind[i:] + behind[:i])[:limit]


def us_schedule(yesterday, retry):
    dates = {p.stem: last(read(p)) for p in Path('data/chart/us').glob('*.json')}
    spx = last(read('data/chart/idx/SPX.json'))
    symbols = set(read('data/chart/us_list.json')['items']) | set(dates)
    symbols = {s for s in symbols if re.fullmatch(r'[A-Z0-9][A-Z0-9.-]{0,14}', s)}
    # 수익률에서 더 최근 종가가 확인된 대상부터 처리한다.
    returns = read('data/returns.json')['items']
    active = {s for s in symbols if s not in US_LAST_SESSION and
              (stamp(returns.get(s, {}).get('asof')) or date.min) > (dates.get(s) or date.min)}
    # 기존 한도 안에서 예비 예약 한 차례만 사용한다. 셸 명령으로 전달하지 않는다.
    stale = us_plan(dates, spx, yesterday, symbols)
    if stale is None:
        return None
    if not retry:
        return []
    priority = us_plan(dates, spx, yesterday, active, limit=4)
    return list(dict.fromkeys(priority + stale))[:8]


def classify(code, item, chart_day, ref, actions, delisted):
    market = item['market']
    filed = stamp(item.get('asof'))
    if market == 'US' and code in US_LAST_SESSION:
        return 'closed'
    record = delisted.get(code, {}) if market == 'KR' else {}
    if (record.get('source') and record.get('name') == item.get('name') and chart_day and
            chart_day == stamp(record.get('last')) and stamp(record.get('delisted')) and
            ref and chart_day < stamp(record['delisted']) <= ref):
        return 'closed'
    if not filed or not chart_day:
        return 'missing'
    if filed == chart_day and (not ref or chart_day >= ref):
        return 'aligned'
    if market == 'KR' and code in actions:
        return 'action_review'
    if filed < chart_day:
        return 'returns_behind'
    if filed > chart_day:
        return 'chart_behind'
    return 'session_review'  # 거래정지, 시장 휴일, 수집 누락 등 원인 확인 전


def krx_wait(state, chart_day, ref, official):
    """기업행위 이력 때문에 거래소 정규장 종가로만 잇는 종목은, 기준일 종가가 아직 네이버 임시값이면
    바로 앞 확정 거래일에서 멈춰 있는 게 정상이다 (확정 종가가 들어오면 다음 수집에서 따라온다).
    수익률도 같은 날에 멈춰 있으면 session_review 로 나오는데, 그 경우도 같다."""
    if state not in ('chart_behind', 'session_review') or not ref or not chart_day or ref in official:
        return state
    before = [d for d in official if d < ref]
    return 'krx_wait' if before and chart_day == max(before) else state


def official_days():
    days = set()
    for p in Path('data/krx').glob('2*.json'):
        try:
            if not read(p).get('naver'):
                days.add(datetime.strptime(p.stem[:8], '%Y%m%d').date())
        except (ValueError, TypeError, AttributeError):
            continue
    return days


def audit():
    returns = read('data/returns.json')['items']
    official = official_days()
    refs = {'KR': stamp(read('data/anchor.json')['kr']['asof']),
            'US': last(read('data/chart/idx/SPX.json'))}
    actions = read('verified_actions.json')
    delisted = read('config/delisted_kr.json')
    result = {}
    for market, ref in refs.items():
        counts, exceptions, seen = Counter(), {}, set()
        for p in sorted(Path('data/chart', market.lower()).glob('*.json')):
            code = p.stem
            if not re.fullmatch(r'[0-9A-Z.-]+', code):
                continue
            seen.add(code)
            item = returns.get(code, {})
            try:
                chart = read(p)
                day = last(chart)
            except (ValueError, TypeError, AttributeError, IndexError, KeyError):
                day = None
            if item.get('market') != market:
                if not day or (ref and day < ref):
                    counts['chart_only_review'] += 1
                    exceptions[code] = ['chart_only_review', day.isoformat() if day else None, None]
                else:
                    counts['chart_only'] += 1
                continue
            state = classify(code, item, day, ref, actions, delisted)
            if market == 'KR':
                state = krx_wait(state, day, ref, official)
                # 몇 년 전에 거래가 끝난 종목(빈 차트·오래된 수익률)은 수집 대상이 아니다
                if state == 'missing' and ref and stamp(item.get('asof')) and (ref - stamp(item['asof'])).days > 180:
                    state = 'ended'
            counts[state] += 1
            if state != 'aligned':
                exceptions[code] = [state, day.isoformat() if day else None, item.get('asof')]
        # 수익률 전용 종목도 기록하되 주가 탭 수집 대상과 구분한다.
        for code, item in returns.items():
            if item.get('market') == market and code not in seen:
                counts['returns_only'] += 1
                exceptions[code] = ['returns_only', None, item.get('asof')]
        result[market] = dict(reference=ref.isoformat() if ref else None,
                              counts=dict(counts), exceptions=exceptions)
    return result


def reconcile(code, item, chart, official, actions, closed):
    """기존 검증을 통과한 같은 해의 미조정 시세만 다음 확정 종가로 연장한다."""
    if code in actions or code in closed or item.get('market') != 'KR':
        return
    if not stamp(item.get('asof')):
        return
    year = item['asof'][:4]
    proof = item.get('verified', {}).get(year)
    if not proof or proof.get('date') != item['asof'] or not valid_chart(chart):
        return
    match = comparable_return(item, chart)
    if not match:
        return
    start, prior, value, daily = match
    origins = proof.get('base_sources', proof.get('sources', []))
    if (start != proof.get('start') or round(daily, 2) != value or value != proof.get('pct')
            or not {'Naver daily', 'Yahoo Finance close'}.issubset(origins)):
        return
    rows = dict(chart['d'])
    end = max(official, default=0)
    if end <= prior or str(end)[:4] != year or not stamp(end):
        return
    if any(not positive(rows.get(d)) or rows[d] != official.get(d, {}).get(code)
           for d in (start, prior, end)):
        return
    if proof.get('prices') != [rows[start], rows[prior]]:
        return
    # 재개·권리락 등 미분류 변동과 공식-수정 단위 불일치가 있으면 전량 보류.
    prev = rows[prior]
    for d, v in chart['d']:
        if prior < d <= end:
            if not positive(v) or abs(v / prev - 1) > .10 or official.get(d, {}).get(code) != v:
                return
            prev = v
    pct = round((rows[end] / rows[start] - 1) * 100, 2)
    day = stamp(end).isoformat()
    return dict(item, asof=day, years={**item['years'], year: pct}, verified={
        **item.get('verified', {}), year: dict(date=day, start=start, prices=[rows[start], rows[end]], pct=pct,
                   sources=['data/krx/%d.json' % d for d in (start, end)],
                   previous_date=item['asof'], base_sources=origins)})


def recheck():
    from market_integrity import save_json_files, verify_prices
    data = read('data/returns.json')
    actions, closed = read('verified_actions.json'), read('config/delisted_kr.json')
    official = {}
    for path in sorted(Path('data/krx').glob('2???????.json')):
        day = stamp(path.stem)
        if day and day.weekday() < 5 and day <= date.today():
            obj = read(path)
            if not obj.get('naver') and len(obj.get('c', {})) >= 1500:
                official[int(path.stem)] = obj['c']
    if not official:
        return
    end = max(official)
    totals = Counter()
    for code, item in data['items'].items():
        if item['market'] != 'KR' or not re.fullmatch('[A-Z0-9]{6}', code):
            continue
        path = Path('data/chart/kr', code + '.json')
        if not path.is_file():
            continue
        chart = read(path)
        if not valid_chart(chart) or not chart.get('d') or code not in official[end]:
            continue
        if dict(chart['d']).get(end) != official[end][code]:
            totals['different_basis'] += 1
            continue
        fixed = reconcile(code, item, chart, official, actions, closed)
        if fixed:
            data['items'][code] = fixed
            totals['advanced'] += 1
        else:
            match = comparable_return(item, chart)
            if match and match[1] == end:
                totals['match' if abs(match[2]-match[3]) <= .01 else 'review'] += 1
            else:
                totals['different_date'] += 1
    print('정규장 대조', end, dict(totals))
    if totals['advanced']:
        verify_prices(data, read('data/monthly_us.json'))
        save_json_files({'data/returns.json': data})


if __name__ == '__main__':
    recheck()
