#!/usr/bin/env python3
"""시험: 코인 시세 — CNBC 기호와 업비트(원화) 일봉이 닿는지·몇 년 치인지"""
import json
import os
import sys
import urllib.request
sys.path.insert(0, os.getcwd())
from collect_chart_us import cnbc_bars  # noqa: E402

for s in ["BTC.CM=", "ETH.CM=", "XRP.CM=", "SOL.CM=", "DOGE.CM=", "BNB.CM=", "ADA.CM=", "USDT.CM="]:
    for rng in ("1Y", "5Y", "ALL"):
        b = cnbc_bars(s, rng)
        print(s, rng, (len(b), b[0], b[-1]) if b else None)
for m in ["KRW-BTC", "KRW-ETH", "KRW-XRP", "KRW-SOL", "KRW-DOGE"]:
    try:
        r = urllib.request.urlopen(urllib.request.Request("https://api.upbit.com/v1/candles/days?market=%s&count=200" % m, headers={"User-Agent": "Mozilla/5.0"}), timeout=30).read()
        j = json.loads(r)
        print("upbit", m, len(j), j[-1]["candle_date_time_kst"], j[0]["candle_date_time_kst"], j[0]["trade_price"])
    except Exception as e:  # noqa: BLE001
        print("upbit", m, "!", e)
for c in ["bitcoin", "ethereum", "ripple", "solana", "dogecoin"]:
    try:
        r = urllib.request.urlopen(urllib.request.Request("https://api.coingecko.com/api/v3/coins/%s?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false" % c, headers={"User-Agent": "Mozilla/5.0"}), timeout=30).read()
        print("gecko", c, json.loads(r)["image"]["large"])
    except Exception as e:  # noqa: BLE001
        print("gecko", c, "!", e)
