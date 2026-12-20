"""시험 (출력만): 알토스 CMS 파일 — 묶음 1·2, 회사별 짧은 글 값들"""
import re, urllib.request
H = {"User-Agent": "Mozilla/5.0"}
base = "https://framerusercontent.com/cms/44nd3g4MxkTPNSUGrFuU/KRJMYCKYxi0haGeENcjB/owvGahTaa-"
for k in ("chunk-default-1", "chunk-default-2", "indexes-default-0"):
    try:
        b = urllib.request.urlopen(urllib.request.Request(base + k + ".framercms", headers=H), timeout=40).read(); print("## HAS", k, len(b), flush=True)
    except Exception as e:
        print("## NO", k, e, flush=True)
t = urllib.request.urlopen(urllib.request.Request(base + "chunk-default-0.framercms", headers=H), timeout=40).read().decode("utf-8", "ignore")
recs = re.split(r"\x00\x00\x00\x02id\x0c", t)
print("## NREC", len(recs), flush=True)
for r in recs[1:]:
    strs = [x for x in re.findall(r"\x0c\x00\x00[\x00-\x02][\x00-\xff]([^\x00]{1,60})", r) if not x.startswith(("http", "{"))]
    print("## R", strs[2:3], [x for x in strs if len(x) < 25][3:9], "logo" if '"src"' in r else "-", flush=True)
for w in ("Coupang", "Krafton", "Mangomint", "Vimcal", "Unusual"):
    print("## FIND", w, t.find(w), flush=True)
