"""시험 (출력만): 알토스 CMS 파일에서 Firecrawl·Mangomint 자리"""
import re, urllib.request
u = "https://framerusercontent.com/cms/44nd3g4MxkTPNSUGrFuU/KRJMYCKYxi0haGeENcjB/owvGahTaa-chunk-default-0.framercms"
b = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0"}), timeout=40).read()
for w in (b"Firecrawl", b"Mangomint", b"Vimcal"):
    i = b.find(w); print("## W", w, i, repr(b[max(0, i - 120):i + 200]) if i >= 0 else "", flush=True)
idx = urllib.request.urlopen(urllib.request.Request(u.replace("chunk-default-0", "indexes-default-0"), headers={"User-Agent": "Mozilla/5.0"}), timeout=40).read()
print("## IDX", len(idx), idx.find(b"Firecrawl"), flush=True)
