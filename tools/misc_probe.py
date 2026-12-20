"""시험 (출력만): 웹 아카이브(archive.org)에 남은 옛 홈페이지의 로고 그림 후보"""
import urllib.request, re, time, json
UA = {"User-Agent": "Mozilla/5.0 (earnings-card2 logo check)"}
def get(u, t=40): return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=t).read()
D = [("000130","hanilbank.co.kr","1998"),("022870","peacebank.co.kr","2000"),("027350","telson.co.kr","2002"),("032380","handysoft.co.kr","2003"),
     ("030700","ktmcom.co.kr","2001"),("030700","016.co.kr","2001"),("LU","lucent.com","2001"),("013690","newcore.co.kr","1998"),("035430","dreamline.co.kr","2000"),
     ("033880","goldbank.co.kr","2000"),("089480","pyungsan.com","2008"),("034600","locus.co.kr","2001"),("074000","mtekvision.com","2008"),
     ("007020","caps.co.kr","2003"),("019930","kiranet.co.kr","2000"),("033510","appeal.co.kr","2003"),("053660","hyunjinmaterial.com","2010")]
for code, dom, y in D:
    try:
        j = json.loads(get("https://archive.org/wayback/available?url=%s&timestamp=%s0601" % (dom, y)))
        s = j.get("archived_snapshots", {}).get("closest")
        if not s: print("## NOSNAP", code, dom, flush=True); continue
        u = s["url"]; html = get(u).decode("utf-8", "ignore")
        fr = re.findall(r'<frame[^>]+src=["\']?([^"\' >]+)', html, re.I)
        imgs = re.findall(r'<img[^>]+src=["\']?([^"\' >]+)', html, re.I)
        logo = [i for i in imgs if re.search(r'logo|ci|top|title|bi', i, re.I)]
        print("## SNAP", code, dom, u, "frames=", fr[:4], "logo=", logo[:6], "n_img=", len(imgs), "first=", imgs[:5], flush=True)
    except Exception as e:
        print("## ERR", code, dom, e, flush=True)
    time.sleep(1)
