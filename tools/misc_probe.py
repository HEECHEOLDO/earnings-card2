"""시험 (출력만): 알토스 HTML 에서 Firecrawl 주변"""
import re, urllib.request
t = urllib.request.urlopen(urllib.request.Request("https://altos.vc", headers={"User-Agent": "Mozilla/5.0"}), timeout=30).read().decode("utf-8", "ignore")
for w in ("Firecrawl", "Mangomint"):
    ms = [m.start() for m in re.finditer(w, t)]
    print("## W", w, len(ms), flush=True)
    for i in ms[:2]:
        print("## C", re.sub(r"\s+", " ", t[max(0, i - 1200):i + 300]), flush=True)
print("## CMS", sorted(set(re.findall(r"[A-Za-z0-9/_-]*\.framercms", t)))[:10], flush=True)
print("## PRELOAD", re.findall(r'<link[^>]+(?:framercms|modulepreload)[^>]*>', t)[:8], flush=True)
