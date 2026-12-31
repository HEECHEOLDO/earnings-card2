"""시험 (출력만): 이미 있는 비상장 로고 검증 — 공식 홈페이지 로고 그림·아이콘과 대조"""
import re, os, base64, urllib.parse, urllib.request, ssl
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36", "Accept-Language": "ko-KR,ko;q=0.9"}
CTX = ssl.create_default_context(); CTX.check_hostname = False; CTX.verify_mode = ssl.CERT_NONE
def get(u, t=15): return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=t, context=CTX).read()
def img(tag, u):
    try:
        b = get(u)
        if 150 < len(b) < 300000: print("## IMG %s %s 0 %s" % (tag, u.rsplit("/", 1)[-1][:40].replace(" ", "_"), base64.b64encode(b).decode()), flush=True)
    except Exception as e: print("## IMGERR", tag, u[:90], str(e)[:50], flush=True)
for line in open(os.path.join(ROOT, "tools", "misc_probe_codes.txt"), encoding="utf-8"):
    if not line.strip(): continue
    code, d = line.strip().split("|")[:2]
    img(code + "_fav", "https://www.google.com/s2/favicons?domain=%s&sz=256" % d)
    h = None
    for sch in ("https://", "http://"):
        u = sch + d + "/"
        try:
            raw = get(u); h = raw.decode("utf-8", "ignore"); break
        except Exception as e: err = str(e)[:50]
    if h is None:
        print("## ERR", code, d, err, flush=True); continue
    c = []
    c += re.findall(r'<img[^>]+(?:class|id|alt)=["\'][^"\']*(?:logo|로고)[^"\']*["\'][^>]*src=["\']([^"\']+)', h, re.I)
    c += re.findall(r'<img[^>]+src=["\']([^"\']+)["\'][^>]*(?:class|id|alt)=["\'][^"\']*(?:logo|로고)', h, re.I)
    c += re.findall(r'<img[^>]+src=["\']([^"\']*logo[^"\']*)', h, re.I)
    c += re.findall(r'["\'(]([^"\'()\s]*logo[^"\'()\s]*\.(?:svg|png|jpg|gif|webp))', h, re.I)
    c += re.findall(r'<meta[^>]+property=["\']og:image["\'][^>]+content=["\']([^"\']+)', h, re.I)
    c = [x for x in dict.fromkeys(urllib.parse.urljoin(u, x.strip()) for x in c) if not x.startswith("data:")][:3]
    print("## PAGE", code, u, c, flush=True)
    for k, x in enumerate(c): img("%s_v%d" % (code, k), x)
