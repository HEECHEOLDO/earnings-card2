"""미국 지수(S&P 500·나스닥) 10년 일별 종가를 어디서 받을 수 있는지 (출력만) — 하루 등락 순위(r)용"""
import json, os, sys, urllib.parse
from datetime import date, timedelta
sys.argv = ['x']
sys.path.insert(0, os.getcwd())
import collect_chart_us as U
start = (date.today() - timedelta(days=3750)).strftime("%Y-%m-%d")
for name, sym in (("SPX", "SPX"), ("IXIC", "COMP")):
    for cls in ("index",):
        url = "https://api.nasdaq.com/api/quote/%s/historical?assetclass=%s&fromdate=%s&limit=9999" % (sym, cls, start)
        t = U.get(url, tries=2)
        try:
            rows = json.loads(t)["data"]["tradesTable"]["rows"] if t else []
        except Exception as e:  # noqa
            rows = []; print(name, "nasdaq 오류", str(e)[:80], (t or "")[:120])
        print("##", name, "nasdaq", cls, len(rows), rows[:1], rows[-1:] if rows else "", flush=True)
    for ys in ({"SPX": "^GSPC", "IXIC": "^IXIC"}[name],):
        b = U.yahoo_bars(ys, "10y", "1d")
        print("##", name, "yahoo", ys, len(b or []), (b or [None])[0], (b or [None])[-1], flush=True)
