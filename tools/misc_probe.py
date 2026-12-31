"""시험 (출력만): 남은 비상장사 로고 — 앱스토어(한국) 앱 아이콘 + 판매자 이름 (눈으로 맞는지 확인용)"""
import os, json, time, base64, urllib.parse, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = {"User-Agent": "Mozilla/5.0"}
def get(u, t=20): return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=t).read()
for line in open(os.path.join(ROOT, "tools", "misc_probe_codes.txt"), encoding="utf-8"):
    code, name, brand = line.rstrip("\n").split("|")
    for q in dict.fromkeys([brand, name]):
        try:
            r = json.loads(get("https://itunes.apple.com/search?country=kr&entity=software&limit=3&term=" + urllib.parse.quote(q)))
            for k, a in enumerate(r.get("results", [])[:2]):
                print("## APP", code, q, "|", a.get("trackName"), "|", a.get("sellerName"), "|", a.get("artistName"), flush=True)
                u = a.get("artworkUrl512") or a.get("artworkUrl100")
                if u:
                    b = get(u); print("## IMG %s_a%d_%s %s 0 %s" % (code, k, q[:6].replace(" ", ""), "icon.png", base64.b64encode(b).decode()), flush=True)
        except Exception as e: print("## ERR", code, q, str(e)[:60], flush=True)
        time.sleep(1.5)
