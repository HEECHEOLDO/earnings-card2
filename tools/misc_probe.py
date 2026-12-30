"""시험 (출력만): 반도호이스트크레인 공식 홈페이지 로고"""
import re, base64, urllib.parse, urllib.request
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36"}
def get(u, t=25): return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=t).read()
for u in ["http://www.bandohoist.com/", "https://www.bandohoist.com/", "http://bandohoist.com/"]:
    try:
        h = get(u).decode("utf-8", "ignore")
        c = re.findall(r'<meta[^>]+property=["\']og:image["\'][^>]+content=["\']([^"\']+)', h, re.I) + re.findall(r'<img[^>]+src=["\']([^"\']*logo[^"\']*)', h, re.I) + re.findall(r'["\']([^"\']*logo[^"\']*\.(?:svg|png|gif|jpg))', h, re.I)
        c = list(dict.fromkeys(urllib.parse.urljoin(u, x) for x in c))[:6]
        print("## PAGE", u, c, "frames", re.findall(r'<frame[^>]+src=["\']([^"\']+)', h, re.I)[:3], flush=True)
        for k, x in enumerate(c):
            try:
                raw = get(x)
                if 100 < len(raw) < 600000: print("## IMG bando_%d %s 0 %s" % (k, x.rsplit("/", 1)[-1][:40], base64.b64encode(raw).decode()), flush=True)
            except Exception as e: print("## IMGERR", x, e, flush=True)
        if c: break
    except Exception as e: print("## ERR", u, e, flush=True)
