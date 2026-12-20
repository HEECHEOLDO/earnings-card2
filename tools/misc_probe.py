"""시험 (출력만): dividendvision 배당 챔피언 표 구조"""
import re, urllib.request
H = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36"}
r = urllib.request.urlopen(urllib.request.Request("https://www.dividendvision.com/lists/dividend-champions", headers=H), timeout=40)
t = r.read().decode("utf-8", "ignore"); print("## LEN", r.geturl(), len(t), flush=True)
for w in ("AWR", "Dover", "GPC"):
    i = t.find(w); print("## CTX", w, re.sub(r"\s+", " ", t[max(0, i - 700):i + 700]), flush=True)
print("## TR", t.count("<tr"), flush=True)
