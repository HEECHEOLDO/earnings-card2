"""국내 일봉·기준점에서 함께 쓰는 요청 기간과 마감 시각 검사. 네트워크 호출 없음."""
from datetime import date, timedelta
from math import isfinite


def closed_day(now):
    """서울 시각 기준 수집 상한. 실제 거래 여부는 원문 날짜로 확인한다."""
    day = now.date()
    if (now.hour, now.minute) < (15, 40):
        day -= timedelta(days=1)
    while day.weekday() >= 5:
        day -= timedelta(days=1)
    return day


def price_rows(rows, start, end):
    """요청 밖의 일봉이 현재가·주봉·기준점에 섞이지 않도록 파싱 단계에서 제한한다."""
    prices = {}
    for row in rows[1:]:
        try:
            if not isinstance(row, (list, tuple)) or isinstance(row[4], bool):
                continue
            stamp = str(row[0])[:8]
            if not start <= stamp <= end or len(stamp) != 8 or not stamp.isdigit():
                continue
            date.fromisoformat(stamp)
            value = float(row[4])
        except (TypeError, IndexError, KeyError, ValueError, OverflowError):
            continue
        if isfinite(value) and value > 0:
            if stamp in prices and prices[stamp] != value:
                return None
            prices[stamp] = value
    return sorted(prices.items())
