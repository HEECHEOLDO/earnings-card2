"""시험 (출력만): 슈어디비던드 배당왕 명단 구조"""
import re, urllib.request
H = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36", "Accept-Language": "en-US"}
t = urllib.request.urlopen(urllib.request.Request("https://www.suredividend.com/dividend-kings/", headers=H), timeout=40).read().decode("utf-8", "ignore")
for w in ("Kimberly", "Gorman", "Dover"):
    for m in list(re.finditer(w, t))[:3]:
        print("## CTX", w, re.sub(r"\s+", " ", t[m.start() - 250:m.start() + 150]), flush=True)
print("## TABLES", len(re.findall(r"<table", t)), flush=True)
print("## PAREN", sorted(set(re.findall(r"\(([A-Z]{1,5}(?:\.[A-Z])?)\)", t)))[:120], flush=True)
