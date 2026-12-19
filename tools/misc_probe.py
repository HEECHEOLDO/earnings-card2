"""시험 (출력만): ① SEC 에 스페이스X·앤트로픽 티커·CIK·재무 ② 야후 배당 전체 기록 ③ DART 세이펜 고유번호"""
import json, os, sys, re
sys.argv = ['x']
sys.path.insert(0, os.getcwd())
import collect_us as U
t = U.get(U.SEC_TICKERS)
d = json.loads(t)
for v in d.values():
    if re.search(r"SPACE EXPLORATION|SPACEX|ANTHROPIC", v["title"], re.I):
        print("## SEC", v, flush=True)
        cik = "%010d" % v["cik_str"]
        f = U.get("https://data.sec.gov/api/xbrl/companyfacts/CIK%s.json" % cik)
        if f:
            fj = json.loads(f); g = fj.get("facts", {}).get("us-gaap", {})
            for k in ("Revenues", "RevenueFromContractWithCustomerExcludingAssessedTax", "OperatingIncomeLoss", "NetIncomeLoss"):
                u = (g.get(k) or {}).get("units", {}).get("USD") or []
                print("##  ", k, len(u), [(x.get("fy"), x.get("fp"), x.get("form"), x.get("start"), x.get("end"), x.get("val")) for x in u[-6:]], flush=True)
        else:
            print("##   companyfacts 없음", flush=True)
for s in ("KO", "PG", "JNJ", "MMM", "T", "XOM"):
    url = "https://query1.finance.yahoo.com/v8/finance/chart/%s?range=max&interval=1mo&events=div" % s
    r = U.get(url, tries=2)
    try:
        ev = json.loads(r)["chart"]["result"][0]["events"]["dividends"]
        xs = sorted((int(k), v["amount"]) for k, v in ev.items())
        print("## YDIV", s, len(xs), xs[:2], xs[-2:], flush=True)
    except Exception as e:  # noqa
        print("## YDIV", s, "오류", str(e)[:80], (r or "")[:100], flush=True)
    n = U.get("https://api.nasdaq.com/api/quote/%s/dividends?assetclass=stocks" % s, tries=2)
    try:
        rows = json.loads(n)["data"]["dividends"]["rows"]
        print("## NDIV", s, len(rows), rows[-1:], flush=True)
    except Exception as e:  # noqa
        print("## NDIV", s, "오류", str(e)[:80], flush=True)
