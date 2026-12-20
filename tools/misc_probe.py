"""시험 (출력만): 에르메스·키옥시아 공식 로고 (위키데이터 P154) base64"""
import base64, json, urllib.parse, urllib.request
UA = {"User-Agent": "earnings-card2 logo check (github.com/HEECHEOLDO/earnings-card2)"}
g = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=40).read()
for tk, title in {"hermes-international": "Hermès", "kioxia-holdings-corporation": "Kioxia"}.items():
    try:
        j = json.loads(g("https://en.wikipedia.org/w/api.php?action=query&format=json&redirects=1&prop=pageprops&ppprop=wikibase_item&titles=" + urllib.parse.quote(title)))
        q = [p["pageprops"]["wikibase_item"] for p in j["query"]["pages"].values() if "pageprops" in p][0]
        e = json.loads(g("https://www.wikidata.org/wiki/Special:EntityData/%s.json" % q))["entities"][q]
        fs = [c["mainsnak"]["datavalue"]["value"] for c in e["claims"].get("P154", []) if "datavalue" in c["mainsnak"]]
        f = fs[-1]
        b = g("https://commons.wikimedia.org/wiki/Special:FilePath/%s?width=512" % urllib.parse.quote(f.replace(" ", "_")))
        print("## IMG", tk, q, e["labels"]["en"]["value"], "|", f, "|", len(b), base64.b64encode(b).decode(), flush=True)
    except Exception as ex:
        print("## ERR", tk, ex, flush=True)
