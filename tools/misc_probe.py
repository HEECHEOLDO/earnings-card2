"""시험 (출력만): 로고 없는 비상장사 — 공용(Commons) 검색 + 홈페이지 로고 후보"""
import re, os, json, base64, urllib.parse, urllib.request, ssl
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36", "Accept-Language": "ko-KR,ko;q=0.9"}
WUA = {"User-Agent": "earnings-card2-logo-probe/1.0 (github.com/HEECHEOLDO/earnings-card2)"}
CTX = ssl.create_default_context(); CTX.check_hostname = False; CTX.verify_mode = ssl.CERT_NONE
def get(u, h=UA, t=15): return urllib.request.urlopen(urllib.request.Request(u, headers=h), timeout=t, context=CTX).read()
def img(tag, u, h=UA):
    try:
        b = get(u, h)
        if 150 < len(b) < 250000: print("## IMG %s %s 0 %s" % (tag, u.rsplit("/", 1)[-1][:40].replace(" ", "_"), base64.b64encode(b).decode()), flush=True)
    except Exception as e: print("## IMGERR", tag, u[:90], str(e)[:50], flush=True)
for line in open(os.path.join(ROOT, "tools", "misc_probe_codes.txt"), encoding="utf-8"):
    if not line.strip(): continue
    code, q, doms = line.strip().split("|")
    if re.search(r"[A-Za-z]", q):
        try:
            r = json.loads(get("https://commons.wikimedia.org/w/api.php?action=query&format=json&list=search&srnamespace=6&srlimit=3&srsearch=" + urllib.parse.quote(q), WUA))
            fs = [x["title"] for x in r["query"]["search"]]
            print("## CM", code, q, fs, flush=True)
            for k, f in enumerate(fs[:2]):
                img("%s_c%d" % (code, k), "https://commons.wikimedia.org/wiki/Special:FilePath/" + urllib.parse.quote(f[5:]) + "?width=500", WUA)
        except Exception as e: print("## CMERR", code, e, flush=True)
    for d in doms.split(","):
        u = "https://" + d.strip() + "/"
        try:
            raw = get(u); h = raw.decode("utf-8", "ignore")
            if "euc-kr" in h[:3000].lower(): h = raw.decode("euc-kr", "ignore")
        except Exception as e:
            try:
                u = "http://" + d.strip() + "/"; raw = get(u); h = raw.decode("utf-8", "ignore")
            except Exception as e2:
                print("## ERR", code, d, str(e2)[:60], flush=True); continue
        c = []
        c += re.findall(r'<img[^>]+(?:class|id|alt)=["\'][^"\']*(?:logo|로고)[^"\']*["\'][^>]*src=["\']([^"\']+)', h, re.I)
        c += re.findall(r'<img[^>]+src=["\']([^"\']+)["\'][^>]*(?:class|id|alt)=["\'][^"\']*(?:logo|로고)', h, re.I)
        c += re.findall(r'<img[^>]+src=["\']([^"\']*logo[^"\']*)', h, re.I)
        c += re.findall(r'["\'(]([^"\'()\s]*logo[^"\'()\s]*\.(?:svg|png|jpg|gif|webp))', h, re.I)
        c += re.findall(r'<meta[^>]+property=["\']og:image["\'][^>]+content=["\']([^"\']+)', h, re.I)
        c += re.findall(r'<link[^>]+rel=["\'][^"\']*apple-touch-icon[^"\']*["\'][^>]+href=["\']([^"\']+)', h, re.I)
        c = [x for x in dict.fromkeys(urllib.parse.urljoin(u, x.strip()) for x in c) if not x.startswith("data:")][:4]
        print("## PAGE", code, u, c, flush=True)
        for k, x in enumerate(c): img("%s_s%d" % (code, k), x)
        if c: break
