"""시험 (출력만): 일봉이 늦은 국내 종목 — 네이버 일봉(거래량 포함)과 거래정지 여부"""
import re, sys, urllib.request
UA = {"User-Agent": "Mozilla/5.0"}
codes = open(__file__.replace("misc_probe.py", "misc_probe_codes.txt")).read().split()
for c in codes:
    try:
        u = "https://fchart.stock.naver.com/sise.nhn?symbol=%s&timeframe=day&count=6&requestType=0" % c
        t = urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=20).read().decode("euc-kr", "ignore")
        rows = re.findall(r'data="([^"]+)"', t)
        m = urllib.request.urlopen(urllib.request.Request("https://m.stock.naver.com/api/stock/%s/basic" % c, headers=UA), timeout=20).read().decode()
        st = re.findall(r'"(tradeStopType|stockEndType|marketStatus)":\{?"?([^,}]*)', m)[:4]
        print("## NV", c, rows[-3:], st, flush=True)
    except Exception as e: print("## ERR", c, e, flush=True)
