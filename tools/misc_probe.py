"""시험 (출력만): 프라이머 노트에서 숨고·업스테이지 등 그림/주소"""
import re, urllib.request
t = urllib.request.urlopen(urllib.request.Request("https://www.primer.kr", headers={"User-Agent": "Mozilla/5.0"}), timeout=30).read().decode("utf-8", "ignore").replace('\\"', '"')
for w in ("숨고", "업스테이지", "번개장터"):
    i = t.find('"title":"' + w)
    print("## N", w, i, re.sub(r"\s+", " ", t[max(0, i - 1500):i + 1800]), flush=True)
