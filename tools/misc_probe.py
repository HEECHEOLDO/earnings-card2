"""시험 (출력만): 안테나 로고 후보 — 위키데이터·위키백과·공식 홈페이지"""
import re, json, base64, urllib.parse, urllib.request
UA = {"User-Agent": "earnings-card2-logo-probe/1.0 (github.com/HEECHEOLDO/earnings-card2)"}
def get(u, t=25): return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=t).read()
def img(tag, u):
    try:
        raw = get(u)
        if 100 < len(raw) < 600000: print("## IMG %s %s 0 %s" % (tag, u.rsplit("/", 1)[-1][:40], base64.b64encode(raw).decode()), flush=True)
    except Exception as e: print("## IMGERR", u, e, flush=True)
for q in ["Antenna (company)", "안테나 (기업)", "Antenna Music"]:
    try:
        r = json.loads(get("https://www.wikidata.org/w/api.php?action=wbsearchentities&format=json&language=ko&search=" + urllib.parse.quote(q)))
        for s in r.get("search", [])[:4]:
            e = json.loads(get("https://www.wikidata.org/wiki/Special:EntityData/%s.json" % s["id"]))["entities"][s["id"]]
            logos = [c["mainsnak"]["datavalue"]["value"] for c in e["claims"].get("P154", []) if "datavalue" in c["mainsnak"]]
            print("## WD", q, s["id"], s.get("label"), s.get("description"), logos, flush=True)
            for k, f in enumerate(logos): img("wd_%s_%d" % (s["id"], k), "https://commons.wikimedia.org/wiki/Special:FilePath/" + urllib.parse.quote(f) + "?width=800")
    except Exception as e: print("## ERR wd", q, e, flush=True)
for u in ["https://antenna.co.kr/", "https://www.antenna.co.kr/", "https://antennamusic.com/"]:
    try:
        h = get(u).decode("utf-8", "ignore")
        c = re.findall(r'<meta[^>]+property=["\']og:image["\'][^>]+content=["\']([^"\']+)', h, re.I) + re.findall(r'<img[^>]+src=["\']([^"\']*logo[^"\']*)', h, re.I) + re.findall(r'["\']([^"\']*logo[^"\']*\.(?:svg|png))', h, re.I)
        c = list(dict.fromkeys(urllib.parse.urljoin(u, x) for x in c))[:5]
        print("## PAGE", u, c, flush=True)
        for k, x in enumerate(c): img("site_%d" % k, x)
    except Exception as e: print("## ERR", u, e, flush=True)
