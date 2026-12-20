"""시험 (출력만): 웹 아카이브 옛 홈페이지 — 안쪽 페이지까지 따라가 로고 그림 받기"""
import urllib.request, urllib.parse, re, time, json, base64
UA = {"User-Agent": "Mozilla/5.0 (earnings-card2 logo check)"}
def get(u, t=40):
    for k in range(3):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=t).read()
        except Exception as e:
            if k == 2: raise
            time.sleep(5)
D = [("000130","hanilbank.co.kr","1998"),("022870","peacebank.co.kr","2000"),("027350","telson.co.kr","2002"),("032380","handysoft.co.kr","2003"),
     ("LU","lucent.com","2001"),("013690","newcore.co.kr","1998"),("033880","goldbank.co.kr","2000"),("089480","pyungsan.com","2008"),
     ("034600","locus.co.kr","2001"),("074000","mtekvision.com","2008"),("007020","caps.co.kr","2003"),("019930","kiranet.co.kr","2001"),
     ("030700","016.co.kr","2001"),("033030","daeyang.co.kr","2005"),("026950","hanilcan.co.kr","2003")]
PAT = re.compile(r'logo|_ci|ci_|ci\.|/ci|bi_|_bi|top_?l|title', re.I)
for code, dom, y in D:
    try:
        j = json.loads(get("https://archive.org/wayback/available?url=%s&timestamp=%s0601" % (dom, y)))
        s = j.get("archived_snapshots", {}).get("closest")
        if not s: print("## NOSNAP", code, dom, flush=True); continue
        ts = s["timestamp"]; todo = ["http://www.%s/" % dom if not dom.startswith("www") else "http://%s/" % dom]; seen = set(); imgs = []
        while todo and len(seen) < 5:
            orig = todo.pop(0)
            if orig in seen: continue
            seen.add(orig)
            try: html = get("https://web.archive.org/web/%sid_/%s" % (ts, orig)).decode("cp949", "ignore")
            except Exception: continue
            for m in re.findall(r'(?:<frame[^>]+src|<iframe[^>]+src|url)\s*=\s*["\']?([^"\' >;]+)|location(?:\.href)?\s*=\s*["\']([^"\']+)', html, re.I):
                l = m[0] or m[1]
                if l and not l.startswith(("javascript", "mailto")): todo.append(urllib.parse.urljoin(orig, l))
            for i in re.findall(r'<img[^>]+src\s*=\s*["\']?([^"\' >]+)', html, re.I) + re.findall(r'background\s*=\s*["\']?([^"\' >]+)', html, re.I):
                imgs.append(urllib.parse.urljoin(orig, i))
        cand = [i for i in dict.fromkeys(imgs) if PAT.search(i.rsplit("/", 1)[-1])][:5] or list(dict.fromkeys(imgs))[:4]
        print("## PAGES", code, dom, ts, list(seen), "n_img=", len(imgs), flush=True)
        for k, u in enumerate(cand):
            try:
                raw = get("https://web.archive.org/web/%sim_/%s" % (ts, u))
                if 150 < len(raw) < 200000: print("## IMG %s_%d %s 0 %s" % (code, k, u.rsplit("/",1)[-1], base64.b64encode(raw).decode()), flush=True)
            except Exception as e: print("## IMGERR", code, u, e, flush=True)
    except Exception as e:
        print("## ERR", code, dom, e, flush=True)
    time.sleep(1)
