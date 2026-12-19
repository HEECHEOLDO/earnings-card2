"""시험 (출력만): 야후 일별 전체 기간 배당 기록 — 연속 인상 연수 계산이 되는지"""
import json, os, sys
from datetime import datetime, timezone
sys.argv = ['x']
sys.path.insert(0, os.getcwd())
import collect_us as U
for s in ("KO", "PG", "JNJ", "MMM", "T", "XOM", "LOW", "O"):
    for host in ("query1", "query2"):
        r = U.get("https://%s.finance.yahoo.com/v8/finance/chart/%s?period1=-2208988800&period2=1799999999&interval=1d&events=div%%7Csplit" % (host, s), tries=2)
        if r: break
    try:
        res = json.loads(r)["chart"]["result"][0]; ev = (res.get("events") or {})
        xs = sorted((datetime.fromtimestamp(int(k), timezone.utc).strftime("%Y-%m-%d"), v["amount"]) for k, v in (ev.get("dividends") or {}).items())
        sp = sorted((datetime.fromtimestamp(int(k), timezone.utc).strftime("%Y-%m-%d"), v.get("splitRatio")) for k, v in (ev.get("splits") or {}).items())
        print("## YDIV", s, "n", len(xs), "first", xs[:3], "last", xs[-6:], "splits", sp, "firstTrade", res["meta"].get("firstTradeDate"), flush=True)
    except Exception as e:  # noqa
        print("## YDIV", s, "오류", str(e)[:80], (r or "")[:150], flush=True)
