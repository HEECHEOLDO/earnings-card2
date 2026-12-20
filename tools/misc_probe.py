"""시험 (출력만): 슈어디비던드 배당왕 글의 '몇 년 연속' 문장"""
import re, urllib.request
H = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36"}
r = urllib.request.urlopen(urllib.request.Request("https://www.suredividend.com/dividend-kings-dov/", headers=H), timeout=30)
print("## FINAL", r.geturl(), flush=True)
tx = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", r.read().decode("utf-8", "ignore")))
for m in re.finditer(r"(\d{2}) (?:consecutive |straight )?years", tx):
    print("## S", tx[max(0, m.start() - 260):m.end() + 20], flush=True)
