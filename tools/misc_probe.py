"""시험 (출력만): dividend.com 배당왕 표 행 읽기"""
import re, urllib.request
H = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36", "Accept-Language": "en-US"}
t = urllib.request.urlopen(urllib.request.Request("https://www.dividend.com/dividend-kings/", headers=H), timeout=40).read().decode("utf-8", "ignore")
hd = re.findall(r"mp-table-header[^>]*>\s*(?:<[^>]+>\s*)*([A-Za-z][^<]{2,40})<", t)
print("## HEAD", hd[:20], flush=True)
rows = re.split(r"data-uuid='", t)[1:]
print("## NROWS", len(rows), flush=True)
for r in rows:
    tk = r.split("**")[0]
    cells = [re.sub(r"<[^>]+>", " ", c) for c in re.findall(r"data-table-column-index='(\d+)'[^>]*>(.*?)</div>", r, re.S)]
    cells = [re.sub(r"\s+", " ", c).strip() for _, c in re.findall(r"data-table-column-index='(\d+)'[^>]*>(.*?)</div>", r, re.S)]
    cells = [re.sub(r"<[^>]+>", " ", c) for c in cells]
    print("## ROW", tk, [re.sub(r"\s+", " ", c).strip()[:40] for c in cells][:9], flush=True)
print("## PAGER", re.findall(r'(?:page=|data-page|Load More|load-more|total[_-]?count)[^<]{0,80}', t)[:10], flush=True)
i = t.find("12/18/26"); print("## ASOF", re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", t[max(0,i-300):i+50])), flush=True)
