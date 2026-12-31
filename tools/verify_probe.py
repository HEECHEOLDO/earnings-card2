"""시험 (출력만, probe 가지에서만): 저장소 숫자와 대조할 바깥 출처 값을 받아 한 줄씩 출력.
줄 형식 (tools/verify_codes.txt): 종류|코드
  krfin  네이버 증권 연간 실적 (억원)        krpx  네이버 증권 현재가 + 야후 종가
  usfin  나스닥 연간 손익 (천달러)          uspx  스투크·야후 종가
  fx     야후 원/달러 · 네이버 환율         url   아무 주소의 앞부분 (확인용)
"""
import os, re, sys, json, time, urllib.request, urllib.parse, ssl
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0 Safari/537.36",
      "Accept": "application/json, text/plain, */*", "Accept-Language": "en-US,en;q=0.9,ko;q=0.8"}
CTX = ssl.create_default_context()


FAIL = {}


def get(u, h=None, t=8):
    host = urllib.parse.urlparse(u).netloc
    if FAIL.get(host, 0) >= 4:                       # 연달아 막힌 곳은 건너뛴다
        raise RuntimeError("skip " + host)
    hh = dict(UA); hh.update(h or {})
    try:
        b = urllib.request.urlopen(urllib.request.Request(u, headers=hh), timeout=t, context=CTX).read()
        FAIL[host] = 0
        return b
    except Exception:
        FAIL[host] = FAIL.get(host, 0) + 1
        raise


def out(kind, code, obj):
    print("## V %s %s %s" % (kind, code, json.dumps(obj, ensure_ascii=False, separators=(",", ":"))), flush=True)


def num(s):
    s = str(s).replace(",", "").replace("$", "").strip()
    neg = s.startswith("(") and s.endswith(")")
    s = s.strip("()")
    try:
        v = float(s)
    except ValueError:
        return None
    return -v if neg else v


def krfin(code):
    d = json.loads(get("https://m.stock.naver.com/api/stock/%s/finance/annual" % code))
    fi = d.get("financeInfo") or {}
    keys = [(t["key"], t.get("isConsensus")) for t in fi.get("trTitleList", [])]
    rows = {}
    for r in fi.get("rowList", []):
        if r.get("title") in ("매출액", "영업이익", "당기순이익", "지배주주순이익", "영업수익", "순영업수익"):
            rows[r["title"]] = {k: num((r.get("columns") or {}).get(k, {}).get("value")) for k, _ in keys}
    out("krfin", code, {"keys": keys, "rows": rows})


def ychart(sym):
    d = json.loads(get("https://query1.finance.yahoo.com/v8/finance/chart/%s?range=10d&interval=1d" % urllib.parse.quote(sym)))
    r = d["chart"]["result"][0]
    ts = r.get("timestamp") or []
    cl = r["indicators"]["quote"][0].get("close") or []
    return [[time.strftime("%Y%m%d", time.gmtime(t + 9 * 3600 if sym.endswith((".KS", ".KQ")) else t - 5 * 3600)), c] for t, c in zip(ts, cl)][-6:]


def krfin2(code):
    o = {}
    for per in ("annual", "quarter"):
        try:
            d = json.loads(get("https://m.stock.naver.com/api/stock/%s/finance/%s" % (code, per)))
        except Exception as e:
            o[per] = {"err": str(e)[:40]}; continue
        fi = d.get("financeInfo") or {}
        keys = [t["key"] for t in fi.get("trTitleList", []) if t.get("isConsensus") != "Y"]
        rows = {}
        for r in fi.get("rowList", []):
            t = r.get("title")
            if t in ("매출액", "영업이익", "당기순이익", "주당배당금"):
                rows[t] = [num((r.get("columns") or {}).get(k, {}).get("value")) for k in keys]
        o[per] = {"k": keys, "r": rows}
    out("krfin2", code, o)


def krpx(code):
    o = {}
    try:
        b = json.loads(get("https://m.stock.naver.com/api/stock/%s/basic" % code))
        o["naver"] = [b.get("localTradedAt"), b.get("closePrice"), b.get("stockExchangeType", {}).get("code")]
        try:
            ig = json.loads(get("https://m.stock.naver.com/api/stock/%s/integration" % code))
            for t in ig.get("totalInfos", []):
                if t.get("code") in ("marketValue", "lastClosePrice"): o[t["code"]] = t.get("value")
        except Exception as e:
            o["integration_err"] = str(e)[:40]
    except Exception as e:
        o["naver_err"] = str(e)[:50]
    for suf in (".KS", ".KQ"):
        try:
            o["yahoo"] = ychart(code + suf); o["ysuf"] = suf; break
        except Exception as e:
            o["yahoo_err"] = str(e)[:40]
    out("krpx", code, o)


def usfin(t):
    d = json.loads(get("https://api.nasdaq.com/api/company/%s/financials?frequency=1" % t,
                       {"Origin": "https://www.nasdaq.com", "Referer": "https://www.nasdaq.com/"}))
    inc = ((d.get("data") or {}).get("incomeStatementTable") or {})
    hdr = inc.get("headers") or {}
    rows = {}
    for r in inc.get("rows") or []:
        if r.get("value1") in ("Total Revenue", "Operating Income", "Net Income", "Net Income Applicable to Common Shareholders"):
            rows[r["value1"]] = [num(r.get("value%d" % i)) for i in range(2, 6)]
    out("usfin", t, {"hdr": [hdr.get("value%d" % i) for i in range(2, 6)], "rows": rows})


def uspx2(t):
    try:
        out("uspx2", t, {"y": [[d, round(c, 4) if c else c] for d, c in ychart(t.replace(".", "-"))]})
    except Exception as e:
        out("uspx2", t, {"err": str(e)[:40]})


def uspx(t):
    o = {}
    try:
        csv = get("https://stooq.com/q/d/l/?s=%s.us&i=d" % t.lower().replace(".", "-")).decode()
        o["stooq"] = [l.split(",")[0] + ":" + l.split(",")[4] for l in csv.strip().splitlines()[-4:]]
    except Exception as e:
        o["stooq_err"] = str(e)[:40]
    try:
        o["yahoo"] = ychart(t.replace(".", "-"))
    except Exception as e:
        o["yahoo_err"] = str(e)[:40]
    out("uspx", t, o)


def fx(_):
    o = {}
    try: o["yahoo"] = ychart("KRW=X")
    except Exception as e: o["yahoo_err"] = str(e)[:40]
    try:
        o["frankfurter"] = json.loads(get("https://api.frankfurter.app/latest?from=USD&to=KRW"))
    except Exception as e: o["ff_err"] = str(e)[:40]
    out("fx", "usdkrw", o)


def usfin2(t):
    h = get("https://stockanalysis.com/stocks/%s/financials/" % t.lower().replace(".", "-"), {"Accept": "text/html"}, 15).decode("utf-8", "ignore")
    def cells(row):
        return [re.sub(r"<[^>]+>", "", c).strip() for c in re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", row, re.S)]
    rows = re.findall(r"<tr[^>]*>(.*?)</tr>", h, re.S)
    hdr = next((cells(r) for r in rows if "Fiscal Year" in r or "FY 20" in r), [])
    want = {}
    for r in rows:
        c = cells(r)
        if c and c[0] in ("Revenue", "Operating Income", "Net Income"):
            want.setdefault(c[0], c[1:7])
    unit = re.search(r"(In Millions|In Thousands|In Billions)[^<]{0,40}", h)
    out("usfin2", t, {"hdr": hdr[:7], "rows": want, "unit": unit.group(0) if unit else None})


def usfin3(t):
    ty = "annualTotalRevenue,annualOperatingRevenue,annualOperatingIncome,annualNetIncome"
    d = json.loads(get("https://query2.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries/%s?type=%s&period1=1609459200&period2=1798761600"
                       % (urllib.parse.quote(t.replace(".", "-")), ty), {}, 15))
    o = {}
    for r in (d.get("timeseries") or {}).get("result") or []:
        k = (r.get("meta") or {}).get("type", [None])[0]
        o[k] = [[x.get("asOfDate"), (x.get("reportedValue") or {}).get("raw")] for x in (r.get(k) or []) if x]
    out("usfin3", t, o)


def krxall(day):
    body = urllib.parse.urlencode({"bld": "dbms/MDC/STAT/standard/MDCSTAT01501", "locale": "ko_KR", "mktId": "ALL",
                                   "trdDd": day, "share": "1", "money": "1", "csvxls_isNo": "false"}).encode()
    req = urllib.request.Request("https://data.krx.co.kr/comm/bldAttendant/getJsonData.cmd", data=body,
                                 headers={"User-Agent": UA["User-Agent"], "Referer": "https://data.krx.co.kr/contents/MDC/MDI/mdiLoader/index.cmd?menuId=MDC0201020101",
                                          "X-Requested-With": "XMLHttpRequest", "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8"})
    raw = urllib.request.urlopen(req, timeout=30, context=CTX).read()
    try:
        d = json.loads(raw)
    except ValueError:
        out("krxall", day, {"err": "not json", "head": raw[:300].decode("utf-8", "ignore")}); return
    rows = d.get("OutBlock_1") or []
    out("krxall", day, {"n": len(rows), "c": {r["ISU_SRT_CD"]: r["TDD_CLSPRC"] for r in rows}})
    if os.environ.get("KRX_CAP") or day.endswith("cap"):
        pass


def krxcap(day):
    body = urllib.parse.urlencode({"bld": "dbms/MDC/STAT/standard/MDCSTAT01501", "locale": "ko_KR", "mktId": "ALL",
                                   "trdDd": day, "share": "1", "money": "1", "csvxls_isNo": "false"}).encode()
    req = urllib.request.Request("https://data.krx.co.kr/comm/bldAttendant/getJsonData.cmd", data=body,
                                 headers={"User-Agent": UA["User-Agent"], "Referer": "https://data.krx.co.kr/contents/MDC/MDI/mdiLoader/index.cmd?menuId=MDC0201020101",
                                          "X-Requested-With": "XMLHttpRequest", "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8"})
    d = json.loads(urllib.request.urlopen(req, timeout=30, context=CTX).read())
    rows = d.get("OutBlock_1") or []
    out("krxcap", day, {"n": len(rows), "m": {r["ISU_SRT_CD"]: [r.get("MKTCAP"), r.get("LIST_SHRS"), r.get("TDD_CLSPRC"), r.get("MKT_NM")] for r in rows}})


def img(u):
    import base64
    tag, url_ = u.split("|", 1) if "|" in u else (u.rsplit("/", 1)[-1], u)
    b = get(url_)
    print("## IMG %s %s 0 %s" % (tag, url_.rsplit("/", 1)[-1][:30], base64.b64encode(b).decode()), flush=True)


def url(u):
    try:
        b = get(u).decode("utf-8", "ignore")
        out("url", u[:80], {"len": len(b), "head": re.sub(r"\s+", " ", b)[:3000]})
    except Exception as e:
        out("url", u[:80], {"err": str(e)[:80]})


def usret(t):
    """야후 월봉(분할 보정, 배당 미포함 종가) 12년 + 12월 마지막 날들 일봉."""
    sym = urllib.parse.quote(t.replace(".", "-"))
    d = json.loads(get("https://query1.finance.yahoo.com/v8/finance/chart/%s?range=12y&interval=1mo" % sym, None, 15))
    r = d["chart"]["result"][0]
    adj = ((r["indicators"].get("adjclose") or [{}])[0].get("adjclose")) or []
    m = [[time.strftime("%Y%m", time.gmtime(x - 5 * 3600 + 86400 * 3)), c, a] for x, c, a in zip(r.get("timestamp") or [], r["indicators"]["quote"][0].get("close") or [], adj or [None] * 9999)]
    d2 = json.loads(get("https://query1.finance.yahoo.com/v8/finance/chart/%s?period1=1766880000&period2=1767225600&interval=1d" % sym, None, 15))
    r2 = d2["chart"]["result"][0]
    adj2 = ((r2["indicators"].get("adjclose") or [{}])[0].get("adjclose")) or []
    e = [[time.strftime("%Y%m%d", time.gmtime(x - 5 * 3600)), c, a] for x, c, a in zip(r2.get("timestamp") or [], r2["indicators"]["quote"][0].get("close") or [], adj2 or [None] * 99)]
    out("usret", t, {"m": m, "e25": e, "cur": r.get("meta", {}).get("currency")})


F = {"usret": usret, "krxcap": krxcap, "krfin2": krfin2, "uspx2": uspx2, "krxall": krxall, "usfin3": usfin3, "usfin2": usfin2, "img": img, "krfin": krfin, "krpx": krpx, "usfin": usfin, "uspx": uspx, "fx": fx, "url": url}
from concurrent.futures import ThreadPoolExecutor


def one(p):
    try:
        F[p[0]](p[1])
    except Exception as e:
        print("## E %s %s %s" % (p[0], p[1][:60], str(e)[:80]), flush=True)


jobs = [l.strip().split("|", 1) for l in open(os.path.join(ROOT, "tools", "verify_codes.txt"), encoding="utf-8")]
jobs = [p for p in jobs if len(p) == 2 and p[0] in F]
with ThreadPoolExecutor(8) as ex:
    list(ex.map(one, jobs))
