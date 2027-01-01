"""시험 (출력만, probe 가지): 오래된 지수 종가 출처가 있는지 본다."""
import json, urllib.request, urllib.parse, ssl, time
CTX = ssl.create_default_context()
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"


def get(url, data=None, headers=None, t=40):
    h = {"User-Agent": UA, "Accept": "*/*"}
    h.update(headers or {})
    try:
        with urllib.request.urlopen(urllib.request.Request(url, data=data, headers=h), timeout=t, context=CTX) as r:
            return r.read().decode("utf-8", "replace")
    except Exception as e:  # noqa: BLE001
        return "ERR " + str(e)[:80]


def show(tag, t):
    print("## %s len=%d %s" % (tag, len(t), t[:400].replace("\n", " ")), flush=True)


# 1) KRX 정보데이터시스템 지수 일별 (코스피 1=코스피, 2=코스닥)
for idx, name in (("1", "KOSPI"), ("2", "KOSDAQ")):
    for s, e in (("19800101", "19801231"), ("19961201", "19961231")):
        body = urllib.parse.urlencode({"bld": "dbms/MDC/STAT/standard/MDCSTAT00301", "locale": "ko_KR", "tboxindIdx_finder_equidx0_0": name,
                                       "indIdx": idx, "indIdx2": "001", "codeNmindIdx_finder_equidx0_0": name,
                                       "param1indIdx_finder_equidx0_0": "", "strtDd": s, "endDd": e, "share": "2", "money": "3",
                                       "csvxls_isNo": "false"}).encode()
        t = get("https://data.krx.co.kr/comm/bldAttendant/getJsonData.cmd", body,
                {"Referer": "https://data.krx.co.kr/contents/MDC/MDI/mdiLoader/index.cmd?menuId=MDC0201010101", "X-Requested-With": "XMLHttpRequest",
                 "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8"})
        try:
            rows = json.loads(t).get("output") or json.loads(t).get("OutBlock_1") or []
            show("krx %s %s-%s rows=%d" % (name, s, e, len(rows)), json.dumps(rows[:2] + rows[-1:], ensure_ascii=False))
        except Exception:  # noqa: BLE001
            show("krx %s %s" % (name, s), t)
# 2) 네이버 국내 지수 일별 1980~
show("naver KOSPI 1980", get("https://api.finance.naver.com/siseJson.naver?symbol=KOSPI&requestType=1&startTime=19800101&endTime=19801231&timeframe=day"))
show("naver KOSDAQ 1996", get("https://api.finance.naver.com/siseJson.naver?symbol=KOSDAQ&requestType=1&startTime=19960101&endTime=19961231&timeframe=day"))
# 3) CNBC 긴 범위
for rng in ("ALL", "MAX", "10Y", "20Y"):
    t = get("https://ts-api.cnbc.com/harmony/app/charts/%s.json?symbol=.SPX" % rng)
    try:
        b = (json.loads(t).get("barData") or {}).get("priceBars") or []
        show("cnbc %s bars=%d" % (rng, len(b)), json.dumps(b[:1] + b[-1:]))
    except Exception:  # noqa: BLE001
        show("cnbc %s" % rng, t)
# 4) 네이버 해외지수 일별·월별 범위
show("naver world day", get("https://api.stock.naver.com/chart/foreign/index/.INX/day?startDateTime=199001010000&endDateTime=199912312359"))
show("naver world year", get("https://api.stock.naver.com/chart/foreign/index/.INX/year?startDateTime=198001010000&endDateTime=202612312359"))
# 5) FRED (느릴 수 있음)
show("fred NASDAQCOM", get("https://fred.stlouisfed.org/graph/fredgraph.csv?id=NASDAQCOM", t=90))
# 6) 나스닥 지수 과거
show("nasdaq SPX", get("https://api.nasdaq.com/api/quote/SPX/historical?assetclass=index&fromdate=1990-01-01&limit=9999&todate=1990-12-31",
                      headers={"Accept": "application/json", "Origin": "https://www.nasdaq.com", "Referer": "https://www.nasdaq.com/"}))
# 7) 야후 월봉 가장 오래된 값
for s in ("%5EGSPC", "%5EDJI", "%5EIXIC", "%5ENDX", "%5ESOX", "%5EN225", "%5EHSI", "000001.SS", "%5EKS11", "%5EKQ11"):
    t = get("https://query1.finance.yahoo.com/v8/finance/chart/%s?range=max&interval=1mo" % s)
    try:
        r = json.loads(t)["chart"]["result"][0]; ts = r.get("timestamp") or []
        print("## yahoo %s 첫 %s 개수 %d" % (s, time.strftime("%Y-%m", time.gmtime(ts[0])) if ts else None, len(ts)), flush=True)
    except Exception:  # noqa: BLE001
        show("yahoo " + s, t)
