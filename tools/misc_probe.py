"""시험 (출력만): 배당왕 목록 공개 사이트 구조"""
import re, urllib.request
H = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36", "Accept-Language": "en-US"}
for u in ["https://www.dividend.com/dividend-kings/", "https://www.dividend.com/dividend-champions/", "https://www.suredividend.com/dividend-kings/"]:
    try:
        t = urllib.request.urlopen(urllib.request.Request(u, headers=H), timeout=40).read().decode("utf-8", "ignore")
    except Exception as e:
        print("## ERR", u, e, flush=True); continue
    print("## URL", u, len(t), flush=True)
    i = t.find("Medtronic"); print("## CTX", re.sub(r"\s+", " ", t[max(0, i - 1500):i + 600]), flush=True)
    print("## JSONS", re.findall(r'(?:api|json)[^"\' ]{0,120}', t)[:30], flush=True)
    print("## XLSX", re.findall(r'https?://[^"\' ]+\.(?:xlsx|csv)', t)[:10], flush=True)
    print("## NTICK", len(set(re.findall(r'/stocks/[a-z-]+/[a-z-]+/([a-z.-]+)/', t))), sorted(set(re.findall(r'/stocks/[a-z-]+/[a-z-]+/([a-z.-]+)/', t)))[:100], flush=True)
