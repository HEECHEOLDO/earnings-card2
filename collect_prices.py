#!/usr/bin/env python3
"""
연간 수익률 수집기 -> data/returns.json

국내는 네이버 수정주가로 계산하며 배당은 제외한다. 큰 차이는 별도 일봉으로 검증한다.
미국은 알파밴티지의 배당 재투자 조정종가를 사용한다.

브라우저에서 직접 부르면 CORS 에 막히지만, 여기서는 서버에서 부르므로
그런 제약이 없다. 결과를 JSON 으로 저장해두면 화면은 그 파일만 읽으면 된다.

사용법:
    python3 collect_prices.py                # data/index.json + data/us/index.json 전체
    python3 collect_prices.py 005930 AAPL    # 종목 지정
    python3 collect_prices.py --kr           # 국내만
    python3 collect_prices.py --us           # 해외만
    python3 collect_prices.py --limit 50     # 앞에서 50종목만 (시험용)

표준 라이브러리만 사용한다.
"""

from market_integrity import save_json_files, verify_prices
import gzip
import http.cookiejar
import json
import source_capture as capture
import os
import re
import sys
import time
import urllib.parse
import urllib.request
import urllib.error
from datetime import datetime, timezone, timedelta

# 국내 — 네이버 (수정주가, 인증 없음)
NAVER = ("https://api.finance.naver.com/siseJson.naver"
         "?symbol=%s&requestType=1&startTime=%s&endTime=%s&timeframe=month")
# 해외 — Stooq. 2026-10 부터 자바스크립트 검증이 걸려 스크립트로는 못 받는다.
# from_stooq() 와 아래 두 줄은 되살릴 때를 대비해 남겨 두지만 부르지 않는다.
STOOQ_HOSTS = ["https://stooq.com", "https://stooq.pl"]
STOOQ_PATH = "/q/d/l/?s=%s&i=m"
# 해외 — 알파밴티지 (키 필요, 하루 25회 제한)
AV = ("https://www.alphavantage.co/query?function=TIME_SERIES_MONTHLY_ADJUSTED"
      "&symbol=%s&apikey=%s")
AV_WEEK = ("https://www.alphavantage.co/query?function=TIME_SERIES_WEEKLY_ADJUSTED"
           "&symbol=%s&apikey=%s")
AV_KEY = os.environ.get("AV_KEY") or "5HNBQW8WQEJNTZWS"
AV_BUDGET = 25          # 하루 한도 25회를 그대로 쓴다 (확인용 호출을 없앴다)
# 알파밴티지는 하루 한도와 별개로 '초당 1회'를 지켜야 한다. 안 지키면
#   "Please consider spreading out your free API requests more sparingly
#    (1 request per second)"
# 가 돌아오고 그날 수집이 거기서 멈춘다. 국내(네이버)는 SLEEP 0.12 로
# 충분하므로 전체를 늦추지 않고 알파밴티지 호출에만 간격을 둔다.
# 25회를 다 써도 33초면 끝난다.
AV_SLEEP = 1.3

# 예비 — 야후 (쿠키·토큰 필요, 자주 막힘)
CHART = "https://query2.finance.yahoo.com/v8/finance/chart/%s?range=%s&interval=1mo"
COOKIE_URL = "https://fc.yahoo.com/"
CRUMB_URL = "https://query2.finance.yahoo.com/v1/test/getcrumb"
RANGE = "25y"
OUT = "data/returns.json"
OUT_M = "data/monthly_us.json"   # 해외 월말 종가 — 기준점 계산용
MONTH_KEEP = 21 * 12             # 21년치 보관 (20년 카드까지 커버)
UA = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/124.0 Safari/537.36")

SLEEP = 0.12
YEARS_KEEP = 30


KR_CODE = re.compile(r"\d[0-9A-Z]{5}")


def is_kr(code):
    """국내 종목코드 — 6자리, 새 상장사는 영문이 섞인다 (0158S0)"""
    return bool(KR_CODE.fullmatch(code or ""))


def log(*a):
    print(*a, file=sys.stderr, flush=True)

# 지수 ETF — 종목 목록에 없어서 따로 넣는다
EXTRA = [
    # --- 지수 (한·미 공통 인기) ---
    ("SPY",  "SPY",  "US", "S&P500"),
    ("VOO",  "VOO",  "US", "S&P500 뱅가드"),
    ("IVV",  "IVV",  "US", "S&P500 아이셰어즈"),
    ("SPLG", "SPLG", "US", "S&P500 저비용"),
    ("QQQ",  "QQQ",  "US", "나스닥100"),
    ("QQQM", "QQQM", "US", "나스닥100 저비용"),
    ("DIA",  "DIA",  "US", "다우존스30"),
    ("IWM",  "IWM",  "US", "러셀2000 소형주"),
    ("VTI",  "VTI",  "US", "미국 전체"),
    ("VUG",  "VUG",  "US", "성장주"),
    ("VTV",  "VTV",  "US", "가치주"),
    # --- 시총 순위 영상용 — 미국 시총 상위에 오른 적 있는 외국 회사(ADR)·빠져 있던 대형주 (2026-11) ---
    ("TSM",  "TSMC",       "US", "대만 반도체 (ADR)"),
    ("BABA", "알리바바",    "US", "중국 전자상거래 (ADR)"),
    ("TM",   "도요타",      "US", "일본 자동차 (ADR)"),
    ("NVO",  "노보노디스크", "US", "덴마크 제약 (ADR)"),
    ("ASML", "ASML",       "US", "네덜란드 반도체 장비"),
    ("SHEL", "셸",          "US", "영국 석유 (ADR)"),
    ("SLB",  "슐럼버거",    "US", "석유 서비스"),
    ("UPS",  "UPS",        "US", "물류"),
    ("TMUS", "T모바일",     "US", "통신"),
    # --- 레버리지·인버스 (서학개미 순매수 상위) ---
    ("TQQQ", "TQQQ", "US", "나스닥100 3배"),
    ("QLD",  "QLD",  "US", "나스닥100 2배"),
    ("SQQQ", "SQQQ", "US", "나스닥100 -3배"),
    ("SSO",  "SSO",  "US", "S&P500 2배"),
    ("UPRO", "UPRO", "US", "S&P500 3배"),
    ("SOXL", "SOXL", "US", "반도체 3배"),
    ("SOXS", "SOXS", "US", "반도체 -3배"),
    ("TMF",  "TMF",  "US", "장기채 3배"),
    # --- 배당 ---
    ("SCHD", "SCHD", "US", "배당성장"),
    ("JEPI", "JEPI", "US", "S&P500 커버드콜 월배당"),
    ("JEPQ", "JEPQ", "US", "나스닥 커버드콜 월배당"),
    ("VYM",  "VYM",  "US", "고배당"),
    ("VIG",  "VIG",  "US", "배당성장 뱅가드"),
    ("DVY",  "DVY",  "US", "고배당 아이셰어즈"),
    ("O",    "O",    "US", "리얼티인컴 월배당"),
    # --- 섹터·테마 ---
    ("SOXX", "SOXX", "US", "반도체"),
    ("SMH",  "SMH",  "US", "반도체 밴엑"),
    ("XLK",  "XLK",  "US", "기술"),
    ("XLF",  "XLF",  "US", "금융"),
    ("XLE",  "XLE",  "US", "에너지"),
    ("XLV",  "XLV",  "US", "헬스케어"),
    ("XLU",  "XLU",  "US", "유틸리티"),
    ("ARKK", "ARKK", "US", "혁신기술 아크"),
    ("VNQ",  "VNQ",  "US", "리츠"),
    # --- 채권·원자재·해외 ---
    ("TLT",  "TLT",  "US", "미국 장기채"),
    ("IEF",  "IEF",  "US", "미국 중기채"),
    ("BND",  "BND",  "US", "미국 채권 전체"),
    ("AGG",  "AGG",  "US", "미국 종합채권"),
    ("GLD",  "GLD",  "US", "금"),
    ("SLV",  "SLV",  "US", "은"),
    ("VEA",  "VEA",  "US", "선진국 (미국 제외)"),
    ("VWO",  "VWO",  "US", "신흥국"),
    ("VXUS", "VXUS", "US", "미국 제외 전세계"),
    # --- 국내 상장 ETF ---
    ("069500", "KODEX 200", "KR", "코스피200"),
    ("102110", "TIGER 200", "KR", "코스피200"),
    ("229200", "KODEX 코스닥150", "KR", "코스닥150"),
    ("122630", "KODEX 레버리지", "KR", "코스피200 2배"),
    ("252670", "KODEX 200선물인버스2X", "KR", "코스피200 -2배"),
    ("233740", "KODEX 코스닥150레버리지", "KR", "코스닥150 2배"),
    ("360750", "TIGER 미국S&P500", "KR", "S&P500"),
    ("133690", "TIGER 미국나스닥100", "KR", "나스닥100"),
    ("379800", "KODEX 미국S&P500", "KR", "S&P500"),
    ("379810", "KODEX 미국나스닥100", "KR", "나스닥100"),
    ("453810", "KODEX 인도Nifty50", "KR", "인도 니프티50"),     # 예전 이름표 'KODEX 미국S&P500TR' 은 틀린 것 (2027-01 확인)
    ("458730", "TIGER 미국배당다우존스", "KR", "SCHD 국내판"),
    ("446720", "SOL 미국배당다우존스", "KR", "SCHD 국내판"),
    ("091160", "KODEX 반도체", "KR", "국내 반도체"),
    ("091170", "KODEX 은행", "KR", "국내 은행"),
    ("305720", "KODEX 2차전지산업", "KR", "2차전지"),
    ("132030", "KODEX 골드선물", "KR", "금"),
]

# 카드에 쓸 만한 해외 종목. 하루 25회뿐이라 순서가 전부다.
# 이 목록을 먼저 채우면 6일이면 '그때 샀다면' 해외 탭을 열 수 있고,
# 나머지 400종목은 그 뒤로 계속 채워진다.
# (연간 수익률 탭은 지금처럼 전체를 쓴다 — 목록을 쪼개지 않는다)
CARD_US = set("""
AAPL MSFT NVDA GOOGL GOOG AMZN META TSLA AVGO BRK-B LLY JPM V XOM UNH MA JNJ PG
COST HD ABBV WMT NFLX BAC KO CRM CVX AMD PEP TMO ADBE LIN MRK ACN MCD CSCO ABT
ORCL WFC DIS QCOM INTC TXN IBM GE CAT NOW VZ AMGN INTU ISRG CMCSA PFE AXP SPGI
UNP GS NEU MS RTX T PGR LOW HON BKNG ELV BLK SYK VRTX TJX C MDT SCHW LMT ADI
DE BSX PLD MMC CB ADP MDLZ REGN ETN AMT CI SBUX BA MO SO ZTS DUK PANW SHW ICE
CME EQIX ITW KLAC SNPS CDNS MU APH MSI PYPL ANET CRWD ABNB UBER PLTR COIN MRNA
SMCI DELL MAR CMG F GM NKE SQ SHOP ARM
SPY VOO IVV QQQ QQQM DIA IWM VTI VUG VTV TQQQ QLD SQQQ SSO UPRO SOXL SOXS TMF
SCHD JEPI JEPQ VYM VIG DVY O SOXX SMH XLK XLF XLE XLV XLU ARKK VNQ
TLT IEF BND AGG GLD SLV VEA VWO VXUS
""".split())

_calls = 0
_session = None
USE_YAHOO = False
_crumb = ""
DEBUG = False


def open_session():
    """야후는 2024년부터 쿠키와 crumb 토큰을 요구한다.

    쿠키를 먼저 받고, 그 쿠키로 crumb 을 받아 이후 요청에 붙인다.
    """
    global _session, _crumb
    jar = http.cookiejar.CookieJar()
    _session = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
    _session.addheaders = [("User-Agent", UA),
                           ("Accept", "*/*"),
                           ("Accept-Language", "en-US,en;q=0.9")]
    try:
        _session.open(COOKIE_URL, timeout=15).read()
    except Exception as e:                    # noqa: BLE001
        # fc.yahoo.com 은 404 를 주기도 하는데 쿠키만 받으면 된다
        if DEBUG:
            log("  쿠키 응답: %r" % e)
    try:
        r = _session.open(CRUMB_URL, timeout=15)
        _crumb = r.read().decode("utf-8").strip()
    except Exception as e:                    # noqa: BLE001
        log("! crumb 토큰을 받지 못했습니다: %r" % e)
        _crumb = ""
    if _crumb:
        log("crumb 토큰 확보 (%s…)" % _crumb[:6])
    else:
        log("crumb 없이 진행합니다 (실패할 수 있습니다)")
    return _crumb


def get_json(url, tries=3):
    """실패하면 이유를 문자열로 함께 돌려준다."""
    global _calls
    if _session is None:
        open_session()
    if _crumb and "crumb=" not in url:
        url += "&crumb=" + urllib.parse.quote(_crumb)

    last = ""
    for i in range(tries):
        try:
            _calls += 1
            req = urllib.request.Request(url, headers={"Accept-Encoding": "gzip"})
            with _session.open(req, timeout=25) as r:
                raw = r.read()
                if r.headers.get("Content-Encoding") == "gzip":
                    raw = gzip.decompress(raw)
            time.sleep(SLEEP)
            return json.loads(raw.decode("utf-8")), ""
        except urllib.error.HTTPError as e:
            last = "HTTP %d" % e.code
            if e.code == 404:
                return None, last
            if e.code in (401, 403):
                # 토큰이 만료됐을 수 있으니 한 번 새로 받는다
                if i == 0:
                    open_session()
                    continue
                return None, last
            time.sleep(1.2 + i)
        except Exception as e:                # noqa: BLE001
            last = type(e).__name__
            time.sleep(1.2 + i)
    return None, last or "실패"


def get_text(url, tries=3, use_session=False):
    """본문을 문자열로 받는다."""
    global _calls
    last = ""
    for i in range(tries):
        try:
            _calls += 1
            if use_session:
                if _session is None:
                    open_session()
                r = _session.open(urllib.request.Request(
                    url, headers={"Accept-Encoding": "gzip"}), timeout=25)
            else:
                r = urllib.request.urlopen(urllib.request.Request(url, headers={
                    "User-Agent": UA, "Accept": "*/*",
                    "Accept-Encoding": "gzip",
                    "Referer": "https://finance.naver.com/"}), timeout=25)
            raw = r.read()
            if r.headers.get("Content-Encoding") == "gzip":
                raw = gzip.decompress(raw)
            time.sleep(SLEEP)
            return raw.decode("utf-8", "ignore"), ""
        except urllib.error.HTTPError as e:
            last = "HTTP %d" % e.code
            if e.code == 404:
                return None, last
            if e.code == 429:                 # 너무 빠르다 — 점점 더 쉰다
                time.sleep(3 * (i + 1))
            else:
                time.sleep(1.2 + i)
        except Exception as e:                # noqa: BLE001
            last = type(e).__name__
            time.sleep(1.2 + i)
    return None, last or "실패"


_av_last = [0.0]


def av_get(url, tries=2):
    """알파밴티지 전용 — 초당 1회를 지켜 부른다.

    get_text 를 그대로 쓰면 SLEEP(0.12초) 간격으로 날아가 바로 거절당한다.
    여기서 직전 호출 시각을 기억해 모자란 만큼만 더 쉰다.
    """
    if not AV_KEY:
        return None, "AV_KEY 미설정"
    why = "실패"
    for _ in range(tries):
        gap = time.time() - _av_last[0]
        if gap < AV_SLEEP:
            time.sleep(AV_SLEEP - gap)
        _av_last[0] = time.time()
        capture.meter('av','attempt' if _ == 0 else 'retry')
        txt, why = get_text(url, tries=1)
        if not txt:
            capture.meter('av','limited' if why == 'HTTP 429' else 'failure')
            if why == 'HTTP 429':
                break
        if txt:
            return txt, why
    return None, why


def refine_first_year(years, listed, fetch_fine):
    """첫해를 더 촘촘한 자료로 다시 계산한다.

    월별로는 상장 달이 빠지거나 그 달 말일부터 잡히므로,
    첫해에 한해 일별(국내)·주별(해외) 자료로 시작 종가를 바꾼다.
    fetch_fine(year) -> [(YYYYMMDD, 종가)] 또는 None
    """
    if not years or not listed:
        return years, listed
    y0 = listed[:4]
    if y0 not in years:
        return years, listed
    fine = None
    try:
        fine = fetch_fine(int(y0))
    except Exception:                         # noqa: BLE001
        fine = None
    if not fine:
        return years, listed
    fine = [(d, v) for d, v in fine if str(d)[:4] == y0 and v]
    if len(fine) < 2:
        return years, listed
    fine.sort()
    d_first, v_first = fine[0]
    v_last = fine[-1][1]
    if not v_first:
        return years, listed
    years[y0] = round((v_last / v_first - 1) * 100, 2)
    d = str(d_first)[:8]
    return years, "%s-%s-%s" % (d[:4], d[4:6], d[6:8])


def naver_daily(code, year):
    """국내 — 그해 일별 종가."""
    url = NAVER.replace("timeframe=month", "timeframe=day") % (code, "%d0101" % year, "%d1231" % year)
    txt, _ = get_text(url)
    if not txt:
        return None
    try:
        rows = json.loads(txt.strip().replace("'", '"'))
    except Exception:                         # noqa: BLE001
        return None
    out = []
    for r in rows[1:]:
        try:
            out.append((str(r[0])[:8], float(r[4])))
        except Exception:                     # noqa: BLE001
            continue
    return out


def alpha_weekly(code):
    """해외 — 주별 조정종가 전체 (첫해 정밀화용)."""
    txt, _ = av_get(AV_WEEK % (code.replace(".", "-"), AV_KEY))
    if not txt:
        return None
    try:
        j = json.loads(txt)
    except Exception:                         # noqa: BLE001
        return None
    kind, msg = av_trouble(j)
    if kind:
        log("  !! 주별(WEEKLY_ADJUSTED) %s" % kind)
        return "LIMIT"
    ts = j.get("Weekly Adjusted Time Series")
    if not ts:
        return None
    out = []
    for d in sorted(ts):
        try:
            out.append((d[:10].replace("-", ""), float(ts[d]["5. adjusted close"])))
        except Exception:                     # noqa: BLE001
            continue
    return out


def month_end_series(pairs):
    """[(YYYYMMDD, 종가)] -> {"s":"YYYY-MM", "v":[...]}  (달이 비면 null)

    달마다 마지막 값만 남기고 연속된 달 배열로 눕힌다. 키를 달마다 적지 않아
    파일이 3분의 1로 줄고, 카드 쪽에서는 첨자 계산만으로 N년 전을 집는다.
    """
    by = {}
    for d, v in pairs:
        if not v:
            continue
        by[str(d)[:6]] = float(v)
    if not by:
        return None
    keys = sorted(by)[-MONTH_KEEP:]
    y0, m0 = int(keys[0][:4]), int(keys[0][4:6])
    y1, m1 = int(keys[-1][:4]), int(keys[-1][4:6])
    n = (y1 - y0) * 12 + (m1 - m0) + 1
    out = [None] * n
    for k in keys:
        i = (int(k[:4]) - y0) * 12 + int(k[4:6]) - m0
        v = by[k]
        # 유효숫자 6자리면 충분하다 — 파일 크기를 반으로 줄인다
        out[i] = round(v, max(0, 6 - len("%d" % abs(int(v) or 1))))
    return {"s": "%04d-%02d" % (y0, m0), "v": out}


def yearly_from_pairs(pairs):
    """[(YYYYMMDD, 종가)] -> (연도별 수익률(%), 첫해 시작일)

    보통 해: 전년도 말 종가 대비.
    첫해(전년도가 없음): 그해 첫 거래월 종가 → 연말 종가.
      상장이든 자료 시작이든 '몇 월부터' 인지 같이 돌려주므로
      화면에서 그만큼만 햇수로 센다.
    """
    first, last = {}, {}
    for d, v in pairs:
        if not v:
            continue
        y = int(str(d)[:4])
        if y not in first:
            first[y] = (str(d)[:8], v)
        last[y] = v
    years = sorted(last)
    if not years:
        return None, None

    out, listed = {}, None
    y0 = years[0]
    d0 = first[y0][0]
    if first[y0][1] and last[y0] != first[y0][1]:
        out[str(y0)] = round((last[y0] / first[y0][1] - 1) * 100, 2)
        listed = "%s-%s-%s" % (d0[:4], d0[4:6], d0[6:8])
    elif first[y0][1]:
        # 그해 자료가 한 달치뿐이면 수익률이 0 이라 의미가 없다 — 건너뛴다
        pass

    for i in range(1, len(years)):
        a, b = years[i - 1], years[i]
        if b != a + 1 or not last[a]:
            continue                          # 중간이 비면 잇지 않는다
        out[str(b)] = round((last[b] / last[a] - 1) * 100, 2)
    # 거래정지로 한 해가 통째로 0% 였다가 다음 해 1,000% 넘게 뛰면, 재개 때 감자·병합이 반영 안 된 값이다
    # (제일바이오 2024·2025 0% → 2026 +15,285%). 그 해는 비운다 (2026-11 점검)
    for k in list(out):
        if out[k] > 1000 and out.get(str(int(k) - 1)) == 0.0:
            del out[k]
    if not out:
        return None, None

    keep = sorted(out)[-YEARS_KEEP:]
    out = {k: out[k] for k in keep}
    if listed and str(y0) not in out:
        listed = None
    return out, listed


def kr_close_limit(now=None):
    """지연된 예약 수집이 장중 시세를 당일 종가로 게시하지 않게 한다."""
    now = now or datetime.now(timezone(timedelta(hours=9)))
    day = now.date()
    if (now.hour, now.minute) < (15, 40):
        day -= timedelta(days=1)
    while day.weekday() >= 5:
        day -= timedelta(days=1)
    return day.strftime("%Y%m%d")


def from_naver(code):
    """국내 — 네이버 월봉. 수정주가라 액면분할이 반영돼 있다."""
    close_limit = kr_close_limit()
    url = NAVER % (code, "19900101", close_limit)
    txt, why = get_text(url)
    if not txt:
        return None, why
    # 파이썬 리터럴에 가까운 형태라 따옴표만 바꿔 읽는다
    try:
        rows = json.loads(txt.strip().replace("'", '"'))
    except Exception:                         # noqa: BLE001
        return None, "형식 오류"
    pairs, last_dt = [], ""
    for r in rows[1:]:
        try:
            pairs.append((str(r[0])[:8], float(r[4])))
            last_dt = str(r[0])[:8]
        except Exception:                     # noqa: BLE001
            continue
    if not pairs:
        return None, "값 없음"
    if any(d > close_limit for d, _ in pairs):
        return None, "마감 전 시세 제외"
    # 병합이 월중이면 월 시가는 병합 전일 수도 있다. 검증 당시 월봉과
    # 전년 말 종가까지 맞을 때만 이전 달을 환산한다. 당해 종가는 고정하지 않는다.
    from collect_anchor import actions
    # 최신 병합부터 환산하면 과거 경계의 양쪽 가격은 이후 병합 배수만큼 커진다.
    scale = 1
    for event in reversed(actions().get(code, [])):
        cut, factor = event["first_trade"], event["factor"]
        if not pairs[0][0] < cut <= last_dt:
            continue
        month = cut[:6]
        first = next((r for r in rows[1:] if r and str(r[0])[:6] == month), None)
        prior = [(d, v) for d, v in pairs if d[:6] < month]
        if "month_before" in event:
            end, price = event["year_end"]
            base = dict(pairs).get(end)
            date, value = event["month_before"]
            price *= scale
            value *= scale
            if base == price * factor and prior and prior[-1] == (date, value * factor):
                scale *= factor
                continue  # 공급처가 소급 조정한 월봉
            if (base != price or not prior or prior[-1] != (date, value) or not first
                    or len(first) < 5 or str(first[0]) < cut or first[1] not in (event["month_open"], event["month_open"] * scale)):
                return None, "병합 기준 확인 필요"
        elif not (first and prior and prior[-1][1] == event["before"] and first[1] == event["after"]
                  and prior[-1][1] * factor == first[1]):
            continue
        pairs = [(d, v * factor if d[:6] < month else v) for d, v in pairs]
        scale *= factor
    y, listed = yearly_from_pairs(pairs)
    if not y:
        return None, "기간이 짧음"
    # 첫해는 일별 자료로 첫 거래일 종가부터 다시 계산한다 (네이버는 한도 없음)
    if listed:
        y, listed = refine_first_year(y, listed, lambda yr: naver_daily(code, yr))
    y["_asof"] = "%s-%s-%s" % (last_dt[:4], last_dt[4:6], last_dt[6:8])
    y["_listed"] = listed
    # 전년 말과 현재 월봉이 같은 주식 단위인지 검증할 때만 사용한다.
    year = int(last_dt[:4])
    base = next(((int(d), v) for d, v in reversed(pairs) if d[:4] == str(year - 1)), None)
    if base:
        y["_kr_bounds"] = (base, (int(last_dt), pairs[-1][1]))
    return y, None


def from_stooq(code):
    """해외 — Stooq 월별 CSV."""
    sym = code.replace(".", "-").lower() + ".us"
    txt, why = None, ""
    for host in STOOQ_HOSTS:                  # 한쪽이 막히면 다른 주소로
        txt, why = get_text(host + STOOQ_PATH % sym)
        if txt and txt.lower().lstrip().startswith("date"):
            break
    if not txt:
        return None, why
    txt = txt.replace("\r\n", "\n").replace("\r", "\n").strip()
    lines = [x for x in txt.split("\n") if x.strip()]
    if not lines or not lines[0].lower().startswith("date"):
        head = txt[:90].replace("\n", " | ")
        if DEBUG:
            log("  Stooq(%s) 응답: %s" % (sym, head))
        if "limit" in txt.lower():
            return None, "Stooq 한도 초과"
        return None, "형식 오류(%s)" % head[:36]
    if len(lines) < 3:
        return None, "자료가 너무 적음"
    pairs, last_dt = [], ""
    for ln in lines[1:]:
        c = ln.split(",")
        if len(c) < 5:
            continue
        try:
            pairs.append((c[0][:10].replace("-", ""), float(c[4])))
            last_dt = c[0][:10]
        except Exception:                     # noqa: BLE001
            continue
    if not pairs:
        return None, "값 없음"
    y, listed = yearly_from_pairs(pairs)
    if not y:
        return None, "기간이 짧음"
    y["_asof"] = last_dt
    y["_listed"] = listed
    y["_pairs"] = pairs
    return y, None


def av_trouble(j):
    """알파밴티지가 자료 대신 보낸 안내문을 종류별로 가른다.
       예전에는 전부 '한도 초과'로 뭉뚱그려서, 키가 막힌 건지 한도인지
       구분이 안 됐다. 그래서 며칠째 안 받아져도 이유를 알 수 없었다."""
    msg = j.get("Note") or j.get("Information") or j.get("Error Message")
    if not msg:
        return None, None
    low = str(msg).lower()
    # 한도 안내문에도 'premium plans' 링크가 들어 있다. 한도를 먼저 본다.
    if ("rate limit" in low or "per day" in low or "per minute" in low
            or "call frequency" in low or "requests per" in low):
        return "한도 초과", msg
    if "premium endpoint" in low or "is a premium" in low:
        return "유료 전용", msg
    if "apikey" in low or "invalid" in low:
        return "키 문제", msg
    return "거절됨", msg


def from_alpha(code):
    """해외 — 알파밴티지 월별 조정종가. 배당 재투자가 포함된 총수익률."""
    txt, why = av_get(AV % (code.replace(".", "-"), AV_KEY))
    if not txt:
        return None, why
    try:
        j = json.loads(txt)
    except Exception:                         # noqa: BLE001
        return None, "형식 오류"
    kind, msg = av_trouble(j)
    if kind:
        if kind != "한도 초과":
            log("  !! 알파밴티지 %s" % kind)
        return None, kind
    ts = j.get("Monthly Adjusted Time Series")
    if not ts:
        return None, "자료 없음"
    pairs, last_dt = [], ""
    for d in sorted(ts):
        try:
            pairs.append((d[:10].replace("-", ""), float(ts[d]["5. adjusted close"])))
            last_dt = d[:10]
        except Exception:                     # noqa: BLE001
            continue
    y, listed = yearly_from_pairs(pairs)
    if not y:
        return None, "기간이 짧음"
    # 첫해가 1월이 아니면(상장 가능성) 주별 자료로 시작을 바로잡는다.
    # 호출 1회가 더 들어가므로 예산이 남아 있을 때만.
    # 주별 자료는 '있으면 좋은' 보정이다. 이것 때문에 월별 수집까지
    # 멈추면 안 된다. 예전에는 여기서 예산을 0으로 밀어버려서
    # 하루에 딱 한 종목만 받아지고 있었다.
    y["_pairs"] = pairs
    if (listed and listed[5:7] != "01"
            and not _refine_off[0] and _av_extra[0] > 2):
        _av_extra[0] -= 1
        wk = alpha_weekly(code)
        if wk == "LIMIT":
            _refine_off[0] = True             # 정밀화만 끈다
            log("  첫해 정밀화를 끕니다 — 월별 수집은 계속합니다")
        elif wk:
            y, listed = refine_first_year(y, listed, lambda yr: wk)
    y["_asof"] = last_dt
    y["_listed"] = listed
    return y, None


_av_extra = [0]           # 남은 알파밴티지 호출 수 (수집 루프와 같은 리스트를 가리킨다)
_refine_off = [False]     # 주별 자료가 막히면 첫해 정밀화만 끈다


def yahoo_symbol(code, desc=""):
    """야후 기호로 바꾼다.

    국내는 코스피 .KS, 코스닥 .KQ 로 접미사가 다르다.
    미국은 점을 대시로 바꾼다 (BRK.B -> BRK-B).
    """
    if is_kr(code):
        return code + (".KQ" if "코스닥" in (desc or "") else ".KS")
    return code.replace(".", "-")


def annual_returns(symbol):
    """연도별 수익률(%) 을 돌려준다. 조정종가 기준이라 배당이 포함된다."""
    j, why = get_json(CHART % (symbol, RANGE))
    if not j:
        return None, why or "응답 없음"
    res = (j.get("chart") or {}).get("result")
    if not res:
        return None, "데이터 없음"
    r = res[0]
    stamps = r.get("timestamp") or []
    ind = r.get("indicators") or {}
    adj = (ind.get("adjclose") or [{}])[0].get("adjclose")
    if not adj:
        adj = (ind.get("quote") or [{}])[0].get("close")
    if not stamps or not adj:
        return None, "종가 없음"

    # 연도별 마지막 유효 종가
    last = {}
    for t, v in zip(stamps, adj):
        if v is None:
            continue
        y = datetime.fromtimestamp(t, timezone.utc).year
        last[y] = v

    years = sorted(last)
    if len(years) < 2:
        return None, "기간이 짧음"

    out = {}
    for i in range(1, len(years)):
        a, b = years[i - 1], years[i]
        if b != a + 1:
            continue                          # 중간이 비면 잇지 않는다
        if not last[a]:
            continue
        out[str(b)] = round((last[b] / last[a] - 1) * 100, 2)
    if not out:
        return None, "계산할 값 없음"

    keep = sorted(out)[-YEARS_KEEP:]
    return {k: out[k] for k in keep}, None


def load_universe(args, only):
    """[(코드, 이름, 시장, 설명)] 목록."""
    items, seen = [], set()

    def add(code, name, market, desc=""):
        if code in seen:
            return
        seen.add(code)
        items.append((code, name, market, desc))

    if args:
        for a in args:
            mk = "KR" if is_kr(a) else "US"
            add(a.upper() if mk == "US" else a, a, mk)
        return items

    for code, name, market, desc in EXTRA:
        if only in (None, market):
            add(code, name, market, desc)

    if only in (None, "KR"):
        try:
            with open("data/index.json", encoding="utf-8") as f:
                for c in json.load(f).get("companies", []):
                    add(c["code"], c.get("name") or c["code"], "KR", c.get("market") or "")
        except Exception:                     # noqa: BLE001
            log("! data/index.json 을 읽지 못했습니다 (국내 건너뜀)")
        # 시가총액 목록에 있는데 실적 목록엔 없는 회사(은행·보험·지주 — KB금융·신한지주·삼성생명 등)도 주가 차트·수익률은 그린다
        #  (시총 순위·업종 회전·52주 범위 카드가 이 회사들 차트를 찾는다) 2026-12
        try:
            with open("data/mcap.json", encoding="utf-8") as f:
                for c, v in (json.load(f).get("stocks") or {}).items():
                    if is_kr(c):
                        add(c, (v or {}).get("n") or c, "KR", "")
        except Exception:                     # noqa: BLE001
            pass
        # 새로 상장한 회사 — 아직 실적 보고서가 없어 위 목록에 없는 곳(엠비디)이나 은행(케이뱅크)도 주가 차트는 그린다
        try:
            with open("data/market/ipo.json", encoding="utf-8") as f:
                for x in json.load(f).get("items", []):
                    if is_kr(x.get("code", "")):
                        add(x["code"], x.get("name") or x["code"], "KR", "")
        except Exception:                     # noqa: BLE001
            pass

    if only in (None, "US"):
        try:
            with open("data/us/index.json", encoding="utf-8") as f:
                for c in json.load(f).get("companies", []):
                    add(c["code"], c["code"], "US", c.get("legal_name") or "")
        except Exception:                     # noqa: BLE001
            log("! data/us/index.json 을 읽지 못했습니다 (해외 건너뜀)")
        # 미국 시총 상위 150 중 실적 목록에 없는 곳(스페이스X·앤트로픽·SK하이닉스 ADR·노바티스·HSBC 등)도 차트·수익률은 그린다 2026-12
        try:
            with open("data/mcap_us.json", encoding="utf-8") as f:
                _m = json.load(f)
                for x in _m.get("us") or []:
                    if x.get("code"):
                        add(x["code"], x["code"], "US", x.get("name") or "")
                # 미국 상장 전체(외국 ADR 포함) 시총 상위 150 — 인포그래픽 '미국 시총 상위 100' 카드가 쓰는 목록
                _st = _m.get("stocks") or {}
                for k in sorted((k for k in _st if (_st[k] or {}).get("c")), key=lambda k: -_st[k]["c"])[:150]:
                    add(k, k, "US", _st[k].get("n") or "")
        except Exception:                     # noqa: BLE001
            pass
        # 시총 순위(미국)에 오른 회사도 — 외국 회사(TSMC·도요타 등)는 위 목록에 없어서
        # 새로 순위에 들면 월말 주가가 없어 순위 영상에서 실제 값을 못 쓴다. 이렇게 두면 저절로 따라 들어온다
        try:
            with open("data/rank.json", encoding="utf-8") as f:
                cols = json.load(f).get("cols", {})
            for k in sorted(cols):
                if not (k == "now" or k >= "2008"):     # 영상은 2009년부터 — 옛 상장폐지 회사로 하루 한도를 쓰지 않게
                    continue
                for mk in ("us", "us_only"):
                    for r in (cols[k].get(mk) or [])[:40]:
                        if r and isinstance(r[0], str) and r[0].replace(".", "").replace("-", "").isalpha():
                            add(r[0].upper(), r[1] if len(r) > 1 else r[0], "US", "")
        except Exception:                     # noqa: BLE001
            log("! data/rank.json 을 읽지 못했습니다 (시총 순위 회사 건너뜀)")

    return items


def check():
    """진단에는 키나 응답 원문을 남기지 않는다."""
    if not AV_KEY:
        log("AV_KEY 미설정")
        return
    txt, why = av_get(AV % ("AAPL", AV_KEY))
    if not txt:
        log("연결 실패: %s" % why); return
    try:
        j = json.loads(txt)
    except Exception:                         # noqa: BLE001
        log("JSON 형식 오류"); return

    kind, msg = av_trouble(j)
    if kind:
        log("판정: %s\n" % kind)
        if kind == "한도 초과":
            log("→ 오늘 25회를 다 썼습니다. 정상입니다. 내일 이어서 받습니다.")
        elif kind == "유료 전용":
            log("→ 이 엔드포인트가 유료로 바뀌었습니다. 무료로는 더 못 받습니다.")
            log("   무료 대안(Stooq 등)으로 갈아타거나 유료 요금제가 필요합니다.")
        elif kind == "키 문제":
            log("→ 키가 막혔거나 잘못됐습니다. 새 키를 받아 AV_KEY 를 바꾸세요.")
        return

    ts = j.get("Monthly Adjusted Time Series") or {}
    if not ts:
        log("알 수 없는 응답입니다. 키 목록: %s" % list(j)[:6]); return
    d = sorted(ts)
    log("월별(MONTHLY_ADJUSTED)  정상 · %d개월치 · %s ~ %s" % (len(d), d[0][:10], d[-1][:10]))

    # 주별도 쓴다. 이게 막히면 첫해 정밀화가 안 되고,
    # 예전에는 그것 때문에 수집 전체가 하루 한 종목으로 줄었다.
    log("")
    txt2, why2 = av_get(AV_WEEK % ("AAPL", AV_KEY))
    if not txt2:
        log("주별(WEEKLY_ADJUSTED)   연결 실패: %s" % why2); return
    try:
        j2 = json.loads(txt2)
    except Exception:                         # noqa: BLE001
        log("주별(WEEKLY_ADJUSTED) JSON 형식 오류"); return
    k2, m2 = av_trouble(j2)
    if k2:
        log("주별(WEEKLY_ADJUSTED)   %s" % k2)
        if k2 == "유료 전용":
            log("  → 주별은 유료입니다. 첫해 정밀화는 포기하고 월별만 씁니다.")
            log("     (새 판에서는 이래도 월별 수집이 계속됩니다)")
        elif k2 == "한도 초과":
            log("  → 방금 월별로 1회를 썼으니 한도에 걸렸을 수 있습니다.")
        return
    w = j2.get("Weekly Adjusted Time Series") or {}
    log("주별(WEEKLY_ADJUSTED)   정상 · %d주치" % len(w))
    log("\n→ 둘 다 정상이면 알파밴티지 문제는 아닙니다.")


def status():
    """저장된 자료가 언제 받아진 건지 본다."""
    try:
        with open(OUT, encoding="utf-8") as f:
            j = json.load(f)
    except Exception as e:                    # noqa: BLE001
        log("%s 를 못 읽었습니다 (%s)" % (OUT, e)); return
    items = j.get("items", {})
    us = {c: v for c, v in items.items() if not is_kr(c)}
    kr = len(items) - len(us)
    log("파일 기록 %s · 전체 %d종목 (국내 %d · 해외 %d)"
        % (j.get("updated", "?"), len(items), kr, len(us)))

    known = [(c, v) for c, v in us.items() if not is_kr(c)]
    todo = [c for c, n, m, d in load_universe([], "US") if c not in items]
    by = {}
    for c, v in known:
        by[v.get("fetched") or "(기록 없음)"] = by.get(v.get("fetched") or "(기록 없음)", 0) + 1
    log("\n해외 종목을 받아온 날")
    for k in sorted(by, reverse=True)[:14]:
        log("  %-12s %4d종목" % (k, by[k]))
    if todo:
        log("\n아직 한 번도 못 받은 해외 종목 %d개" % len(todo))
        log("  %s%s" % (" ".join(todo[:20]), " …" if len(todo) > 20 else ""))
        log("  하루 %d개씩이면 약 %d일" % (AV_BUDGET, -(-len(todo) // AV_BUDGET)))
    else:
        log("\n해외 종목은 모두 한 번씩은 받았습니다.")


# ------------------------------------------------------------------
# 해외 올해 수익률을 '어제 종가' 기준으로 맞춘다
# 알파밴티지는 하루 25회라 종목마다 한 달쯤 묵은 값이 된다.
# 알파밴티지 값(배당 재투자 포함)은 그대로 기준으로 두고, 그 날짜부터
# 어제까지의 주가 변화만 나스닥 일별 종가로 이어 붙인다.
#   올해 = (1 + 알파밴티지 올해) × (어제 종가 / 기준일 종가) - 1
# 기준일 이후의 배당은 빠지지만 길어야 한 달치라 차이는 작다.
# 원래 값은 items[code]["av"] 에 두고 매일 거기서 다시 계산한다.
# ------------------------------------------------------------------
NQ_HIST = ("https://api.nasdaq.com/api/quote/%s/historical?assetclass=%s"
           "&fromdate=%s&todate=%s&limit=400")
NQ_HEAD = {"User-Agent": UA, "Accept": "application/json, text/plain, */*",
           "Accept-Language": "en-US,en;q=0.9",
           "Origin": "https://www.nasdaq.com", "Referer": "https://www.nasdaq.com/"}


def _nq_rows(sym, cls, d0, d1):
    url = NQ_HIST % (urllib.parse.quote(sym), cls, d0, d1)
    try:
        raw = urllib.request.urlopen(urllib.request.Request(url, headers=NQ_HEAD), timeout=8).read()
        j = json.loads(raw.decode("utf-8", "replace"))
        data = j.get("data") or {}
        if (data.get("symbol") or "").upper().replace("-", ".") != sym.upper().replace("-", "."):
            return []
        rows = (data.get("tradesTable") or {}).get("rows") or []
        out = []
        for r in rows:
            try:
                m, d, y = r["date"].split("/")
                out.append(("%s-%s-%s" % (y, m, d), float(str(r["close"]).replace("$", "").replace(",", ""))))
            except Exception:                 # noqa: BLE001
                continue
        return sorted(out)
    except Exception:                         # noqa: BLE001
        return []


YH_DAILY = "https://query1.finance.yahoo.com/v8/finance/chart/%s?period1=%d&period2=%d&interval=1d"


def _yh_rows(sym, d0, d1):
    """나스닥이 막힌 날의 두 번째 출처 — 야후 일별 종가(수정 전 종가, 나스닥과 같은 기준)."""
    t0 = int(datetime.strptime(d0, "%Y-%m-%d").replace(tzinfo=timezone.utc).timestamp())
    t1 = int((datetime.strptime(d1, "%Y-%m-%d") + timedelta(days=1)).replace(tzinfo=timezone.utc).timestamp())
    url = YH_DAILY % (urllib.parse.quote(sym.replace(".", "-")), t0, t1)
    try:
        raw = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=8).read()
        r = (json.loads(raw.decode("utf-8", "replace")).get("chart") or {}).get("result") or []
        if not r:
            return []
        r = r[0]
        meta = r.get("meta") or {}
        if meta.get("currency") != "USD" or meta.get("symbol") != sym.replace(".", "-"):
            return []
        off = int((r.get("meta") or {}).get("gmtoffset") or 0)
        closes = ((r.get("indicators") or {}).get("quote") or [{}])[0].get("close") or []
        out = []
        for ts, c in zip(r.get("timestamp") or [], closes):
            if c:
                out.append((datetime.fromtimestamp(ts + off, timezone.utc).strftime("%Y-%m-%d"), float(c)))
        return sorted(out)
    except Exception:                         # noqa: BLE001
        return []


CNBC_Q = ("https://quote.cnbc.com/quote-html-webservice/restQuote/symbolType/symbol?symbols=%s"
          "&requestMethod=itv&noform=1&partnerId=2&fund=1&exthrs=1&output=json")


def _cnbc_quotes(codes):
    """세 번째 출처 — CNBC 시세 (2026-11 점검: 나스닥·야후가 막힌 날에도 GitHub 에서 열렸다. ETF 도 준다).
    {코드: (날짜, 최근 종가)} — 한 번에 40종목씩."""
    out = {}
    codes = list(codes)
    for i in range(0, len(codes), 40):
        part = codes[i:i + 40]
        sy = "|".join(c.replace("-", ".") for c in part)
        try:
            raw = urllib.request.urlopen(urllib.request.Request(CNBC_Q % urllib.parse.quote(sy, safe="|."),
                                                                headers={"User-Agent": UA}), timeout=30).read()
            q = ((json.loads(raw.decode("utf-8", "replace")).get("FormattedQuoteResult") or {})
                 .get("FormattedQuote")) or []
        except Exception as e:                    # noqa: BLE001
            log("  CNBC 실패: %s" % str(e)[:80])
            continue
        if isinstance(q, dict):
            q = [q]
        for x in q:
            try:
                sym = str(x.get("symbol") or "").replace(".", "-").upper()
                p = float(str(x.get("last") or "").replace(",", ""))
                d = str(x.get("last_time") or "")[:10]
                if sym and p > 0 and len(d) == 10 and d[4] == "-":
                    out[sym] = (d, p)
            except Exception:                     # noqa: BLE001
                continue
        time.sleep(0.5)
    return out


def _cmc_prices():
    """세 번째 출처 — 시가총액 탭이 매일 받는 표(data/mcap_us.json)의 종목별 현재가. ETF 는 없다."""
    try:
        with open("data/mcap_us.json", encoding="utf-8") as f:
            j = json.load(f)
    except Exception:                             # noqa: BLE001
        return "", {}
    d = j.get("asof") or ""
    return d, {k: v.get("p") for k, v in (j.get("stocks") or {}).items() if v.get("p")}


def _close_on(rows, day):
    """day 이전(같은 날 포함) 마지막 종가."""
    got = None
    for d, p in rows:
        if d <= day:
            got = (d, p)
    return got


def last_closed_weekday():
    """뉴욕 16:30이 지난 평일만 사용. 휴장일이면 평소처럼 시세 제공처에 확인한다."""
    from zoneinfo import ZoneInfo
    now = datetime.now(ZoneInfo("America/New_York"))
    day = now.date()
    if (now.hour, now.minute) < (16, 30):
        day -= timedelta(days=1)
    while day.weekday() >= 5:
        day -= timedelta(days=1)
    return day.isoformat()


def current_close(code, item, day):
    """해외 주가 작업에서 이미 동기화한 같은 날·같은 종가만 재조회 생략."""
    nc = item.get("nc")
    av = item.get("av") or {}
    if not (nc and len(nc) == 3 and nc[2] == item.get("asof") == day
            and av.get("asof") and item.get("ncb") == av["asof"]
            and day[:4] in item.get("years", {}) and re.fullmatch(r"[A-Za-z0-9.^=-]+", code)):
        return False
    try:
        with open(os.path.join("data/chart/us", code + ".json"), encoding="utf-8") as f:
            last = json.load(f)["d"][-1]
        return last == [int(day.replace("-", "")), nc[1]] and nc[1] > 0
    except (OSError, ValueError, TypeError, KeyError, IndexError):
        return False


def _nowcast_worker(batch, path):
    # 한 공급처가 멈춰도 이미 끝낸 종목을 잃지 않는다. 부모는 완전히 쓴 묶음만 읽는다.
    codes = sorted(batch, key=lambda code: batch[code]["asof"])
    unavailable = set()
    completed = {}
    inputs = _cmc_prices(), _monthly_snapshot()
    for start in range(0, len(codes), 40):
        group = {code: batch[code] for code in codes[start:start + 40]}
        nowcast_us(group, unavailable, inputs)
        completed.update(group)
        with open(path + ".tmp", "w", encoding="utf-8") as stream:
            json.dump(completed, stream, allow_nan=False)
        os.replace(path + ".tmp", path)
        log("해외 종가 처리 %d/%d" % (len(completed), len(batch)))


def bounded_nowcast(items, seconds):
    """외부 호출이 멈춰도 부모의 수집 결과는 보존. 완료된 해외 묶음만 합친다."""
    from multiprocessing import Process
    from tempfile import TemporaryDirectory
    from data_checks import US_LAST_SESSION
    day = last_closed_weekday()
    batch = {c: it for c, it in items.items()
             if it.get("market") == "US" and c not in US_LAST_SESSION and not current_close(c, it, day)}
    log("해외 종가 갱신 대상 %d개 · 기준 %s · 남은 시간 %d초" % (len(batch), day, seconds))
    if not batch:
        return
    if seconds <= 0:
        log("::warning::해외 종가 갱신 시간 부족 · 기존 종가 유지")
        return
    with TemporaryDirectory() as folder:
        path = os.path.join(folder, "updated.json")
        process = Process(target=_nowcast_worker, args=(batch, path))
        process.start()
        process.join(seconds)
        expired = process.is_alive()
        if expired:
            process.kill()
            process.join()
        try:
            with open(path, encoding="utf-8") as stream:
                updated = json.load(stream)
        except (OSError, ValueError):
            updated = {}
        if not isinstance(updated, dict) or not updated.keys() <= batch.keys():
            raise ValueError("해외 종가 결과 종목 불일치")
        if expired or process.exitcode or len(updated) != len(batch):
            why = "시간 초과" if expired else "작업 중단"
            log("::warning::해외 종가 %s · 처리 완료 %d/%d · 나머지 기존 종가 유지"
                % (why, len(updated), len(batch)))
        from data_checks import positive
        applied = 0
        for code, row in updated.items():
            old = batch[code]
            if not isinstance(row, dict) or row.get("market") != "US":
                continue
            stamp = row.get("asof") or ""
            nc = row.get("nc")
            if (not old["asof"] <= stamp <= day or not isinstance(nc, list) or len(nc) != 3
                    or not positive(nc[0]) or not positive(nc[1]) or nc[2] != stamp
                    or row.get("ncb") != (row.get("av") or {}).get("asof")
                    or stamp[:4] not in (row.get("years") or {})):
                continue
            applied += row != old
            items[code] = row
        log("해외 종가 반영 %d개" % applied)


def _monthly_snapshot():
    try:
        with open(OUT_M, encoding="utf-8") as stream:
            return json.load(stream).get("items") or {}
    except (OSError, ValueError):
        return {}


def nowcast_us(items, unavailable=None, inputs=None):
    from concurrent.futures import ThreadPoolExecutor
    from data_checks import US_LAST_SESSION, positive
    if unavailable is None:
        unavailable = set()
    et_closed = last_closed_weekday()
    today = datetime.now(timezone(timedelta(hours=9)))
    cur = today.year
    todo = []
    for code, it in items.items():
        if it.get("market") != "US" or code in US_LAST_SESSION:
            continue
        av = it.get("av")
        # 알파밴티지에서 새로 받은 종목은 av 가 없다 — 지금 값이 원본이다
        if not av:
            a = it.get("asof") or ""
            if len(a) < 10 or a[:4] not in it.get("years", {}):
                continue
            av = {"asof": a, "y": it["years"][a[:4]], "fetched": it.get("fetched")}
            it["av"] = av
        by = int(av["asof"][:4])
        if by not in (cur, cur - 1):
            continue
        todo.append((code, it, av))

    def fetch(job, source):
        code, it, av = job
        sym = code.replace("-", ".")
        base = av["asof"]
        d0 = (datetime.strptime(base, "%Y-%m-%d") - timedelta(days=10)).strftime("%Y-%m-%d")
        cls = it.get("ac") or "stocks"
        if source == "nasdaq":
            rows = _nq_rows(sym, cls, d0, et_closed)
            if not rows and not it.get("ac"):
                cls = "etf"
                rows = _nq_rows(sym, cls, d0, et_closed)
        else:
            rows = _yh_rows(code, d0, et_closed)
        # 오래된 기준일이 응답에서 잘렸을 때 다른 날의 종가로 이어 붙이지 않는다.
        rows = [(d, v) for d, v in rows if base <= d <= et_closed and positive(v)]
        if not rows or rows[0][0] != base or len(dict(rows)) != len(rows):
            return None
        return code, it, av, cls, rows

    # 모든 요청을 한꺼번에 예약하면 장애 중에도 수백 번 시간 초과를 기다린다.
    # 연속 두 묶음이 모두 실패하면 이번 실행에서만 해당 출처를 중단한다.
    found = {}
    nq_ok = set()
    for source, width in (("nasdaq", 6), ("yahoo", 4)):
        pending = [job for job in todo if job[0] not in found]
        if not pending or source in unavailable:
            continue
        failures = 0
        with ThreadPoolExecutor(max_workers=width) as pool:
            for offset in range(0, len(pending), width):
                part = pending[offset:offset + width]
                results = list(pool.map(lambda job: fetch(job, source), part))
                for result in results:
                    if result:
                        found[result[0]] = result
                        if source == "nasdaq":
                            nq_ok.add(result[0])
                failures = 0 if any(results) else failures + len(part)
                if failures >= width * 2:
                    unavailable.add(source)
                    log("::warning::%s 종가 %d개 연속 미확인 · 다음 출처 사용" % (source, failures))
                    break
    got = [found.get(c, (c, it, av, None, [])) for c, it, av in todo]
    yh_ok = len(found) - len(nq_ok)
    # CNBC: 나스닥·야후가 둘 다 못 준 종목 (ETF 포함) — 시가총액 표보다 먼저 쓴다
    still = [g[0] for g in got if not g[4]]
    # 나스닥 일별 종가는 장 마감 뒤 몇 시간 늦게 올라온다 — CNBC 시세로 마지막 날을 하나 더 잇는다 (2026-12)
    # 미국 장(뉴욕 16:00)이 끝난 날의 시세만 쓴다: 장중 가격은 종가가 아니다
    log("CNBC 종가 조회 시작 %d개" % len(got))
    cnbc = _cnbc_quotes([g[0] for g in got])
    if still:
        log("  CNBC 로 받은 종목 %d / %d" % (len([c for c in still if c.upper() in cnbc]), len(still)))
    cnbc = {k: q for k, q in cnbc.items() if q[0] <= et_closed and positive(q[1])}
    tail_n = 0
    (cmc_d, cmc), MON = inputs if inputs is not None else (_cmc_prices(), _monthly_snapshot())

    def base_close(code, av):
        o = MON.get(code) or {}
        if o.get("asof") != av["asof"]:
            return None
        s0, v = o.get("s") or "", o.get("v") or []
        try:
            i = (int(av["asof"][:4]) - int(s0[:4])) * 12 + int(av["asof"][5:7]) - int(s0[5:7])
            return v[i] if 0 <= i < len(v) and positive(v[i]) else None
        except Exception:                         # noqa: BLE001
            return None

    def cnbc_rows(code, av):
        q = cnbc.get(code.upper())
        b = base_close(code, av)
        # 1/3 ~ 3배 밖이면 그 사이 액면분할 등으로 본다 (레버리지 ETF 는 한 달에 반토막도 난다 — SOXL)
        if not q or not b or q[0] < av["asof"] or not (0.33 < q[1] / b < 3.0):
            return []
        if q[0] == av["asof"]:                    # 알파밴티지로 막 받은 종목 — 이미 최신
            return [(av["asof"], float(b))]
        return [(av["asof"], float(b)), (q[0], float(q[1]))]

    def cmc_rows(code, av):
        """[(기준일, 기준일 종가), (표 날짜, 현재가)] — 기준일 종가는 월말 종가 파일의 진행 중인 달 값
        (알파밴티지가 받은 날의 종가 = 그날의 수정 전 종가와 같다)."""
        p = cmc.get(code) or cmc.get(code.replace("-", ".")) or cmc.get(code.replace(".", "-"))
        b = base_close(code, av)
        if (not positive(p) or not cmc_d or cmc_d > et_closed or cmc_d <= av["asof"]
                or not b or not 0.5 < p / b < 2.0):
            return []
        return [(av["asof"], float(b)), (cmc_d, float(p))]

    done = skip = fresh = kept = by_cmc = by_cnbc = 0
    if True:
        for code, it, av, cls, rows in got:
            if not rows:
                rows = cnbc_rows(code, av)
                if rows:
                    by_cnbc += 1
            if not rows:
                pn = it.get("nc")
                cr = cmc_rows(code, av)
                if cr and not (pn and it.get("ncb") == av["asof"] and len(pn) == 3 and pn[2] >= cr[-1][0]):
                    rows = cr; by_cmc += 1
            q = cnbc.get(code.upper())
            if rows and q and rows[-1][0] < q[0] <= et_closed and rows[-1][1] > 0 and 0.5 < q[1] / rows[-1][1] < 2.0:
                rows = list(rows) + [(q[0], float(q[1]))]
                tail_n += 1
            base = _close_on(rows, av["asof"])
            last = rows[-1] if rows else None
            previous = it.get("nc")
            if (base and it.get("ncb") == av["asof"] and previous and positive(previous[0])
                    and abs(base[1] / previous[0] - 1) > 0.005):
                log("::warning::%s 같은 기준일의 종가 변경 — 분할·배당 기준 검토 전까지 기존 값 유지" % code)
                kept += 1
                continue
            if base and last and last[0] == av["asof"]:
                fresh += 1                        # 알파밴티지 값이 이미 최신
                it["years"][av["asof"][:4]] = av["y"]
                it["asof"] = av["asof"]
                it["nc"] = [base[1], base[1], av["asof"]]
                it["ncb"] = av["asof"]
                continue
            if not rows and it.get("nc") and it.get("ncb") == av["asof"] and len(it["nc"]) == 3:
                # 나스닥이 막힌 날 (2026-11): 지난번에 이어 붙인 최근 종가를 그대로 둔다.
                # 예전에는 여기서 지워서, 하루만 막혀도 '그때 샀다면' 이 몇 주 전 월말로 돌아갔다
                kept += 1
                continue
            if not base or not last or last[0] < av["asof"]:
                skip += 1
                # 이어 붙일 수 없으면 알파밴티지 원본으로 둔다
                it["years"][av["asof"][:4]] = av["y"]
                it["asof"] = av["asof"]
                it.pop("nc", None)
                continue
            # 하루에 1/3 아래로 빠지거나 3배 넘게 뛴 날이 있으면 액면분할 등 자료 문제로 본다.
            # (기간 전체 변화로 막으면 3배 레버리지 ETF 의 실제 폭락까지 걸러진다 — SOXL 10월 -74%)
            seg = [p for d, p in rows if d >= base[0]]
            if any(not (0.3 < b2 / a2 < 3.0) for a2, b2 in zip(seg, seg[1:]) if a2 > 0):
                it.pop("nc", None)
                skip += 1; continue
            if code in nq_ok:
                it["ac"] = cls
            by = int(av["asof"][:4])
            if by == cur:
                r = last[1] / base[1]
                it["years"][str(cur)] = round(((1 + av["y"] / 100) * r - 1) * 100, 2)
            else:
                # 해가 바뀌었다: 작년은 연말 종가까지 잇고, 올해는 연말 종가부터 계산
                ye = _close_on(rows, "%d-12-31" % by)
                if not ye or ye[0] < av["asof"] and ye[0] != base[0]:
                    skip += 1; continue
                r1, r2 = ye[1] / base[1], last[1] / ye[1]
                it["years"][str(by)] = round(((1 + av["y"] / 100) * r1 - 1) * 100, 2)
                if last[0][:4] == str(cur):
                    it["years"][str(cur)] = round((r2 - 1) * 100, 2)
            it["asof"] = last[0]
            # 그때 샀다면(buy.html) 이 '지금' 값으로 쓴다: [기준일 종가, 최근 종가, 최근 날짜]
            it["nc"] = [base[1], last[1], last[0]]
            it["ncb"] = av["asof"]                # nc 의 기준일 — 알파밴티지로 새로 받으면 달라져서 옛 nc 를 버린다
            done += 1
    log("해외 올해 수익률 최신화: %d종목 (그중 CNBC %d · 시가총액 표 현재가 %d · 야후 %d) · 이미 최신 %d · 지난 값 유지 %d · 못 함 %d"
        % (done, by_cnbc, by_cmc, yh_ok, fresh, kept, skip))
    log("  CNBC 로 마지막 날(%s) 종가를 이어 붙인 종목 %d" % (et_closed, tail_n))


def save_prices(result, monthly=None):
    """같은 스냅샷을 사용해 두 탭을 검증한 뒤 저장한다."""
    files = {OUT: result}
    if monthly is not None:
        for code, row in monthly["items"].items():
            nc = result["items"].get(code, {}).get("nc")
            if nc:
                row["nc"] = nc
            else:
                row.pop("nc", None)
        verify_prices(result, monthly)
        files[OUT_M] = monthly
    save_json_files(files)


def regular_start(code, start, end, first, second, chart):
    """정규장 원종가가 차트와 Yahoo에 일치하고 끝 종가도 일치한 경우만 사용한다."""
    from data_checks import positive
    from collect_anchor import actions
    if code in actions() or not positive(first.get(start)) or not positive(first.get(end)):
        return None
    if first[end] != second.get(end) or first[start] == second.get(start):
        return None
    try:
        with open("data/krx/%d.json" % start, encoding="utf-8") as stream:
            daily = json.load(stream)
        base = daily["c"].get(code)
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        return None
    # 임시 파일이나 분할·병합 가능성이 있는 조정 구간은 종전처럼 보류한다.
    if daily.get("naver") or not positive(base) or abs(base / first[start] - 1) > .015:
        return None
    rows = dict(chart["d"])
    if base == second.get(start) == rows.get(start) and rows.get(end) == first[end]:
        return [base, first[end]]
    return None


def regular_year(code, match, bounds, chart):
    """거래소 양 끝 종가와 일봉, 월봉의 주식 단위가 확인될 때만 정규장 기준으로 맞춘다."""
    import fix_close
    from collect_anchor import actions
    from data_checks import positive
    if not match or not bounds or code in actions():
        return None
    start, end, value, daily = match
    (t0, opening), (t1, last) = bounds
    if (t0, t1) != (start, end) or not positive(opening) or not positive(last):
        return None
    # 차트에서 만든 임시본, 장중 실시간 시세는 검증에 사용하지 않는다.
    official = fix_close.krx()
    left = official.get(start, {}).get(code)
    right = official.get(end, {}).get(code)
    if not positive(left) or not positive(right):
        return None
    rows = dict(chart["d"])
    if left != opening or left != rows.get(start) or right != rows.get(end):
        return None
    if (abs(last / right - 1) > .10 or abs(value - daily) > 10 or
            round((last / opening - 1) * 100, 2) != value):
        return None
    return {"date": datetime.strptime(str(end), "%Y%m%d").date().isoformat(),
            "start": start, "prices": [left, right], "pct": round(daily, 2),
            "sources": ["data/krx/%d.json" % start, "data/krx/%d.json" % end, "Naver monthly"]}


def adjusted_regular(code, match, bounds, chart):
    """연중 분할·증자로 차트가 수정주가인 종목은 KRX 원래 시작가와 달라 regular_year 가 넘긴다 (2026-12 전체 검증: 282종목).
    네이버 월봉 끝값만 애프터마켓까지 섞인 가격이고, 차트 끝값은 KRX 정규장 종가와 같으며, 시작가는 네이버 월봉과 차트가
    같은 수정주가일 때만 차트 기준(수정 시작가 → KRX 끝 종가)으로 맞춘다."""
    import fix_close
    from collect_anchor import actions
    from data_checks import positive
    if not match or not bounds or code in actions():
        return None
    start, end, value, daily = match
    (t0, opening), (t1, last) = bounds
    rows = dict(chart["d"])
    right = fix_close.krx().get(end, {}).get(code)
    if (t0, t1) != (start, end) or not positive(right) or not positive(last) or rows.get(end) != right or last == right:
        return None
    if not positive(opening) or abs(last / right - 1) > .10 or abs(value - daily) > 10:
        return None
    day = datetime.strptime(str(end), "%Y%m%d").date().isoformat()
    if rows.get(start) == opening:
        return {"date": day, "start": start, "prices": [rows[start], right], "pct": round(daily, 2),
                "sources": ["data/chart/kr (수정주가 시작가)", "data/krx/%d.json" % end]}
    # 네이버 월봉의 수정 기준이 차트와 다르면 그 시작가를 그대로 두고 끝값만 KRX 종가로 (그 시작가로 계산한 값이 지금 값과 같을 때만)
    if round((last / opening - 1) * 100, 2) != value:
        return None
    return {"date": day, "start": start, "prices": [opening, right], "pct": round((right / opening - 1) * 100, 2),
            "sources": ["Naver monthly (수정주가 시작가)", "data/krx/%d.json" % end]}


def crosscheck_kr(code, item, old, fetch_pair, chart, bounds=None):
    """큰 차이만 추가 조회. 두 공급자의 일봉과 차트가 동시에 일치할 때만 월봉을 대체한다."""
    from data_checks import comparable_return, confirmed_prices
    if not item.get("years") or not item.get("asof"):
        return old
    # 30년 창이 새해에 이동하는 것은 정상이다.
    if old and (item["asof"] < (old.get("asof") or "") or any(
            y not in item["years"] and (y >= min(item["years"]) or len(item["years"]) < len(old["years"]))
            for y in old["years"])):
        return old
    # 연중 기준일의 검산값을 이듬해에 전년도 연간 수익률로 고정하지 않는다.
    year = item["asof"][:4]
    previous = ((old or {}).get("verified") or {}).get(year)
    verified = {}
    item.pop("verified", None)
    match = comparable_return(item, chart)
    regular = regular_year(code, match, bounds, chart) or adjusted_regular(code, match, bounds, chart)
    if regular and item["years"][year] != regular["pct"]:
        item["years"][year] = regular["pct"]
        item["verified"] = {year: regular}
        return item
    if previous and previous["date"] == item["asof"] and not regular:
        item["years"][year] = previous["pct"]
        item["verified"] = {year: previous}
        return item
    if not match:
        return old if previous or year not in item["years"] else item
    start, end, value, daily = match
    if not previous and abs(value - daily) <= 10 and value * daily >= 0:
        return item
    if previous and abs(value - daily) <= .01:
        # 새 기준일의 두 값이 일치하면 이전 검증 표시를 그대로 붙이지 않는다.
        return item
    first, second = fetch_pair(code, item, start, end)
    prices = confirmed_prices(start, end, first, second)
    sources = ["Naver daily", "Yahoo Finance close"]
    if not prices:
        prices = regular_start(code, start, end, first, second, chart)
        if prices:
            sources.append("data/krx/%d.json" % start)
    if prices:
        pct = round((prices[1] / prices[0] - 1) * 100, 2)
        if pct == value or (pct == round(daily, 2) and prices == [dict(chart["d"])[t] for t in (start, end)]):
            item["years"][year] = pct
            verified[year] = {"date": item["asof"], "start": start, "prices": prices, "pct": pct,
                              "sources": sources}
            item["verified"] = verified
            return item
    log("  수익률 기준 대조 필요 " + code)
    return old if old else None


def daily_pair(code, item, start, end):
    """같은 기준일의 종가만 사용. 배당 재투자 조정종가는 사용하지 않는다."""
    symbol = yahoo_symbol(code, item["desc"])
    from collect_anchor import actions
    from data_checks import adjust_events
    nurl = NAVER.replace("timeframe=month", "timeframe=day") % (code, start, end)
    def stamp(day):
        return int(datetime.strptime(str(day), "%Y%m%d").replace(tzinfo=timezone.utc).timestamp())
    yurl = YH_DAILY % (symbol, stamp(start), stamp(end) + 86400)
    try:
        def get(url):
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=5) as r:
                return r.read().decode("utf-8").strip()
        n = json.loads(get(nurl).replace("'", '"'))[1:]
        y = json.loads(get(yurl))["chart"]["result"][0]
        if y["meta"]["symbol"] != symbol or y["meta"]["currency"] != "KRW":
            return {}, {}
        days = [int(datetime.fromtimestamp(t, timezone(timedelta(hours=9))).strftime("%Y%m%d"))
                for t in y["timestamp"]]
        pairs = [(int(r[0]), r[4]) for r in n]
        return dict(adjust_events(code, pairs, actions())), dict(zip(days, y["indicators"]["quote"][0]["close"]))
    except (OSError, ValueError, TypeError, IndexError, KeyError):
        return {}, {}


def main():
    global DEBUG
    argv = sys.argv[1:]
    global USE_YAHOO
    if "--check" in argv:
        return check()
    if "--status" in argv:
        return status()
    if "--nowcast" in argv:                       # 알파밴티지 없이 올해 값만 최신화
        with open(OUT, encoding="utf-8") as f:
            j = json.load(f)
        bounded_nowcast(j["items"], 100 * 60)
        with open(OUT_M, encoding="utf-8") as f:
            save_prices(j, json.load(f))
        return
    # GitHub Actions 제한 120분 중 마지막 20분은 저장·환율·검사·게시용으로 남긴다.
    deadline = time.monotonic() + 100 * 60
    DEBUG = "--debug" in argv
    USE_YAHOO = "--yahoo" in argv
    only = "KR" if "--kr" in argv else ("US" if "--us" in argv else None)
    global SLEEP
    if "--sleep" in argv:
        i = argv.index("--sleep")
        if i + 1 < len(argv):
            SLEEP = float(argv[i + 1])
            del argv[i:i + 2]
    limit = 0
    if "--limit" in argv:
        i = argv.index("--limit")
        if i + 1 < len(argv):
            limit = int(argv[i + 1])
            del argv[i:i + 2]
    args = [a for a in argv if not a.startswith("--")]

    av_used = [0]
    stooq_blocked = [False]
    universe = load_universe(args, only)

    # 본격 수집 전에 출처별로 한 종목씩 확인한다
    checks = []
    if only in (None, "US"):
        # Stooq 는 2026-10 부터 자바스크립트 검증을 걸어 스크립트로는
        # 뚫을 수 없다(probe_sources.py 에 근거). 부르지 않는다.
        stooq_blocked[0] = True
        if not AV_KEY:
            log("::warning::AV_KEY 미설정 — 새 월봉 수집은 보류하고 기존 월봉과 최근 종가를 사용합니다.")
        checks.append(("해외(알파밴티지)" if AV_KEY else "해외(기존 월봉)", True, ""))
    if only in (None, "KR"):
        p, w = from_naver("005930")
        checks.append(("국내(네이버)", p, w))

    okAny = False
    for label, p, w in checks:
        if p is True:                          # 확인을 건너뛴 경우
            okAny = True
            log("%s 사용 (첫 종목에서 한도를 확인합니다)" % label)
        elif p:
            okAny = True
            log("%s 확인 OK — %d개 연도 (%s~%s)" % (label, len(p), min(p), max(p)))
        else:
            log("!! %s 확인 실패: %s" % (label, w))
    if not okAny and "--force" not in argv:
        quota = any("한도" in (w or "") for _, p, w in checks)
        if quota:
            log("\n오늘 알파밴티지 한도(하루 25회)를 다 썼습니다.")
            log("내일 다시 실행하면 이어서 받습니다.")
            log("국내만 먼저 받으려면:  python3 collect_prices.py --kr")
        else:
            log("\n어느 출처도 열리지 않습니다. 인터넷 연결을 확인하거나")
            log("잠시 뒤 다시 시도하세요. 그래도 진행하려면 --force 를 붙이세요.")
        return
    log("")

    # --limit 은 정렬한 뒤에 자른다 (아래). 먼저 자르면 원래 목록 앞머리
    # (지수 ETF)만 남아, 카드용 우선 순서가 아무 소용이 없다.
    log("대상 %d종목%s" % (len(universe), (" 중 앞 %d개" % limit) if limit else ""))

    # 기존 결과를 불러와 실패한 종목은 옛 값을 유지한다
    prev = {}
    try:
        with open(OUT, encoding="utf-8") as f:
            prev = json.load(f).get("items", {})
    except FileNotFoundError:
        pass

    # 월말 종가도 같은 방식으로 이어 붙인다 (못 받은 종목은 옛 값 유지)
    prevm = {}
    try:
        with open(OUT_M, encoding="utf-8") as f:
            prevm = json.load(f).get("items", {})
    except FileNotFoundError:
        pass
    series = {code: dict(row) for code, row in prevm.items()}

    # 이미 받아둔 종목은 그대로 유지하고, 이번에 받은 것만 덮어쓴다.
    # (국내만·해외만 돌려도 나머지가 날아가지 않도록)
    items, fails = dict(prev), []
    av_left = _av_extra                          # 같은 리스트 — 정밀화 호출도 여기서 뺀다
    av_left[0] = max(0, AV_BUDGET - av_used[0]) if AV_KEY else 0
    stooq_miss, stooq_dead = [0], [stooq_blocked[0]]
    av_dry, warned, av_stop = [False], [False], [""]
    started = time.time()
    # 해외는 하루 25개만 받을 수 있다. 아직 없는 종목을 먼저 채우고,
    # 다 채운 뒤에는 '가장 오래된 것부터' 돌아가며 새로 받는다.
    # (예전에는 순서가 고정이라 늘 같은 25종목만 새로 받고 나머지는
    #  영영 그대로였다)
    TODAY = datetime.now(timezone(timedelta(hours=9))).strftime("%Y-%m-%d")

    def order(x):
        code = x[0]
        # 해외를 먼저 돈다. 하루 25회뿐이라 1~2분이면 끝나고, 그 뒤에
        # 한도 없는 국내가 몇 시간 돈다. 예전에는 국내가 앞에 있어서
        # 작업이 중간에 끊기면 해외는 한두 종목 만에 잘렸다.
        if not is_kr(code):
            # 카드가 쓰는 건 월말 종가(monthly_us.json)다. returns.json 에
            # 있어도 월말 종가가 없으면 아직 못 받은 것으로 친다. 예전에는
            # returns.json 만 보고 '이미 받음' 으로 뒤로 밀어, 월말 종가를
            # 저장하기 전에 받아둔 종목(AAPL 등)이 영영 안 들어왔다.
            if code not in prevm:
                return (0 if code in CARD_US else 1, "")   # 카드용부터
            return (2, prev.get(code, {}).get("fetched") or "")  # 오래된 것부터
        return (3, "")                          # 국내는 한도가 없으니 맨 뒤

    from data_checks import US_LAST_SESSION
    universe = [row for row in universe if row[0] not in US_LAST_SESSION]
    universe.sort(key=order)
    if limit:
        universe = universe[:limit]

    for i, (code, name, market, desc) in enumerate(universe, 1):
        # 해외만 남았는데 한도가 없으면 더 돌 이유가 없다
        if av_dry[0] and not is_kr(code):
            if code in prev:
                items[code] = prev[code]
            continue
        mk = "KR" if is_kr(code) else "US"
        if mk == "KR":
            years, why = from_naver(code)
        else:
            years, why = None, "건너뜀"       # Stooq 폐기 — 알파밴티지만 쓴다
            # 하루 한도가 있어 아껴 쓴다
            if av_left[0] > 0:
                av_left[0] -= 1
                y2, w2 = from_alpha(code)
                if y2:
                    years, why = y2, None
                elif w2 in ("한도 초과", "유료 전용", "키 문제", "거절됨"):
                    av_left[0] = 0
                    av_dry[0] = True
                    av_stop[0] = w2
                    why = "알파밴티지 " + w2
                else:
                    why = w2

        # 야후는 자주 막혀서 기본으로는 쓰지 않는다 (--yahoo 로 켠다)
        if years is None and USE_YAHOO:
            y2, w2 = annual_returns(yahoo_symbol(code, desc))
            if y2:
                years, why = y2, None
            else:
                why = why + " / 야후 " + (w2 or "실패")

        if years is None:
            if code in prev:
                items[code] = prev[code]      # 옛 값 유지
            else:
                fails.append((code, name, why))
                if av_dry[0] and not warned[0]:
                    warned[0] = True
                    if av_stop[0] == "한도 초과":
                        log("\n오늘 알파밴티지 한도(하루 25회)를 다 썼습니다.")
                        log("남은 종목은 내일 이어서 받습니다. 이미 받아둔 자료는 그대로 있습니다.\n")
                    else:
                        log("\n!! 알파밴티지가 '%s' 로 거절했습니다. 내일도 같을 겁니다." % av_stop[0])
                        log("   python3 collect_prices.py --check 로 원문을 확인하세요.\n")
        else:
            asof = years.pop("_asof", "")
            if mk == "KR" and asof.replace("-", "") > kr_close_limit():
                continue
            listed = years.pop("_listed", None)
            bounds = years.pop("_kr_bounds", None)
            pr = years.pop("_pairs", None)
            if pr and mk == "US":
                ms = month_end_series(pr)
                if ms:
                    ms["asof"] = asof
                    series[code] = ms
            items[code] = {"name": name, "market": mk, "desc": desc,
                           "years": years, "asof": asof, "fetched": TODAY}
            if listed:
                items[code]["listed"] = listed
            if mk == "KR":
                try:
                    with open("data/chart/kr/" + code + ".json", encoding="utf-8") as f:
                        chart = json.load(f)
                except (OSError, ValueError):
                    chart = {}
                reviewed = crosscheck_kr(code, items[code], prev.get(code), daily_pair, chart, bounds)
                if reviewed:
                    items[code] = reviewed
                else:
                    items.pop(code, None)

        if i % 100 == 0 or i == len(universe):
            log("  %d/%d  (%.1f분)" % (i, len(universe), (time.time()-started)/60))

    if only != "KR":
        try:
            bounded_nowcast(items, max(0, deadline - time.monotonic()))
        except Exception as e:
            log("::warning::해외 종가 갱신 보류: %s" % type(e).__name__)
        # 새 월봉의 기준일이 지난번 연장 종가보다 오래됐고 연장도 실패하면
        # 수익률과 월봉을 한 쌍으로 되돌려 '그때 샀다면' 카드의 날짜 후퇴를 막는다.
        for code, old in prev.items():
            if old.get("market") != "US":
                continue
            new = items[code]
            if (new["asof"] < old["asof"] or (new["asof"] == old["asof"] and
                    old.get("nc") and not new.get("nc") and code in prevm)):
                items[code] = old
                if code in prevm:
                    series[code] = prevm[code]
                else:
                    series.pop(code, None)

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    result = {
        "updated": datetime.now(timezone(timedelta(hours=9))).strftime("%Y-%m-%d"),
        "source": "네이버 금융(국내 수정주가) · 알파밴티지(해외 조정종가)",
        "count": len(items), "items": items,
    }
    monthly = None
    if series and only != "KR":
        monthly = {"updated": TODAY, "note": "해외 월말 조정종가 · 배당 재투자 포함 · 21년치",
                   "count": len(series), "items": series}
    save_prices(result, monthly)

    size = os.path.getsize(OUT) / 1024 / 1024
    log("\n" + "=" * 52)
    log("저장 %d종목 · %.1fMB · 소요 %.1f분 · 호출 %d회"
        % (len(items), size, (time.time()-started)/60, _calls))
    # 이번에 돈 범위 안에서만 센다. 예전에는 --limit 을 걸면 전체 보유
    # 종목수(42)를 좁은 범위(30)와 견줘 '0일 남았다' 고 잘못 말했다.
    us_all_codes = [x[0] for x in universe if not is_kr(x[0])]
    us_have = sum(1 for c in us_all_codes if c in items)
    us_all = len(us_all_codes)
    if us_all:
        log("해외 %d/%d종목 확보" % (us_have, us_all))
        if av_dry[0]:
            left = max(0, us_all - us_have)
            log("  오늘 한도를 다 썼습니다. 하루 %d개씩 채우면 약 %d일 남았습니다."
                % (AV_BUDGET, -(-left // max(1, AV_BUDGET))))
    fails = [f for f in fails if f[2] not in ("건너뜀",)]
    if fails:
        by = {}
        for _, _, why in fails:
            by[why] = by.get(why, 0) + 1
        log("실패 %d종목  |  %s" % (len(fails),
            "  ".join("%s %d건" % kv for kv in sorted(by.items(), key=lambda x: -x[1]))))
        for code, name, why in fails[:25]:
            log("  %-10s %-16s %s" % (code, name[:16], why))
        if len(fails) > 25:
            log("  … 외 %d종목" % (len(fails) - 25))


if __name__ == "__main__":
    main()
