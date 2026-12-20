"""시험 (출력만): 로고 위키 — 남은 옛 회사 문서의 그림 목록"""
import json, urllib.parse, urllib.request, time
UA = {"User-Agent": "Mozilla/5.0 (earnings-card2 logo check)"}
g = lambda u: json.loads(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30).read())
EN, KO = "https://logos.fandom.com/api.php", "https://logos.fandom.com/ko/api.php"
Q = [(EN, "Lucent Technologies"), (EN, "Time Warner"), (EN, "EMC Corporation"), (EN, "WorldCom"), (EN, "MCI Inc."), (EN, "Woori Bank"), (EN, "Hanil Bank"),
     (EN, "Shinhan Card"), (EN, "LG Card"), (EN, "CJ ENM"), (EN, "Nate (web portal)"), (EN, "Cyworld"), (EN, "KT Corporation"), (EN, "LG Innotek"),
     (KO, "한일은행"), (KO, "평화은행"), (KO, "LG카드"), (KO, "CJ인터넷"), (KO, "SK커뮤니케이션즈"), (KO, "KT"), (KO, "넷마블"), (KO, "현진소재"), (KO, "핸디소프트"), (KO, "텔슨전자")]
for api, t in Q:
    try:
        j = g(api + "?action=query&format=json&redirects=1&prop=images&imlimit=60&titles=" + urllib.parse.quote(t))
        p = list(j["query"]["pages"].values())[0]
        if "missing" in p:
            s = g(api + "?action=query&format=json&list=search&srlimit=4&srsearch=" + urllib.parse.quote(t))
            print("## MISS", t, [x["title"] for x in s["query"]["search"]], flush=True)
        else:
            print("## LIST", t, "->", p.get("title"), [i["title"] for i in p.get("images", [])], flush=True)
    except Exception as e:
        print("## ERR", t, e, flush=True)
    time.sleep(0.3)
