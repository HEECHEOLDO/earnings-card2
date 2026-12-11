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


b = get("https://www.peti.go.kr/peOptpListVie.do")
for key in ["getListOptpListVie", "getOptpCatlPdf", "peOptpListOptp.do", "fn_search", "function fn_"]:
    for m in re.finditer(re.escape(key), b):
        print("---", key); print(b[max(0, m.start()-600): m.start()+1500])
        break
