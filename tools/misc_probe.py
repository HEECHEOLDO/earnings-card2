"""시험 (출력만): 슈어디비던드 회사별 배당왕 글에서 연속 연수"""
import re, urllib.request, time
H = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36"}
for tk in "dov gpc ph mo ko pg jnj emr cbsh hrl frt fmcb".split():
    u = "https://www.suredividend.com/dividend-kings-%s/" % tk
    try:
        t = urllib.request.urlopen(urllib.request.Request(u, headers=H), timeout=30).read().decode("utf-8", "ignore")
    except Exception as e:
        print("## ERR", tk, e, flush=True); continue
    tx = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", t))
    i = tx.find("Updated on"); 
    hits = re.findall(r"[^.]{0,90}\b(\d{2})(?:th)? (?:consecutive |straight )?years?[^.]{0,60}", tx)
    ctx = [m.group(0) for m in re.finditer(r"[^.]{0,80}\b\d{2}(?:th)? (?:consecutive |straight )?years? (?:of|in a row)[^.]{0,60}", tx)][:3]
    print("## ", tk, tx[i:i+45], ctx, flush=True); time.sleep(1)
