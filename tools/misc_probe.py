"""시험 (출력만): 남은 비상장사 로고 — 한국어·영어 위키백과 대표 그림(로고)"""
import os, json, time, base64, urllib.parse, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WUA = {"User-Agent": "earnings-card2-logo-probe/1.0 (github.com/HEECHEOLDO/earnings-card2)"}
def get(u, t=20): return urllib.request.urlopen(urllib.request.Request(u, headers=WUA), timeout=t).read()
def img(tag, u):
    try:
        b = get(u)
        if 150 < len(b) < 400000: print("## IMG %s %s 0 %s" % (tag, u.rsplit("/", 1)[-1][:40], base64.b64encode(b).decode()), flush=True)
    except Exception as e: print("## IMGERR", tag, u[:90], str(e)[:50], flush=True)
for line in open(os.path.join(ROOT, "tools", "misc_probe_codes.txt"), encoding="utf-8"):
    if not line.strip(): continue
    code, ko, en = (line.rstrip("\n").split("|") + ["", ""])[:3]
    for lang, t in (("ko", ko), ("en", en)):
        if not t: continue
        try:
            q = "https://%s.wikipedia.org/w/api.php?action=query&format=json&redirects=1&prop=pageimages|images&piprop=original&imlimit=40&titles=%s" % (lang, urllib.parse.quote(t))
            p = list(json.loads(get(q))["query"]["pages"].values())[0]
            im = [x["title"] for x in p.get("images", []) if any(k in x["title"].lower() for k in ("logo", "로고", " ci", "심볼", "symbol", "wordmark"))]
            orig = (p.get("original") or {}).get("source")
            print("## WP", code, lang, t, p.get("title"), "missing" in p, orig, im[:4], flush=True)
            if orig: img("%s_%sp" % (code, lang), orig)
            for k, f in enumerate(im[:2]):
                img("%s_%s%d" % (code, lang, k), "https://%s.wikipedia.org/wiki/Special:FilePath/%s?width=500" % (lang, urllib.parse.quote(f.split(":", 1)[1])))
        except Exception as e: print("## ERR", code, lang, t, str(e)[:60], flush=True)
        time.sleep(1)
