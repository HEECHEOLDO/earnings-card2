"""companiesmarketcap 자산 순위에서 비트코인 줄 모양 출력 (시험)"""
import re, urllib.request
UA = {"User-Agent": "Mozilla/5.0 (earnings-card2 data bot; +https://heecheoldo.github.io/earnings-card2/)"}
t = urllib.request.urlopen(urllib.request.Request("https://companiesmarketcap.com/assets-by-market-cap/", headers=UA), timeout=40).read().decode("utf-8", "replace")
for r in re.findall(r"<tr[^>]*>(.*?)</tr>", t, re.S):
    if "Bitcoin" in r or "Ethereum" in r:
        print("ROW", re.sub(r"\s+", " ", r)[:1400])
