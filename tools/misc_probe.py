"""시험 (출력만): dividendvision 표 행"""
import re, urllib.request
H = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36"}
t = urllib.request.urlopen(urllib.request.Request("https://www.dividendvision.com/lists/dividend-champions", headers=H), timeout=40).read().decode("utf-8", "ignore")
trs = re.findall(r"<tr.*?</tr>", t, re.S)
for x in trs[:4] + trs[-3:]:
    print("## RAW", re.sub(r"\s+", " ", x)[:1200], flush=True)
