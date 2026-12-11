# 시험용 — 국회의원 재산공개 원문 위치 찾기. 로그로만 본다.
import re, sys, urllib.request, urllib.parse, ssl, http.cookiejar

UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120 Safari/537.36"}
cj = http.cookiejar.CookieJar()
op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))


def get(u, data=None):
    if data is not None:
        data = urllib.parse.urlencode(data).encode()
    r = op.open(urllib.request.Request(u, data=data, headers=UA), timeout=30)
    return r.read().decode("utf-8", "replace")


def show(u, data=None):
    try:
        b = get(u, data)
    except Exception as e:
        print("==", u, "ERR", e)
        return ""
    print("==", u, len(b))
    for m in re.finditer(r"<form[^>]*>", b):
        print("  FORM", m.group(0)[:200])
    for m in re.finditer(r"<(input|select)[^>]*name=\"([^\"]+)\"[^>]*>", b):
        print("  IN", m.group(0)[:160])
    for m in re.finditer(r"(url\s*:\s*['\"][^'\"]+['\"]|action\s*=\s*['\"][^'\"]+['\"]|location\.href\s*=\s*['\"][^'\"]+|\.do\?[^'\" ]{0,80}|fn_\w+\([^)]{0,80}\))", b):
        print("  JS", m.group(0)[:180])
    for m in re.finditer(r'<a[^>]+href="([^"]+)"[^>]*>(.*?)</a>', b, re.S):
        t = re.sub(r"<[^>]+>|\s+", " ", m.group(2)).strip()
        if re.search(r"재산|공보|pdf|다운|국회|2026", t + m.group(1)):
            print("  A", t[:60], "|", m.group(1)[:160])
    txt = re.sub(r"<script.*?</script>|<style.*?</style>", " ", b, flags=re.S)
    txt = re.sub(r"<[^>]+>", " ", txt)
    txt = re.sub(r"\s+", " ", txt)
    i = txt.find("2026")
    print("  TXT", txt[max(0, i - 300): i + 900] if i >= 0 else txt[:600])
    return b


import json
b = get("https://www.peti.go.kr/peOptpListVie.do")
tok = re.search(r'id="csrfToken" type="hidden" value="([^"]+)"', b).group(1)
m = re.search(r"function fnMakePdf[\s\S]{0,1500}", b)
print(m.group(0)[:1500] if m else "no fnMakePdf")
m = re.search(r"var se\b[\s\S]{0,300}|se\s*=\s*[^;]{0,120};", b)
print("SE", m.group(0) if m else None)
r = get("https://www.peti.go.kr/peoptp/getListOptpListVie.do", {"fromOptpDt": "20260301", "toOptpDt": "20260430", "firstCount": 1, "lastCount": 20, "ornm": "", "rgsDtrNm": "안철수", "srchSe": "dtrSrch", "csrfToken": tok})
print("TAB2", r[:1500])
r = get("https://www.peti.go.kr/peoptp/getListOptpListVie.do", {"fromOptpDt": "20260301", "toOptpDt": "20260430", "firstCount": 1, "lastCount": 30, "orSeCd": "", "cmmtOrnm": "국회", "csrfToken": tok})
print("TAB1", r[:3000])

j = json.loads(get("https://www.peti.go.kr/peoptp/getListOptpListVie.do", {"fromOptpDt": "20260301", "toOptpDt": "20260430", "firstCount": 1, "lastCount": 20, "ornm": "", "rgsDtrNm": "안철수", "srchSe": "dtrSrch", "csrfToken": tok}))
rg = j["result"][0]["rgsMno"]
d = json.loads(get("https://www.peti.go.kr/peoptp/getListDetailPrptOptp.do", {"rgsMno": rg, "csrfToken": tok}))
L = d.get("list") or []
print("N", len(L), list(d))
keys = set()
for x in L:
    keys |= {k for k, v in x.items() if v not in (None, "")}
print("KEYS", sorted(keys))
for x in L:
    print("ROW", json.dumps({k: v for k, v in x.items() if v not in (None, "")}, ensure_ascii=False)[:600])
