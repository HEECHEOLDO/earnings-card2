"""미국 지수(S&P 500) 10년 일별 종가를 어디서 받을 수 있는지 (출력만) — 하루 등락 순위(r)용"""
import json, os, sys
from datetime import date, timedelta
sys.argv = ['x']
sys.path.insert(0, os.getcwd())
import collect_chart_us as U
start = (date.today() - timedelta(days=3750)).strftime("%Y-%m-%d")
for sym in ("INX", "SPXX", "GSPC", "SP500", "SPX.X"):
    t = U.get("https://api.nasdaq.com/api/quote/%s/historical?assetclass=index&fromdate=%s&limit=9999" % (sym, start), tries=1)
    try: n = len(json.loads(t)["data"]["tradesTable"]["rows"])
    except Exception: n = 0
    print("## nasdaq", sym, n, flush=True)
for name, url in (("fred", "https://fred.stlouisfed.org/graph/fredgraph.csv?id=SP500"), ("stooq", "https://stooq.com/q/d/l/?s=%5Espx&i=d")):
    t = U.get(url, tries=2, accept="*/*") if "accept" in U.get.__code__.co_varnames else U.get(url, tries=2)
    ls = (t or "").strip().splitlines()
    print("## ", name, len(ls), ls[:2], ls[-1:], flush=True)
