"""시험 (출력만): dividend.com 표 페이지 넘김 주소"""
import re, urllib.request
H = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36", "Accept-Language": "en-US"}
t = urllib.request.urlopen(urllib.request.Request("https://www.dividend.com/dividend-kings/", headers=H), timeout=40).read().decode("utf-8", "ignore")
i = t.find("mp-table-row-pagination"); print("## PAG", re.sub(r"\s+", " ", t[i - 200:i + 1500]), flush=True)
for m in re.finditer(r"data-[a-z-]*(?:url|endpoint|params|query)[a-z-]*=['\"]([^'\"]{3,400})", t):
    if "cta-content" in m.group(1) or "watchlist" in m.group(1): continue
    print("## ATTR", m.group(0)[:500], flush=True)
i = t.find("Merged-SEOTable"); print("## TBL", re.sub(r"\s+", " ", t[i - 1500:i + 300]), flush=True)
