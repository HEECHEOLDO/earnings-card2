"""시험 (출력만): 영어 로고 위키(logos.fandom.com)에서 옛 국내 회사 로고 파일 목록"""
import json, urllib.parse, urllib.request, time
UA = {"User-Agent": "Mozilla/5.0 (earnings-card2 logo check)"}
g = lambda u: json.loads(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30).read())
T = {"023130": "Kookmin Bank", "027460": "Housing & Commercial Bank", "004940": "Korea Exchange Bank", "015940": "Dacom",
     "033630": "Hanaro Telecom", "000130": "Hanil Bank", "000110": "Korea First Bank", "022870": "Peace Bank of Korea",
     "032710": "LG Card", "031150": "Kookmin Card", "029890": "Hyundai Electronics", "016170": "LOEN Entertainment",
     "037150": "CJ Internet", "003450": "Hyundai Securities", "030700": "KT M.com", "066270": "SK Communications",
     "016990": "LG Micron", "013690": "New Core", "008810": "LG Merchant Bank", "002860": "Seoul Bank", "007360": "Hana Bank",
     "000830": "Samsung C&T", "003600": "SK Corporation", "027350": "Telson", "032380": "HandySoft", "033880": "Gold Bank",
     "005020": "Korea Long Term Credit Bank", "035430": "Dreamline", "007020": "CAPS", "033510": "Appeal Telecom"}
for code, name in T.items():
    try:
        j = g("https://logos.fandom.com/api.php?action=query&format=json&redirects=1&prop=images&imlimit=30&titles=" + urllib.parse.quote(name))
        p = list(j["query"]["pages"].values())[0]
        if "missing" in p:
            s = g("https://logos.fandom.com/api.php?action=query&format=json&list=search&srlimit=4&srsearch=" + urllib.parse.quote(name))
            print("## MISS", code, name, [x["title"] for x in s["query"]["search"]], flush=True)
        else:
            print("## PAGE", code, name, "->", p.get("title"), [i["title"] for i in p.get("images", [])][:15], flush=True)
    except Exception as e:
        print("## ERR", code, name, e, flush=True)
    time.sleep(0.3)
