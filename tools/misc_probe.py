"""시험 (출력만): 알토스 포트폴리오 로고·링크"""
import re, urllib.request
H = {"User-Agent": "Mozilla/5.0"}
for u in ["https://altos.vc", "https://altos.vc/portfolio", "https://altos.vc/companies"]:
    try:
        t = urllib.request.urlopen(urllib.request.Request(u, headers=H), timeout=30).read().decode("utf-8", "ignore")
    except Exception as e:
        print("## ERR", u, e, flush=True); continue
    print("## URL", u, len(t), "imgs", len(re.findall(r"<img", t)), flush=True)
    i = t.find("Achilles"); print("## A", re.sub(r"\s+", " ", t[max(0, i - 2500):i + 200]), flush=True)
    print("## HREF", sorted(set(re.findall(r'href="(https?://[^"]+)"', t)))[:80], flush=True)
