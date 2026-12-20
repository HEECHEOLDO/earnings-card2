"""시험 (출력만): SEC frames(발행주식수·분기 순이익) + 야후 spark(여러 종목 값) 되는지"""
import json, urllib.request, time
SEC = {"User-Agent": "earnings-card research hcdo@example.com"}
def get(u, h=SEC, to=60):
    t0 = time.time()
    try:
        return urllib.request.urlopen(urllib.request.Request(u, headers=h), timeout=to).read(), round(time.time() - t0, 1)
    except Exception as e:
        return str(e).encode(), round(time.time() - t0, 1)
for u in ["https://data.sec.gov/api/xbrl/frames/dei/EntityCommonStockSharesOutstanding/shares/CY2026Q3I.json",
          "https://data.sec.gov/api/xbrl/frames/us-gaap/NetIncomeLoss/USD/CY2026Q2.json",
          "https://data.sec.gov/api/xbrl/frames/us-gaap/NetIncomeLoss/USD/CY2026Q3.json"]:
    b, dt = get(u)
    try:
        j = json.loads(b); print("## FR", u[-60:], dt, len(j["data"]), j["data"][0], flush=True)
    except Exception:
        print("## FR", u[-60:], dt, b[:150], flush=True)
Y = {"User-Agent": "Mozilla/5.0"}
b, dt = get("https://query1.finance.yahoo.com/v7/finance/spark?symbols=AAPL,MSFT,BRK-B,KVUE,CAVA&range=5d&interval=1d", Y)
print("## SPARK", dt, b[:400], flush=True)
b, dt = get("https://query2.finance.yahoo.com/v8/finance/chart/CAVA?range=5d&interval=1d", Y)
print("## CHART", dt, b[:300], flush=True)
