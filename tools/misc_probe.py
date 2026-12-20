"""시험 (출력만): 옛 회사 로고 후보 — 한국어 위키백과 문서 그림·위키미디어 공용 검색"""
import json, urllib.parse, urllib.request, urllib.error, time
UA = {"User-Agent": "Mozilla/5.0 (earnings-card2 logo check; contact github HEECHEOLDO)"}
def g(u):
    for k in range(4):
        try: return json.loads(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30).read())
        except urllib.error.HTTPError as e:
            if e.code!=429 or k==3: raise
            time.sleep(20)
_g = lambda u: json.loads(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30).read())
KO, EN, CM = "https://ko.wikipedia.org/w/api.php", "https://en.wikipedia.org/w/api.php", "https://commons.wikimedia.org/w/api.php"
N = [("000130","한일은행","Hanil Bank"),("037150","CJ인터넷","CJ Internet"),("016990","LG마이크론","LG Micron"),("033030","대양이앤씨",""),
 ("032710","LG카드","LG Card"),("022870","평화은행","Peace Bank of Korea"),("066270","SK커뮤니케이션즈","SK Communications"),("027350","텔슨전자","Telson"),
 ("089480","평산",""),("030700","KT엠닷컴","KT M.com"),("032380","핸디소프트","Handysoft"),("053660","현진소재",""),("019930","기라정보통신",""),
 ("026950","한일제관",""),("033510","어필텔레콤",""),("057330","플래닛82",""),("013690","뉴코아","Newcore"),("034600","로커스",""),
 ("035430","드림라인","Dreamline"),("074000","엠텍비젼",""),("000380","대아건설",""),("013200","우방",""),("033880","골드뱅크",""),
 ("020860","리타워텍",""),("007020","캡스","ADT Caps"),("268600","셀리버리",""),("096640","멜파스","Melfas"),("008800","행남자기",""),
 ("026180","현대정보기술",""),("036910","세원텔레콤",""),("299900","위지윅스튜디오",""),("080000","에스엔유",""),("151910","나노스",""),
 ("007850","한국화이바",""),("022060","삼성투신증권",""),("008670","쌍용증권",""),("046140","SBSi",""),("049000","예당",""),("004790","기륭전자","")]
N=[x for x in N if x[0] in ['033030', '022870', '027350', '089480', '030700', '032380', '053660', '019930', '026950', '033510', '057330', '013690', '034600', '035430', '074000', '000380', '013200', '033880', '020860', '007020', '268600', '096640', '008800', '026180', '036910', '299900', '080000', '151910', '007850', '008670', '049000', '004790', '000130']]
for code, ko, en in N:
    out = []
    for api, t in ((KO, ko), (EN, en)):
        if not t: continue
        try:
            j = g(api + "?action=query&format=json&redirects=1&prop=images|pageprops&imlimit=30&titles=" + urllib.parse.quote(t))
            p = list(j["query"]["pages"].values())[0]
            if "missing" not in p:
                ims = [i["title"] for i in p.get("images", []) if not any(k in i["title"] for k in ("Commons-logo","Wiki","Ambox","Edit-clear","Question","Flag","Symbol","Increase","Decrease","Steady","Red pog","Disambig"))]
                out.append("%s:%s pi=%s %s" % (api[8:10], p["title"], p.get("pageprops", {}).get("page_image_free", p.get("pageprops", {}).get("page_image", "")), ims[:8]))
        except Exception as e: out.append("ERR %s" % e)
    try:
        j = g(CM + "?action=query&format=json&list=search&srnamespace=6&srlimit=6&srsearch=" + urllib.parse.quote((ko + " 로고") if True else ko))
        c = [x["title"] for x in j["query"]["search"]]
        if en:
            j = g(CM + "?action=query&format=json&list=search&srnamespace=6&srlimit=6&srsearch=" + urllib.parse.quote(en + " logo"))
            c += [x["title"] for x in j["query"]["search"]]
        out.append("CM %s" % c)
    except Exception as e: out.append("CMERR %s" % e)
    print("## C", code, ko, " | ".join(out), flush=True)
    time.sleep(4)
