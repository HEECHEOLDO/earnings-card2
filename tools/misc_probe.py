"""시험 (출력만): 로고백과 위키(logos.fandom.com/ko)에서 옛 국내 회사 문서·대표 그림 찾기"""
import json, urllib.parse, urllib.request, time
UA = {"User-Agent": "Mozilla/5.0 (earnings-card2 logo check)"}
g = lambda u: json.loads(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30).read())
need = json.load(open("tools/kr_need.json", encoding="utf-8"))
for code, name, _ in need[:70]:
    try:
        j = g("https://logos.fandom.com/ko/api.php?action=query&format=json&redirects=1&prop=pageimages|images&piprop=original&imlimit=20&titles=" + urllib.parse.quote(name))
        for p in j["query"]["pages"].values():
            if "missing" in p:
                s = g("https://logos.fandom.com/ko/api.php?action=query&format=json&list=search&srlimit=3&srsearch=" + urllib.parse.quote(name))
                print("## MISS", code, name, [x["title"] for x in s["query"]["search"]], flush=True)
            else:
                print("## PAGE", code, name, p.get("title"), (p.get("original") or {}).get("source"), [i["title"] for i in p.get("images", [])][:12], flush=True)
    except Exception as e:
        print("## ERR", code, name, e, flush=True)
    time.sleep(0.3)
