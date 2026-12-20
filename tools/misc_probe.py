"""시험 (출력만): 알토스 CMS — AMCR·Bespin·GFFG 줄의 그림 칸"""
import re, urllib.request
u = "https://framerusercontent.com/cms/44nd3g4MxkTPNSUGrFuU/KRJMYCKYxi0haGeENcjB/owvGahTaa-chunk-default-0.framercms"
t = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0"}), timeout=40).read().decode("utf-8", "ignore")
for w in ("Allocadia", "AMCR", "Bepro", "Bespin Global", "GFFG", "Fumi"):
    i = t.find("\x00" + w) if t.find("\x00" + w) >= 0 else t.find(w)
    i = [m.start() for m in re.finditer(re.escape(w), t)]
    for j in i[:1]:
        seg = t[j - 400:j + 1400]
        print("## W", w, re.findall(r'"src":"([^"?]+)', seg), repr(seg.replace("\x00", "."))[:900], flush=True)
