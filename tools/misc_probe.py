"""시험 (출력만): 로고 위키 파일 받기 (base64) + 몇 문서 그림 목록 전부"""
import base64, json, urllib.parse, urllib.request, time
UA = {"User-Agent": "Mozilla/5.0 (earnings-card2 logo check)"}
def g(u, raw=False):
    b = urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=40).read(); return b if raw else json.loads(b)
EN, KO = "https://logos.fandom.com/api.php", "https://logos.fandom.com/ko/api.php"
F = [("023130", EN, "File:Kookmin Bank (1995) KR.svg"), ("027460", EN, "File:Korean Housing Bank CI.svg"), ("015940", EN, "File:Dacom logo.svg"),
     ("033630", EN, "File:SK Broadband (2008).svg"), ("000110", EN, "File:제일은행 로고(1982-2005).png"), ("031150", EN, "File:Kookmin Card (1995).svg"),
     ("005020", EN, "File:Korea Long-Term Credit Bank logo (1990-1999).svg")]
for code, api, t in F:
    try:
        j = g(api + "?action=query&format=json&prop=imageinfo&iiprop=url&iiurlwidth=512&titles=" + urllib.parse.quote(t))
        ii = list(j["query"]["pages"].values())[0]["imageinfo"][0]
        u = ii.get("thumburl") or ii["url"]
        b = g(u, raw=True)
        print("## IMG", code, t.replace(" ", "_"), len(b), base64.b64encode(b).decode(), flush=True)
    except Exception as e:
        print("## ERR", code, t, e, flush=True)
    time.sleep(0.3)
