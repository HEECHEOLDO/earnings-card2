"""companiesmarketcap 회사 순위 2쪽 줄 모양 출력 (시험)"""
import re, urllib.request
UA = {"User-Agent": "Mozilla/5.0 (earnings-card2 data bot; +https://heecheoldo.github.io/earnings-card2/)"}
t = urllib.request.urlopen(urllib.request.Request("https://companiesmarketcap.com/page/2/", headers=UA), timeout=40).read().decode("utf-8", "replace")
rows = re.findall(r"<tr[^>]*>(.*?)</tr>", t, re.S)
print("tr", len(rows), "company-name", t.count("company-name"), "marketcap/", len(re.findall(r'href="/[^/"]+/marketcap/"', t)))
for r in rows[1:3] + rows[50:51]:
    print("ROW", re.sub(r"\s+", " ", r)[:1600])
