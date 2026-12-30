"""시험 (출력만): 새 비상장사 로고 후보 — 위키데이터 P154 · 공식 홈페이지 og:image/logo"""
import re, json, base64, urllib.parse, urllib.request
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36"}
WUA = {"User-Agent": "earnings-card2-logo-probe/1.0 (github.com/HEECHEOLDO/earnings-card2)"}
def get(u, h=UA, t=25): return urllib.request.urlopen(urllib.request.Request(u, headers=h), timeout=t).read()
def img(tag, u, h=UA):
    try:
        raw = get(u, h)
        if 100 < len(raw) < 600000: print("## IMG %s %s 0 %s" % (tag, u.rsplit("/", 1)[-1][:40], base64.b64encode(raw).decode()), flush=True)
    except Exception as e: print("## IMGERR", tag, u, e, flush=True)
L = [("01604812", ["Galaxy Corporation"], ["https://www.galaxycorp.co.kr/", "https://galaxycorporation.com/"]),
     ("01638138", ["GOPIZZA"], ["https://gopizza.kr/", "https://www.gopizza.kr/"]),
     ("01646067", ["The Liter"], ["https://www.theliter.co.kr/", "https://theliter.co.kr/"]),
     ("01139664", ["피자나라치킨공주"], ["https://www.pncp.co.kr/", "http://www.pizzanara.co.kr/"]),
     ("00656270", ["Mexicana Chicken", "멕시카나"], ["https://www.mexicana.co.kr/", "http://www.mexicana.co.kr/"]),
     ("01777303", ["Life4Cuts", "인생네컷"], ["https://www.life4cut.net/", "https://life4cut.net/"]),
     ("01753419", ["KOZ Entertainment"], ["https://kozent.com/", "https://www.kozent.com/"]),
     ("01555792", ["Cookat"], ["https://www.cookatmarket.com/", "https://cookat.net/"]),
     ("01372700", ["Fresheasy", "프레시지"], ["https://www.fresheasy.co.kr/", "https://fresheasy.co.kr/"]),
     ("01614545", ["The Black Label"], ["https://theblacklabel.com/"])]
for code, qs, sites in L:
    for q in qs:
        try:
            r = json.loads(get("https://www.wikidata.org/w/api.php?action=wbsearchentities&format=json&language=en&search=" + urllib.parse.quote(q), WUA))
            for s in r.get("search", [])[:3]:
                e = json.loads(get("https://www.wikidata.org/wiki/Special:EntityData/%s.json" % s["id"], WUA))["entities"][s["id"]]
                logos = [c["mainsnak"]["datavalue"]["value"] for c in e["claims"].get("P154", []) if "datavalue" in c["mainsnak"]]
                print("## WD", code, q, s["id"], s.get("label"), s.get("description"), logos, flush=True)
                for k, f in enumerate(logos[:1]): img("%s_wd%s" % (code, s["id"]), "https://commons.wikimedia.org/wiki/Special:FilePath/" + urllib.parse.quote(f) + "?width=800", WUA)
        except Exception as ex: print("## ERR wd", code, q, ex, flush=True)
    for u in sites:
        try:
            h = get(u).decode("utf-8", "ignore")
            c = re.findall(r'<meta[^>]+property=["\']og:image["\'][^>]+content=["\']([^"\']+)', h, re.I) + re.findall(r'<img[^>]+src=["\']([^"\']*logo[^"\']*)', h, re.I) + re.findall(r'["\']([^"\'\s]*logo[^"\'\s]*\.(?:svg|png))', h, re.I)
            c = list(dict.fromkeys(urllib.parse.urljoin(u, x) for x in c))[:4]
            print("## PAGE", code, u, c, flush=True)
            for k, x in enumerate(c): img("%s_s%d" % (code, k), x)
            if c: break
        except Exception as ex: print("## ERR", code, u, ex, flush=True)
