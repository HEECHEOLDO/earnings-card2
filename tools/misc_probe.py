"""시험 (출력만): 로고 위키 그림 PNG 축소판 받기"""
import json, urllib.parse, urllib.request, base64, time
UA = {"User-Agent": "Mozilla/5.0 (earnings-card2 logo check)"}
def get(u): return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30).read()
EN, KO = "https://logos.fandom.com/api.php", "https://logos.fandom.com/ko/api.php"
F = [("033630", KO, "File:Hanaro (하나로통신).svg"), ("033630b", KO, "File:Hanaro Telecom (하나로텔레콤).svg"),
     ("033630c", EN, "File:Hanaro Telecom.svg"),
     ("EMC", EN, "File:EMC Corporation logo.svg"), ("WCOM", EN, "File:WorldCom.svg"), ("WCOMb", EN, "File:MCI WorldCom.svg"),
     ("TWX", EN, "File:Time Warner 1990 logo.svg"), ("TWXb", EN, "File:Time Warner logo 90s.svg"), ("TWXc", EN, "File:TimeWarner 2004.svg")]
for code, api, t in F:
    try:
        j = json.loads(get(api + "?action=query&format=json&prop=imageinfo&iiprop=url&iiurlwidth=600&titles=" + urllib.parse.quote(t)))
        p = list(j["query"]["pages"].values())[0]
        ii = p.get("imageinfo")
        if not ii: print("## MISS", code, t, flush=True); continue
        u = ii[0].get("thumburl") or ii[0]["url"]
        raw = get(u)
        print("## IMG", code, t.replace(" ", "_"), len(raw), base64.b64encode(raw).decode(), flush=True)
    except Exception as e:
        print("## ERR", code, e, flush=True)
    time.sleep(0.3)
