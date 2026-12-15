"""금·은 과거 연말 가격 원본 찾기 시험 — 출력만"""
import urllib.request
UA = {"User-Agent": "Mozilla/5.0 (earnings-card2 data bot)"}
for u in ["https://fred.stlouisfed.org/graph/fredgraph.csv?id=GOLDAMGBD228NLBM&cosd=1995-12-01&coed=1996-01-10",
          "https://fred.stlouisfed.org/graph/fredgraph.csv?id=SLVPRUSD&cosd=1995-12-01&coed=1996-01-10",
          "https://stooq.com/q/d/l/?s=xauusd&i=y", "https://stooq.com/q/d/l/?s=xagusd&i=y",
          "https://companiesmarketcap.com/gold/price/", "https://www.cnbc.com/quotes/@GC.1",
          "https://ts-api.cnbc.com/harmony/app/bars/@GC.1/1Y/19950101000000/20151231000000/adjusted/EST5EDT.json"]:
    try:
        t = urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=40).read().decode("utf-8", "replace")
        print("##", u, len(t), repr(t[:300]))
    except Exception as e:
        print("##", u, "오류", e)
