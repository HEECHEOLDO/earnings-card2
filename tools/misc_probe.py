"""시험 (출력만): 알토스 회수 회사 표시 구조"""
import re, urllib.request
t = urllib.request.urlopen(urllib.request.Request("https://altos.vc", headers={"User-Agent": "Mozilla/5.0"}), timeout=30).read().decode("utf-8", "ignore")
i = t.find("Allocadia"); print("## ALLO", i, re.sub(r"\s+", " ", t[i - 900:i + 300]), flush=True)
print("## NAMES", sorted(set(re.findall(r'data-framer-name="([^"]+)"', t)))[:80], flush=True)
