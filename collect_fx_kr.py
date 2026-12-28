#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""원·달러 매매기준율(하나은행 고시, 네이버) 최근 두 달 → data/fx_kr.json  (환율 카드의 최근 값 · 오늘 값까지)

data/fx_usdkrw.json (유럽중앙은행 기준환율, 20년) 은 유럽 시간 오후에 고시돼 한국 시간으로는 하루 늦다.
환율 카드는 긴 흐름은 그 파일로, 최근 두 달은 이 파일(한국 고시 · 오늘 값 포함)로 그린다.
깃허브 Actions '원·달러 환율(오늘)' 이 평일 낮에 여러 번 돈다.
"""
import json
import math
import os
from pathlib import Path
import sys
import urllib.request
from datetime import date, datetime, timedelta, timezone

OUT = "data/fx_kr.json"
H = {"User-Agent": "Mozilla/5.0 (fincard personal project)", "Referer": "https://m.stock.naver.com/"}
URL = "https://m.stock.naver.com/front-api/marketIndex/prices?category=exchange&reutersCode=FX_USDKRW&page=%d&pageSize=20"


def parse_page(doc, today):
    """빈 페이지나 잘못된 날짜를 정상 거래일로 덮어쓰지 않는다."""
    rows = doc.get("result")
    if doc.get("isSuccess") is False or not isinstance(rows, list) or not rows:
        raise ValueError("빈 응답")
    rates = {}
    for row in rows:
        day = row["localTradedAt"][:10]
        d = date.fromisoformat(day)
        price = float(row["closePrice"].replace(",", ""))
        if day != d.isoformat() or d > today or not math.isfinite(price) or price <= 0 or day in rates:
            raise ValueError("날짜 또는 가격 오류")
        rates[day] = price
    return rates


def main():
    now = datetime.now(timezone.utc) + timedelta(hours=9)
    out = Path(OUT)
    previous = json.loads(out.read_text(encoding="utf-8"))["rates"] if out.exists() else {}
    rates = {}
    for pg in (1, 2, 3):
        try:
            req = urllib.request.Request(URL % pg, headers=H)
            with urllib.request.urlopen(req, timeout=30) as response:
                page = parse_page(json.load(response), now.date())
            if rates and max(page) >= min(rates):
                raise ValueError("페이지 날짜 중복 또는 역순")
        except Exception as exc:
            print("::warning::환율 %d쪽 확인 실패 (%s) · 기존 자료 보존" % (pg, type(exc).__name__))
            return 1
        rates.update(page)

    dates = sorted(rates)
    # 최근 60거래일. 새 거래일로 밀려난 가장 오래된 값만 빠질 수 있다.
    if (len(rates) < max(10, len(previous)) or
            any(day >= dates[0] and day not in rates for day in previous)):
        print("::warning::환율 기준일 후퇴 또는 거래일 누락 · 기존 자료 보존")
        return 1
    doc = {"src": "하나은행 매매기준율 (네이버)", "updated": now.strftime("%Y-%m-%d %H:%M"),
           "rates": dict(sorted(rates.items()))}
    temp = out.with_suffix(".json.tmp")
    try:
        temp.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":"), allow_nan=False), encoding="utf-8")
        os.replace(temp, out)
    finally:
        temp.unlink(missing_ok=True)
    print("%d일 · %s ~ %s · 마지막 %.2f" % (len(dates), dates[0], dates[-1], rates[dates[-1]]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
