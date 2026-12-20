"""시험 (출력만): 미국 옛 대기업 로고 — 영어 위키백과 문서의 위키데이터 로고(P154)를 받아 base64 로"""
import base64, io, json, urllib.parse, urllib.request
UA = {"User-Agent": "earnings-card2 logo check (github.com/HEECHEOLDO/earnings-card2)"}
T = {"AIG": "American International Group", "LU": "Lucent Technologies", "TWX": "Time Warner", "EMC": "Dell EMC", "SUNW": "Sun Microsystems",
     "NT": "Nortel", "WCOM": "WorldCom", "YHOO": "Yahoo! Inc. (1995–2017)"}
g = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=40).read()
for tk, title in T.items():
    try:
        j = json.loads(g("https://en.wikipedia.org/w/api.php?action=query&format=json&redirects=1&prop=pageprops&ppprop=wikibase_item&titles=" + urllib.parse.quote(title)))
        q = [p["pageprops"]["wikibase_item"] for p in j["query"]["pages"].values() if "pageprops" in p][0]
        e = json.loads(g("https://www.wikidata.org/wiki/Special:EntityData/%s.json" % q))["entities"][q]
        fs = [c["mainsnak"]["datavalue"]["value"] for c in e["claims"].get("P154", []) if "datavalue" in c["mainsnak"]]
        lab = e["labels"].get("en", {}).get("value")
        if not fs:
            print("## NO", tk, title, q, lab, flush=True); continue
        f = fs[0]
        b = g("https://commons.wikimedia.org/wiki/Special:FilePath/%s?width=512" % urllib.parse.quote(f.replace(" ", "_")))
        print("## IMG", tk, q, lab, "|", f, "|", len(b), base64.b64encode(b).decode(), flush=True)
    except Exception as ex:
        print("## ERR", tk, title, ex, flush=True)
