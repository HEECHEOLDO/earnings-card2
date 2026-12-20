"""시험 (출력만): 미국 상장사 전체 + 시가총액 목록 받을 곳"""
import json, urllib.request, time
H = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36", "Accept": "application/json", "Origin": "https://www.nasdaq.com", "Referer": "https://www.nasdaq.com/"}
def get(u, h=H, to=40):
    t0 = time.time()
    try:
        b = urllib.request.urlopen(urllib.request.Request(u, headers=h), timeout=to).read(); return b, time.time() - t0
    except Exception as e:
        return str(e).encode(), time.time() - t0
for ex in ("nasdaq", "nyse"):
    b, dt = get("https://api.nasdaq.com/api/screener/stocks?tableonly=true&limit=10000&exchange=%s&download=true" % ex)
    print("## NQ", ex, len(b), round(dt, 1), b[:200], flush=True)
    try:
        rows = json.loads(b)["data"]["rows"]
        big = [r for r in rows if (r.get("marketCap") or "0").replace(",", "").replace(".", "").isdigit() and float(r["marketCap"] or 0) >= 2e9]
        us = [r for r in big if r.get("country") == "United States"]
        print("## ROWS", len(rows), "2B+", len(big), "US", len(us), rows[0], flush=True)
    except Exception as e:
        print("## PARSE", e, flush=True)
b, dt = get("https://www.sec.gov/files/company_tickers_exchange.json", {"User-Agent": "earnings-card research contact@example.com"})
print("## SEC", len(b), round(dt, 1), b[:150], flush=True)
b, dt = get("https://en.wikipedia.org/wiki/List_of_S%26P_400_companies", {"User-Agent": "Mozilla/5.0"})
print("## SP400", len(b), round(dt, 1), flush=True)
