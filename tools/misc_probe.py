"""시험 (출력만): 새 비상장사 로고 후보 — 회사 공식 홈페이지의 로고 그림"""
import re, base64, time, urllib.parse, urllib.request
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36"}
def get(u, t=25): return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=t).read()
S = [("01086195", "https://www.ahc.co.kr/"), ("01086195", "https://ahc.co.kr/"), ("01291104", "https://www.alvolo.co.kr/"), ("01291104", "http://www.pizzaalvolo.co.kr/"),
     ("01399804", "https://www.sinjeon.co.kr/"), ("01399804", "http://sinjeon.co.kr/"), ("01246885", "https://www.vroong.com/"), ("01246885", "https://vroong.com/")]
for code, u in S:
    try:
        h = get(u).decode("utf-8", "ignore")
        c = re.findall(r'<meta[^>]+property=["\']og:image["\'][^>]+content=["\']([^"\']+)', h, re.I) + re.findall(r'<img[^>]+src=["\']([^"\']*logo[^"\']*)', h, re.I) + re.findall(r'["\']([^"\']*logo[^"\']*\.(?:svg|png))', h, re.I)
        c = list(dict.fromkeys(urllib.parse.urljoin(u, x) for x in c))[:5]
        print("## PAGE", code, u, c, flush=True)
        for k, x in enumerate(c):
            try:
                raw = get(x)
                if 100 < len(raw) < 400000: print("## IMG %s_%d %s 0 %s" % (code, k, x.rsplit("/", 1)[-1][:40], base64.b64encode(raw).decode()), flush=True)
            except Exception as e: print("## IMGERR", x, e, flush=True)
    except Exception as e:
        print("## ERR", code, u, e, flush=True)
    time.sleep(1)
