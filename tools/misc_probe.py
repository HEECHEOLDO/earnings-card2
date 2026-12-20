"""시험 (출력만): 1996~1998 원/달러 달마다 환율 받을 곳"""
import re, urllib.request
H = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36"}
for u in ["https://www.federalreserve.gov/releases/h10/hist/dat96_ko.htm",
          "https://www.federalreserve.gov/releases/h10/hist/dat00_ko.htm",
          "https://www.federalreserve.gov/datadownload/Output.aspx?rel=H10&series=8d3e9a7f8d6a8b8fbc5a5f0f9d4e0a1c&lastobs=&from=01/01/1996&to=12/31/1998&filetype=csv&label=include&layout=seriescolumn",
          "https://fred.stlouisfed.org/graph/fredgraph.csv?id=EXKOUS",
          "https://api.stlouisfed.org/fred/series/observations?series_id=DEXKOUS&file_type=json",
          "https://www.investing.com/currencies/usd-krw-historical-data",
          "https://query1.finance.yahoo.com/v8/finance/chart/KRW=X?period1=820454400&period2=946598400&interval=1mo"]:
    try:
        r = urllib.request.urlopen(urllib.request.Request(u, headers=H), timeout=40); t = r.read().decode("utf-8", "ignore")
        i = t.find("1997"); print("## OK", u[:90], len(t), re.sub(r"\s+", " ", t[i:i + 300]) if i >= 0 else t[:200], flush=True)
    except Exception as e:
        print("## ERR", u[:90], e, flush=True)
