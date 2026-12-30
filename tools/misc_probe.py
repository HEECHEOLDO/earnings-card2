"""시험 (출력만): COST 나스닥 일봉이 왜 보류되는지"""
import sys, os, json, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import collect_chart_us as U
for start in ["2016-01-01", "2015-12-01"]:
    url = "https://api.nasdaq.com/api/quote/COST/historical?assetclass=stocks&fromdate=%s&limit=9999" % start
    t = U.get(url, tries=1)
    print("## RAW", start, "len", len(t or ""), flush=True)
    if t:
        d = json.loads(t).get("data") or {}
        rows = (d.get("tradesTable") or {}).get("rows") or []
        print("## DATA", d.get("symbol"), d.get("totalRecords"), len(rows), rows[:1], rows[-1:], flush=True)
    r = U.nasdaq_bars("COST", start)
    print("## BARS", start, None if r is None else (len(r), r[:1], r[-2:]), flush=True)
