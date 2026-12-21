"""시험 (출력만): 새 비상장사 로고 후보 — 위키데이터 로고(P154)·로고 위키"""
import json, urllib.parse, urllib.request, base64, time
UA = {"User-Agent": "Mozilla/5.0 (earnings-card2 logo check; github HEECHEOLDO)"}
def get(u):
    for k in range(3):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30).read()
        except urllib.error.HTTPError as e:
            if e.code != 429 or k == 2: raise
            time.sleep(15)
gj = lambda u: json.loads(get(u))
T = [("01304675", "en", "Pledis Entertainment"), ("01304675", "ko", "플레디스 엔터테인먼트"), ("01753604", "en", "Source Music"), ("01753604", "ko", "쏘스뮤직"),
     ("01086195", "en", "AHC (cosmetics)"), ("01086195", "ko", "카버코리아"), ("01291104", "ko", "피자알볼로"), ("01399804", "ko", "신전떡볶이"), ("01246885", "ko", "부릉"), ("01246885", "ko", "메쉬코리아")]
import urllib.error
for code, lang, t in T:
    try:
        j = gj("https://%s.wikipedia.org/w/api.php?action=query&format=json&redirects=1&prop=pageprops&titles=%s" % (lang, urllib.parse.quote(t)))
        p = list(j["query"]["pages"].values())[0]; q = p.get("pageprops", {}).get("wikibase_item")
        if not q: print("## NOQ", code, lang, t, flush=True); continue
        w = gj("https://www.wikidata.org/wiki/Special:EntityData/%s.json" % q)
        cl = w["entities"][q]["claims"].get("P154", [])
        if not cl: print("## NOLOGO", code, t, q, flush=True); continue
        fn = cl[0]["mainsnak"]["datavalue"]["value"]
        raw = get("https://commons.wikimedia.org/wiki/Special:FilePath/%s?width=512" % urllib.parse.quote(fn))
        print("## IMG %s_%s %s 0 %s" % (code, lang, fn.replace(" ", "_"), base64.b64encode(raw).decode()), flush=True)
    except Exception as e:
        print("## ERR", code, t, e, flush=True)
    time.sleep(2)
