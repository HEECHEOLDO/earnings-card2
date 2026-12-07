#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""원·달러 매매기준율(하나은행 고시, 네이버) 최근 두 달 → data/fx_kr.json  (환율 카드의 최근 값 · 오늘 값까지)

data/fx_usdkrw.json (유럽중앙은행 기준환율, 20년) 은 유럽 시간 오후에 고시돼 한국 시간으로는 하루 늦다.
환율 카드는 긴 흐름은 그 파일로, 최근 두 달은 이 파일(한국 고시 · 오늘 값 포함)로 그린다.
깃허브 Actions '원·달러 환율(오늘)' 이 평일 낮에 여러 번 돈다.
"""
import json
import sys
import urllib.request
from datetime import datetime, timedelta, timezone

OUT = "data/fx_kr.json"
H = {"User-Agent": "Mozilla/5.0 (fincard personal project)", "Referer": "https://m.stock.naver.com/"}
URL = "https://m.stock.naver.com/front-api/marketIndex/prices?category=exchange&reutersCode=FX_USDKRW&page=%d&pageSize=20"


def main():
    rates = {}
    for pg in (1, 2, 3):
        try:
            j = json.loads(urllib.request.urlopen(urllib.request.Request(URL % pg, headers=H), timeout=30).read())
        except Exception as e:                                       # noqa: BLE001
            print("  !", pg, e)
            continue
        for r in j.get("result") or []:
            try:
                rates[r["localTradedAt"][:10]] = float(r["closePrice"].replace(",", ""))
            except (KeyError, ValueError):
                pass
    if len(rates) < 10:
        print("  ! 너무 적음 — 있던 파일 그대로", len(rates))
        return 1
    now = datetime.now(timezone.utc) + timedelta(hours=9)
    doc = {"src": "하나은행 매매기준율 (네이버)", "updated": now.strftime("%Y-%m-%d %H:%M"), "rates": dict(sorted(rates.items()))}
    json.dump(doc, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    ks = sorted(rates)
    print("  %d일 · %s ~ %s · 마지막 %.2f" % (len(ks), ks[0], ks[-1], rates[ks[-1]]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
