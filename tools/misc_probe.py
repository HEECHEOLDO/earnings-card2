"""시험 (출력만): 로고 위키 파일 받기 (base64) + 몇 문서 그림 목록 전부"""
import base64, json, urllib.parse, urllib.request, time
UA = {"User-Agent": "Mozilla/5.0 (earnings-card2 logo check)"}
def g(u, raw=False):
    b = urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=40).read(); return b if raw else json.loads(b)
EN, KO = "https://logos.fandom.com/api.php", "https://logos.fandom.com/ko/api.php"
for title in ["Korea Housing Bank", "LG Dacom", "SK Broadband", "Standard Chartered (South Korea)", "KB Kookmin Bank", "KB Kookmin Card", "Korea Long-Term Credit Bank"]:
    try:
        j = g(EN + "?action=query&format=json&redirects=1&prop=images&imlimit=60&titles=" + urllib.parse.quote(title))
        p = list(j["query"]["pages"].values())[0]; print("## LIST", title, [i["title"] for i in p.get("images", [])], flush=True)
    except Exception as e:
        print("## ERR", title, e, flush=True)
F = [("004940", EN, "File:Korea Exchange Bank 1979.svg"), ("029890", EN, "File:Hyundai Electronics.svg"), ("016170", EN, "File:LOEN Entertainment logo.svg"),
     ("003450", EN, "File:Hyundai Securities logo.svg"), ("002860", EN, "File:서울은행 로고(1995-2001).svg"), ("007360", EN, "File:하나은행 로고(1991-2003).svg"),
     ("000830", EN, "File:Samsung C&T.svg"), ("032390", KO, "파일:KTF logo.svg"), ("000010", KO, "파일:조흥은행 CI(1999-2006).svg"), ("003600", KO, "파일:SK Group.svg")]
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
