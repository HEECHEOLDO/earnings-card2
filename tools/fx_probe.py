#!/usr/bin/env python3
"""시험: 네이버 원·달러 매매기준율(오늘 포함) 받기"""
import json
import urllib.request
H = {"User-Agent": "Mozilla/5.0", "Referer": "https://m.stock.naver.com/"}
for u in ["https://m.stock.naver.com/front-api/marketIndex/prices?category=exchange&reutersCode=FX_USDKRW&page=1&pageSize=20",
          "https://api.stock.naver.com/marketindex/exchange/FX_USDKRW",
          "https://m.stock.naver.com/front-api/marketIndex/productDetail?category=exchange&reutersCode=FX_USDKRW"]:
    try:
        t = urllib.request.urlopen(urllib.request.Request(u, headers=H), timeout=30).read().decode("utf-8", "replace")
        print("==", u, "\n", t[:900])
    except Exception as e:  # noqa: BLE001
        print("==", u, "!", e)
