"""시험 (출력만): 로고 없는 비상장사 — DART 회사 홈페이지(hm_url)에서 로고 후보 그림"""
import re, os, sys, base64, urllib.parse, urllib.request, ssl
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
import collect as C
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36", "Accept-Language": "ko-KR,ko;q=0.9"}
CTX = ssl.create_default_context(); CTX.check_hostname = False; CTX.verify_mode = ssl.CERT_NONE
def get(u, t=15):
    return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=t, context=CTX).read()
rows = [l.strip().split("|") for l in open(os.path.join(ROOT, "tools", "misc_probe_codes.txt"), encoding="utf-8") if l.strip()]
for code, name in rows:
    j = C.api_get("company.json", {"corp_code": code}) or {}
    u = (j.get("hm_url") or "").strip()
    print("## HM", code, name, repr(u), flush=True)
    if not u:
        continue
    if not u.startswith("http"):
        u = "http://" + u
    try:
        raw = get(u)
        h = raw.decode("utf-8", "ignore")
        if "euc-kr" in h[:2000].lower():
            h = raw.decode("euc-kr", "ignore")
        fin = u
    except Exception as e:
        print("## ERR", code, u, str(e)[:80], flush=True); continue
    c = []
    c += re.findall(r'<img[^>]+(?:class|id|alt)=["\'][^"\']*(?:logo|로고)[^"\']*["\'][^>]*src=["\']([^"\']+)', h, re.I)
    c += re.findall(r'<img[^>]+src=["\']([^"\']+)["\'][^>]*(?:class|id|alt)=["\'][^"\']*(?:logo|로고)', h, re.I)
    c += re.findall(r'<img[^>]+src=["\']([^"\']*logo[^"\']*)', h, re.I)
    c += re.findall(r'["\'(]([^"\'()\s]*logo[^"\'()\s]*\.(?:svg|png|jpg|gif|webp))', h, re.I)
    c += re.findall(r'<meta[^>]+property=["\']og:image["\'][^>]+content=["\']([^"\']+)', h, re.I)
    c += re.findall(r'<link[^>]+rel=["\'][^"\']*apple-touch-icon[^"\']*["\'][^>]+href=["\']([^"\']+)', h, re.I)
    c = [x for x in dict.fromkeys(urllib.parse.urljoin(fin, x.strip()) for x in c) if not x.startswith("data:")][:4]
    print("## PAGE", code, c, flush=True)
    for k, x in enumerate(c):
        try:
            b = get(x)
            if 150 < len(b) < 250000:
                print("## IMG %s_%d %s 0 %s" % (code, k, x.rsplit("/", 1)[-1][:40].replace(" ", "_"), base64.b64encode(b).decode()), flush=True)
        except Exception as e:
            print("## IMGERR", code, x[:100], str(e)[:60], flush=True)
