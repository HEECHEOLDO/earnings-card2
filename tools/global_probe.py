"""companiesmarketcap 자산 순위·연말 시총 표 읽기 시험 — 출력만 (저장 안 함)"""
import re, sys, urllib.request, html
UA = {"User-Agent": "Mozilla/5.0 (earnings-card2 data bot; +https://heecheoldo.github.io/earnings-card2/)"}
def get(u):
    return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=40).read().decode("utf-8", "replace")
for u in ["https://companiesmarketcap.com/assets-by-market-cap/", "https://companiesmarketcap.com/general-electric/marketcap/",
          "https://companiesmarketcap.com/bitcoin/marketcap/", "https://companiesmarketcap.com/silver/marketcap/"]:
    try:
        t = get(u)
        print("##", u, len(t))
        rows = re.findall(r"<tr.*?</tr>", t, re.S)
        print("  tr", len(rows))
        for r in rows[:6] + rows[-3:]:
            print("   ", re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " | ", r)))[:300])
        m = re.search(r"<tr[^>]*>.*?</tr>", t, re.S)
        if m: print("  RAW", m.group(0)[:1500])
    except Exception as e:
        print("##", u, "오류", e)
