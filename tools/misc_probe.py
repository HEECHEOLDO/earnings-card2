"""시험 (출력만, probe 가지에서만): 로고 대조용 그림 — 앱스토어·위키백과·홈페이지"""
import re, os, json, base64, urllib.parse, urllib.request, ssl
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36", "Accept-Language": "ko-KR,ko;q=0.9"}
CTX = ssl.create_default_context(); CTX.check_hostname = False; CTX.verify_mode = ssl.CERT_NONE
def get(u, t=15): return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=t, context=CTX).read()
def img(tag, u):
    try:
        b = get(u)
        if 150 < len(b) < 400000: print("## IMG %s %s 0 %s" % (tag, u.rsplit("/", 1)[-1][:40].replace(" ", "_"), base64.b64encode(b).decode()), flush=True)
    except Exception as e: print("## IMGERR", tag, u[:90], str(e)[:50], flush=True)
def app(code, q):
    try:
        r = json.loads(get("https://itunes.apple.com/search?country=kr&entity=software&limit=3&term=" + urllib.parse.quote(q)))
    except Exception as e:
        print("## ERR", code, q, str(e)[:50], flush=True); return
    for k, a in enumerate(r.get("results", [])[:3]):
        print("## APP", code, q, "|", a.get("trackName"), "|", a.get("sellerName"), "|", a.get("artistName"), "|", a.get("sellerUrl"), flush=True)
        if a.get("artworkUrl512"): img("%s_a%d" % (code, k), a["artworkUrl512"])
def wiki(code, lang, title):
    try:
        d = json.loads(get("https://%s.wikipedia.org/api/rest_v1/page/summary/%s" % (lang, urllib.parse.quote(title))))
        u = (d.get("originalimage") or d.get("thumbnail") or {}).get("source")
        print("## WIKI", code, lang, title, "|", d.get("title"), "|", (d.get("description") or "")[:60], "|", u, flush=True)
        if u: img("%s_w%s" % (code, lang), u.replace(".svg", ".svg") if not u.endswith(".svg") else u)
    except Exception as e: print("## ERR", code, lang, title, str(e)[:50], flush=True)
def page(code, d):
    h = None
    for sch in ("https://", "http://"):
        u = sch + d + "/"
        try: h = get(u).decode("utf-8", "ignore"); break
        except Exception as e: err = str(e)[:50]
    if h is None:
        print("## ERR", code, d, err, flush=True); return
    c = re.findall(r'<link[^>]+rel=["\'][^"\']*icon[^"\']*["\'][^>]*href=["\']([^"\']+)', h, re.I)
    c += re.findall(r'<link[^>]+href=["\']([^"\']+)["\'][^>]*rel=["\'][^"\']*icon', h, re.I)
    c += re.findall(r'<img[^>]+src=["\']([^"\']*logo[^"\']*)', h, re.I)
    c += re.findall(r'["\'(]([^"\'()\s]*logo[^"\'()\s]*\.(?:svg|png|jpg|gif|webp))', h, re.I)
    c = [x for x in dict.fromkeys(urllib.parse.urljoin(u, x.strip()) for x in c) if not x.startswith("data:")][:5]
    print("## PAGE", code, u, c, flush=True)
    for k, x in enumerate(c): img("%s_p%d" % (code, k), x)
for line in open(os.path.join(ROOT, "tools", "misc_probe_codes.txt"), encoding="utf-8"):
    p = line.strip().split("|")
    if len(p) < 3: continue
    if p[0] == "app": app(p[1], p[2])
    elif p[0] == "wiki": wiki(p[1], p[2], p[3])
    elif p[0] == "page": page(p[1], p[2])
    elif p[0] == "img": img(p[1], p[2])
    elif p[0] == "naver":
        for ext in ("svg", "png"): img("%s_n%s" % (p[1], ext), "https://ssl.pstatic.net/imgstock/fn/real/logo/stock/Stock%s.%s" % (p[2], ext))
    elif p[0] == "us":
        img(p[1] + "_cmc", "https://companiesmarketcap.com/img/company-logos/256/%s.png" % p[2])
        img(p[1] + "_fmp", "https://financialmodelingprep.com/image-stock/%s.png" % p[2])
