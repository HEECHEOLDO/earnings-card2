"""시험 (출력만): dividend.com 배당왕 표 행 읽기"""
import re, urllib.request, traceback
H = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36", "Accept-Language": "en-US"}
def get(u):
    return urllib.request.urlopen(urllib.request.Request(u, headers=H), timeout=40).read().decode("utf-8", "ignore")
def rows(t):
    out = []
    for r in re.split(r"data-uuid='", t)[1:]:
        tk = r.split("*")[0]
        txt = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " | ", r[:6000]))
        out.append((tk, txt))
    return out
for u in ["https://www.dividend.com/dividend-kings/", "https://www.dividend.com/dividend-kings/?page=2", "https://www.dividend.com/dividend-champions/"]:
    try:
        t = get(u); rs = rows(t)
        print("## URL", u, len(rs), [k for k, _ in rs], flush=True)
        if rs: print("## R0", rs[0][1][:900], flush=True)
        print("## PAG", [re.sub(r"\s+", " ", x)[:120] for x in re.findall(r"(?i)[^<>]{0,60}(?:pagination|next page|page-link|load more)[^<>]{0,60}", t)][:8], flush=True)
    except Exception:
        print("## ERR", u, traceback.format_exc()[-300:], flush=True)
