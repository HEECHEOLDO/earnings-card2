"""시험 (출력만): 남은 비상장사 로고 — www 붙인 홈페이지 + 영어 위키 대표 그림"""
import re, os, json, base64, urllib.parse, urllib.request, ssl
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36", "Accept-Language": "ko-KR,ko;q=0.9"}
WUA = {"User-Agent": "earnings-card2-logo-probe/1.0 (github.com/HEECHEOLDO/earnings-card2)"}
CTX = ssl.create_default_context(); CTX.check_hostname = False; CTX.verify_mode = ssl.CERT_NONE
def get(u, h=UA, t=15): return urllib.request.urlopen(urllib.request.Request(u, headers=h), timeout=t, context=CTX).read()
def img(tag, u, h=UA):
    try:
        b = get(u, h)
        if 150 < len(b) < 300000: print("## IMG %s %s 0 %s" % (tag, u.rsplit("/", 1)[-1][:40].replace(" ", "_"), base64.b64encode(b).decode()), flush=True)
    except Exception as e: print("## IMGERR", tag, u[:90], str(e)[:50], flush=True)
EN = {"01277380": "Cuckoo_Electronics", "01436257": "Phoenix_Pyeongchang", "01218800": "Parata_Air", "01431429": "Wemakeprice", "00988531": "Jellyfish_Entertainment", "01479827": "Yuehua_Entertainment", "01604812": "Galaxy_Corporation", "00108269": "Kellogg's", "01212161": "De'Longhi", "00125512": "E-Land"}
for line in open(os.path.join(ROOT, "tools", "misc_probe_codes.txt"), encoding="utf-8"):
    if not line.strip(): continue
    code, doms, _ = line.rstrip("\n").split("|")
    if code in EN:
        try:
            p = list(json.loads(get("https://en.wikipedia.org/w/api.php?action=query&format=json&redirects=1&prop=pageimages&piprop=original&titles=" + urllib.parse.quote(EN[code]), WUA))["query"]["pages"].values())[0]
            o = (p.get("original") or {}).get("source"); print("## WP", code, EN[code], o, flush=True)
            if o: img(code + "_wp", o, WUA)
        except Exception as e: print("## WPERR", code, str(e)[:50], flush=True)
    for d in [x for x in doms.split(",") if x]:
        h = None
        for sch in ("https://", "http://"):
            u = sch + d + ("" if "/" in d else "/")
            try:
                raw = get(u); h = raw.decode("utf-8", "ignore")
                if "euc-kr" in h[:3000].lower(): h = raw.decode("euc-kr", "ignore")
                break
            except Exception as e: err = str(e)[:50]
        if h is None:
            print("## ERR", code, d, err, flush=True); continue
        c = []
        c += re.findall(r'<img[^>]+(?:class|id|alt)=["\'][^"\']*(?:logo|로고)[^"\']*["\'][^>]*src=["\']([^"\']+)', h, re.I)
        c += re.findall(r'<img[^>]+src=["\']([^"\']+)["\'][^>]*(?:class|id|alt)=["\'][^"\']*(?:logo|로고)', h, re.I)
        c += re.findall(r'<img[^>]+src=["\']([^"\']*logo[^"\']*)', h, re.I)
        c += re.findall(r'["\'(]([^"\'()\s]*logo[^"\'()\s]*\.(?:svg|png|jpg|gif|webp))', h, re.I)
        c += re.findall(r'<h1[^>]*>\s*(?:<a[^>]*>)?\s*<img[^>]+src=["\']([^"\']+)', h, re.I)
        c += re.findall(r'<meta[^>]+property=["\']og:image["\'][^>]+content=["\']([^"\']+)', h, re.I)
        c = [x for x in dict.fromkeys(urllib.parse.urljoin(u, x.strip()) for x in c) if not x.startswith("data:")][:4]
        print("## PAGE", code, u, len(h), c, flush=True)
        for k, x in enumerate(c): img("%s_w%d" % (code, k), x)
        if c: break
