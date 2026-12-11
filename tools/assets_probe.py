# 시험용 — 국회의원 재산공개(국회공보) 원문 위치 찾기. 로그로만 본다.
import re, sys, urllib.request, ssl

UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120 Safari/537.36"}
URLS = [
    "https://www.assembly.go.kr/portal/main/contents.do?menuNo=600230",
    "https://www.assembly.go.kr/portal/bbs/B0000062/list.do?menuNo=600230",
    "https://www.assembly.go.kr/portal/cnts/cntsCont/dataA.do?cntsDivCd=NAPUB&menuNo=600230",
    "https://www.peti.go.kr/",
    "https://www.peti.go.kr/main.do",
    "https://www.peti.go.kr/info/property/public/list.do",
    "https://www.assembly.go.kr/portal/main/main.do",
]
ctx = ssl.create_default_context()
for u in URLS + sys.argv[1:]:
    try:
        r = urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=25, context=ctx)
        b = r.read().decode("utf-8", "replace")
        print("==", u, r.status, len(b))
        for m in re.finditer(r'<a[^>]+href="([^"]+)"[^>]*>(.*?)</a>', b, re.S):
            t = re.sub(r"<[^>]+>|\s+", " ", m.group(2)).strip()
            if re.search(r"재산|공보|윤리|pdf|공개", t + m.group(1)):
                print("   ", t[:60], "|", m.group(1)[:160])
    except Exception as e:
        print("==", u, "ERR", e)
