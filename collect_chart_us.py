#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""해외 주가 추이 카드(price.html)용 일별·주별 종가 → data/chart/us/{티커}.json  (2026-11)

  python3 collect_chart_us.py              전 종목 (data/monthly_us.json 에 있는 미국 종목)
  python3 collect_chart_us.py AAPL TSLA    몇 종목만
  python3 collect_chart_us.py --probe AAPL 어느 출처가 열리는지만 보기 (파일 안 씀)

파일 모양 (국내 data/chart/kr 과 같다):
  {"u":"USD", "d":[[YYYYMMDD,종가]...] 최근 약 400일 일별, "w":[[YYYYMMDD,종가]...] 약 11년 주별(주 마지막 거래일)}
종가는 분할만 반영한 종가(배당 미반영) — 국내 수정주가와 같은 기준.

출처는 앞에서부터 되는 것을 쓴다 (나스닥·야후가 GitHub 에서 자주 막혀서 여러 곳을 둔다):
  1) CNBC 차트 (1년 일별 · 5년 주별)  2) 야후 (일별·주별)  3) 나스닥 과거 시세
다 막히면: 이미 있는 파일에 CNBC 오늘 시세 한 줄을 붙인다 (일별이 하루씩 쌓인다).
(CNBC '5Y' 는 실제로 약 10년 치 주별을 준다. 월말 종가는 배당 반영 기준이라 섞지 않는다)
"""
import json
import math
import os
import sys
import time
from data_checks import US_LAST_SESSION, positive, valid_chart
from market_integrity import chart_issue, save_json_files
import urllib.parse
import urllib.request
from datetime import date, datetime, timedelta, timezone

UA = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/124.0 Safari/537.36")
OUT_DIR = os.path.join("data", "chart", "us")
IN_MON = os.path.join("data", "monthly_us.json")
DAYS = 400
YEARS = 11
PAUSE = 0.35

# CNBC의 SPCX 일봉에는 상장 전·주말·휴장일 가격도 섞인다. 같은 티커의 옛 ETF도 제외한다.
NASDAQ_STOCK_FROM = {"SPCX": "2026-06-12"}
# 특별배당을 과거 가격에서 뺀 CNBC 자료와 일반 종가를 섞지 않는다.
NASDAQ_ONLY = set(NASDAQ_STOCK_FROM) | {"COST"}
# 나스닥이 안 될 때 있던 일봉 뒤만 다른 출처로 잇는 종목 (상장일 검사가 필요한 신규 상장은 제외)
EXTEND_ONLY = {"COST"}


def log(*a):
    print(*a)
    sys.stdout.flush()


# 보충 실행은 공급처가 한도를 알리면 그 실행에서 추가 요청을 멈춘다.
REPAIR = False
THROTTLED = False


def get(url, tries=2, accept="application/json"):
    global THROTTLED
    if REPAIR and THROTTLED:
        return None
    for i in range(1 if REPAIR else tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": accept,
                                                       "Accept-Language": "en-US,en;q=0.9"})
            with urllib.request.urlopen(req, timeout=25) as r:
                return r.read().decode("utf-8", "replace")
        except Exception as exc:
            if REPAIR and getattr(exc, 'code', None) == 429:
                THROTTLED = True
                log("::warning::보충 시세 요청 한도 도달 · 이후 예약으로 이월")
                return None
            if not REPAIR and i < tries - 1:
                time.sleep(1.5)
    return None


def n8(s):
    s = "".join(ch for ch in str(s) if ch.isdigit())
    return int(s[:8]) if len(s) >= 8 else None


# ---------------------------------------------------------------- 출처

def cnbc_bars(sym, rng):
    """CNBC 차트 — rng: 1Y(일별) · 5Y(주별). [(YYYYMMDD, 종가)]"""
    url = "https://ts-api.cnbc.com/harmony/app/charts/%s.json?symbol=%s" % (rng, urllib.parse.quote(sym.replace("-", ".")))
    t = get(url)
    if not t:
        return None
    try:
        j = json.loads(t)
        bars = ((j.get("barData") or {}).get("priceBars")) or []
        out = []
        for b in bars:
            d = n8(b.get("tradeTime") or "")
            c = float(str(b.get("close") or "0").replace(",", ""))
            if d and c > 0:
                if rng != "1Y":                   # 주별 막대는 주가 시작하는 일요일 날짜로 온다 → 그 주 금요일로
                    dt = date(d // 10000, d // 100 % 100, d % 100)
                    if dt.weekday() == 6:
                        dt = min(dt + timedelta(days=5), date.today())
                        d = int(dt.strftime("%Y%m%d"))
                out.append((d, c))
        out.sort()
        return out or None
    except Exception:                             # noqa: BLE001
        return None


def yahoo_bars(sym, rng, itv):
    for host in ("query1", "query2"):
        url = ("https://%s.finance.yahoo.com/v8/finance/chart/%s?range=%s&interval=%s&events=split"
               % (host, urllib.parse.quote(sym.replace(".", "-")), rng, itv))
        t = get(url, tries=1)
        if not t:
            continue
        try:
            r = (json.loads(t).get("chart") or {}).get("result") or []
            if not r:
                continue
            r = r[0]
            meta = r.get("meta") or {}
            if meta.get("symbol", "").upper() != sym.replace(".", "-").upper() or meta.get("currency") != "USD":
                continue
            off = int(meta.get("gmtoffset") or 0)
            closes = ((r.get("indicators") or {}).get("quote") or [{}])[0].get("close") or []
            out = []
            for ts, c in zip(r.get("timestamp") or [], closes):
                if c:
                    out.append((int(datetime.fromtimestamp(ts + off, timezone.utc).strftime("%Y%m%d")), float(c)))
            out.sort()
            if out:
                return out
        except Exception:                         # noqa: BLE001
            continue
    return None


NQ = {"fail": 0, "dead": False}   # 나스닥 API 가 응답을 안 주는 날(2026-12-16 저녁~)은 종목마다 25초×2 를 기다려 1시간 안에 못 끝났다 → 연달아 5번 못 받으면 이번 실행에선 안 부른다 (순위는 있던 값을 30일까지 유지)


def nasdaq_bars(sym, start):
    if NQ["dead"] and sym not in NASDAQ_ONLY:
        return None
    listed = NASDAQ_STOCK_FROM.get(sym)
    if listed:
        start = max(start, listed)
    for cls in (("stocks",) if sym in NASDAQ_ONLY else ("stocks", "etf")):
        url = ("https://api.nasdaq.com/api/quote/%s/historical?assetclass=%s&fromdate=%s&limit=9999"
               % (urllib.parse.quote(sym.replace("-", ".")), cls, start))
        t = get(url, tries=1)
        if not t:
            if sym in NASDAQ_ONLY:
                return None
            NQ["fail"] += 1
            if NQ["fail"] >= 5:
                NQ["dead"] = True
                log("  나스닥 API 가 연달아 응답이 없어 이번 실행에서는 더 부르지 않음")
                return None
            continue
        if sym not in NASDAQ_ONLY:
            NQ["fail"] = 0
        try:
            data = json.loads(t).get("data") or {}
            rows = (data.get("tradesTable") or {}).get("rows") or []
            if sym in NASDAQ_ONLY and (data.get("symbol") != sym or len(rows) != int(data["totalRecords"])):
                return None
            out = []
            for r in rows:
                m, d, y = (r.get("date") or "").split("/")
                c = float(str(r.get("close") or "0").replace("$", "").replace(",", ""))
                if c > 0:
                    out.append((int(y + m + d), c))
            out.sort()
            if sym in NASDAQ_ONLY and out:
                dates = [d for d, _ in out]
                if (len(set(dates)) != len(rows) or dates[0] < n8(start)
                        or (listed and start == listed and dates[0] != n8(listed))
                        or (sym == "COST" and len(dates) < 2000)
                        or any(datetime.strptime(str(d), "%Y%m%d").weekday() >= 5 for d in dates)):
                    return None
            if out:
                return out
        except Exception:                         # noqa: BLE001
            continue
    return None


def cnbc_quotes(syms):
    """오늘(최근) 시세 {티커: (YYYYMMDD, 종가)} — 40종목씩."""
    out = {}
    syms = list(syms)
    for i in range(0, len(syms), 40):
        part = syms[i:i + 40]
        url = ("https://quote.cnbc.com/quote-html-webservice/restQuote/symbolType/symbol?symbols=%s"
               "&requestMethod=itv&noform=1&partnerId=2&fund=1&exthrs=0&output=json"   # 정규장 종가만 (시간외 가격 X)
               % urllib.parse.quote("|".join(s.replace("-", ".") for s in part), safe="|."))
        t = get(url) or (time.sleep(2) or get(url))     # 40종목 묶음이 통째로 빠지는 일이 있다 (2026-11-24 LEN~MKC) — 한 번 더
        if not t:
            log("  시세 묶음 실패: %s…" % part[0])
            continue
        try:
            q = ((json.loads(t).get("FormattedQuoteResult") or {}).get("FormattedQuote")) or []
            if isinstance(q, dict):
                q = [q]
            requested = {s.replace(".", "-").upper(): s for s in part}
            for x in q:
                if not isinstance(x, dict):
                    continue
                sym = requested.get(str(x.get("symbol") or "").replace(".", "-").upper())
                try:                                    # 한 종목 값이 비어 있어도 묶음 전체를 버리지 않는다 (2026-11-24·25 LEN~MKC 40종목이 통째로 빠지던 것)
                    p = float(str(x.get("last") or "").replace(",", ""))
                except ValueError:
                    continue
                lt = str(x.get("last_time") or "")
                d = n8(lt[:10])
                try:
                    ch = float(str(x.get("change") or "").replace(",", "").replace("+", ""))
                except ValueError:
                    ch = None
                hm = int(lt[11:13]) * 60 + int(lt[14:16]) if len(lt) >= 16 and (lt[11:13]+lt[14:16]).isdigit() else 0
                if sym and positive(p) and d and (ch is None or math.isfinite(ch)):
                    out[sym] = (d, p, ch, hm)          # 날짜, 정규장 종가, 전일 대비, 시세 시각(뉴욕 분)
        except Exception:                         # noqa: BLE001
            continue
        time.sleep(PAUSE)
    return out


# ---------------------------------------------------------------- 만들기

def weekly(rows):
    out, key = [], None
    for d, v in rows:
        k = date(d // 10000, d // 100 % 100, d % 100).isocalendar()[:2]
        if k == key:
            out[-1] = [d, v]
        else:
            out.append([d, v])
            key = k
    return out


def rnd(v):
    return round(v, 4) if v < 10 else round(v, 2)


def monthly_rows(mon, sym):
    it = (mon or {}).get(sym)
    if not it or not it.get("v"):
        return []
    y0, m0 = int(it["s"][:4]), int(it["s"][5:7]) - 1
    out = []
    for i, v in enumerate(it["v"]):
        if not v:
            continue
        mm = m0 + i
        y, mo = y0 + mm // 12, mm % 12 + 1
        last = (date(y + (mo == 12), mo % 12 + 1, 1) - timedelta(days=1))
        while last.weekday() >= 5:
            last -= timedelta(days=1)
        out.append((int(last.strftime("%Y%m%d")), float(v)))
    return out


def build(sym, mon, today, probe=False):
    """돌려주는 값: (파일 dict 또는 None, 출처 이름)"""
    d0 = int((today - timedelta(days=DAYS)).strftime("%Y%m%d"))
    w0 = int((today - timedelta(days=int(YEARS * 365.25))).strftime("%Y%m%d"))
    daily = wk = None
    src = []
    daily = None if sym in NASDAQ_ONLY else cnbc_bars(sym, "1Y")
    if daily:
        src.append("cnbc-1y")
        wk = cnbc_bars(sym, "5Y")
        if wk:
            src.append("cnbc-5y")
    time.sleep(PAUSE)
    if not daily and sym not in NASDAQ_ONLY:
        daily = yahoo_bars(sym, "2y", "1d")
        if daily:
            src.append("yahoo-1d")
            wk = yahoo_bars(sym, "10y", "1wk")
            if wk:
                src.append("yahoo-1wk")
    if not daily:
        rows = nasdaq_bars(sym, (today - timedelta(days=int(YEARS * 365.25))).strftime("%Y-%m-%d"))
        if rows:
            src.append("nasdaq")
            daily, wk = rows, weekly(rows)
    if not daily and sym in EXTEND_ONLY:
        # 나스닥 API 가 막힌 날(2026-12-22~ 깃허브 실행기에서 응답 없음) 코스트코가 계속 멈춰 있었다.
        # 과거 이력은 그대로 두고, 야후 일별 종가가 기존 마지막 며칠과 똑같을 때만 그 뒤 거래일을 잇는다.
        ext = extend_known(sym, today)
        if ext:
            src.append("extend")
            if probe:
                return {"daily": len(ext["d"]), "weekly": len(ext["w"]), "first_d": ext["d"][0][0],
                        "last_d": ext["d"][-1][0]}, "+".join(src)
            checked = checked_history(mon, sym, ext["d"], ext["w"])
            if checked is None:
                return None, ""
            ext["d"], ext["w"] = checked
            ext["src"] = "+".join(src)
            return ext, "+".join(src)
    if probe:
        return {"daily": len(daily or []), "weekly": len(wk or []),
                "first_d": (daily or [[0]])[0][0], "last_d": (daily or [[0]])[-1][0]}, "+".join(src)
    if not daily:
        return None, ""
    # 수동 점검이나 늦은 응답으로 당일 장중 값이 들어오더라도 종가에 포함하지 않는다.
    today8 = int(today.strftime("%Y%m%d"))
    daily = [(a, v) for a, v in daily if a < today8 or (a == today8 and done_session(a))]
    if not daily:
        return None, ""
    d = [[a, rnd(b)] for a, b in daily if a >= d0]
    # 일별이 있는 기간은 일별로 주를 만든다 (CNBC 이번 주 막대는 값이 늦게 바뀌는 일이 있다)
    wk = weekly(sorted(set(tuple(x) for x in (wk or []) if x[0] < daily[0][0]) | set(daily)))
    # 월말 종가(알파밴티지, 배당까지 고친 값)는 기준이 달라 이어 붙이면 계단이 생긴다 (알트리아 33 → 62).
    # CNBC 5년 차트가 실제로는 약 10년 치 주별을 주므로 그것만 쓴다
    w = [[a, rnd(b)] for a, b in wk if a >= w0]
    checked = checked_history(mon, sym, d, w)
    if checked is None:
        return None, ""
    d, w = checked
    out = {"u": "USD", "d": d, "w": w, "src": "+".join(src)}
    r = long_rank(sym, today, daily if "nasdaq" in src else None, w)
    if r:
        out["r"] = r
    return out, "+".join(src)


def extend_known(sym, today):
    """있던 일봉 파일 뒤에 야후 정규장 종가를 잇는다. 겹치는 마지막 5거래일 중 3일 이상이 있고
    모두 0.2% 안에서 같을 때만 쓴다 (배당·분할 기준이 다르면 이어 붙이지 않는다)."""
    try:
        with open(os.path.join(OUT_DIR, sym + ".json"), encoding="utf-8") as f:
            old = json.load(f)
    except (OSError, ValueError):
        return None
    if not old.get("d") or not old.get("w"):
        return None
    # 최근 구간만 쓰므로 CNBC 가 과거에서 뺀 특별배당은 겹치는 날 대조에서 걸러진다.
    rows, via = yahoo_bars(sym, "3mo", "1d"), "야후"
    if not rows:
        rows, via = cnbc_bars(sym, "1Y"), "CNBC"
    if not rows:
        return None
    new = dict(rows)
    tail = old["d"][-5:]
    same = [abs(new[a] / b - 1) < 0.002 for a, b in tail if a in new and b]
    if len(same) < 3 or not all(same):
        log("  %-6s %s 일별이 기존 일봉과 안 맞음 (%d/%d) — 잇지 않음" % (sym, via, sum(same), len(same)))
        return None
    last, today8 = old["d"][-1][0], int(today.strftime("%Y%m%d"))
    add = [[a, rnd(v)] for a, v in sorted(rows)
           if last < a and (a < today8 or (a == today8 and done_session(a)))]
    if not add:
        return None
    d0 = int((today - timedelta(days=DAYS)).strftime("%Y%m%d"))
    d = [x for x in old["d"] if x[0] >= d0] + add
    w = [list(x) for x in old["w"]]
    for a, v in add:
        if w and datetime.strptime(str(w[-1][0]), "%Y%m%d").isocalendar()[:2] == datetime.strptime(str(a), "%Y%m%d").isocalendar()[:2]:
            w[-1] = [a, v]
        else:
            w.append([a, v])
    out = dict(old, d=d, w=w)
    log("  %-6s 나스닥 대신 %s 종가로 %d일 이음 (%s~%s)" % (sym, via, len(add), add[0][0], add[-1][0]))
    return out


def long_rank(sym, today, rows, w):
    """3·5·10년 하루 등락률 상위 5일 (주가 탭 '역대 상승폭·하락폭 순위'). 나스닥 10년 일별 종가를 받아
    주별 파일과 같은 날 값이 98% 넘게 1% 안에서 맞을 때만 쓴다 (분할 반영 기준이 다르면 틀린 날이 순위에 오른다).
    못 받으면 있던 파일의 r 을 30일까지 그대로 둔다."""
    import daily_rank
    try:
        if not rows:
            time.sleep(PAUSE)
            rows = nasdaq_bars(sym, (today - timedelta(days=int(10.2 * 365.25))).strftime("%Y-%m-%d"))
        if rows:
            wm = {a: b for a, b in w}
            m = [abs(b / wm[a] - 1) < 0.01 for a, b in rows if a in wm]
            if len(m) >= 50 and sum(m) >= len(m) * 0.98:
                return daily_rank.rank(rows)
            log("  %-6s 10년 일별이 주별과 안 맞음 (%d/%d) — 순위 안 만듦" % (sym, sum(m), len(m)))
    except Exception as e:                        # noqa: BLE001
        log("  %-6s 10년 일별 오류 %s" % (sym, e))
    try:
        with open(os.path.join(OUT_DIR, sym + ".json"), encoding="utf-8") as f:
            old = json.load(f).get("r")
        if old and int(old.get("end", 0)) >= int((today - timedelta(days=30)).strftime("%Y%m%d")):
            return old
    except Exception:                             # noqa: BLE001
        pass
    return None


def checked_history(mon, sym, d, w):
    """처음 수집할 때와 게시 직전에 같은 월봉 검사를 사용한다."""
    mm = mon_map(mon, sym)
    # 다른 종목 자료가 섞였는지: 최근 6개월 월말 종가(알파밴티지)와 일별 마지막 날 값이 2배 넘게 다르면 버린다
    # (2026-11 켄뷰 KVUE — 상장 폐지 뒤 CNBC 가 276~376 달러 자료를 줬다 · 실제 주가는 19 달러 안팎)
    dm = {}
    for a, b in d:
        dm[a // 100] = b
    ks = [k for k in sorted(mm)[-6:] if k in dm and mm[k]]
    rs = [dm[k] / mm[k] for k in ks[:-1]] if len(ks) > 2 else []   # 마지막 달은 월 중간 값일 수 있어 뺀다
    # 배율이 달마다 고르면(분할 반영 차이, 아이셰어즈 SOXX 3배) 같은 종목이다 — 달마다 들쭉날쭉할 때만 버린다
    if rs and sum(1 for r in rs if not 0.5 <= r <= 2) * 2 > len(rs) and max(rs) / min(rs) > 1.05:
        log("  %-6s 일별 자료가 월말 종가와 2배 넘게 달라 버림 (다른 종목 자료로 보임)" % sym)
        return None
    if sym not in NASDAQ_ONLY:
        d, w = fix_jumps(d, w, mm)
    return d, w


def mon_map(mon, sym):
    """{YYYYMM: 월말 종가} — 뜀 확인용 참고값"""
    return {a // 100: b for a, b in monthly_rows(mon, sym)}


def fix_jumps(d, w, mm):
    """CNBC 오래된 주별에 분할을 두 번 반영하는 등 계단이 끼는 일이 있다 (브라운앤브라운 2018 12→25,
    QLD·SSO·SQQQ 2020, SOXS 2022). 판별: 주별 값 ÷ 같은 달 월말 종가(따로 받은 값)의 비율이 뜀 앞뒤로
    뛴 배수만큼 바뀌면 자료 오류(또는 분사 미반영) — 그 앞을 모두 맞춘다. 실제로 크게 뛴 날은 비율이 그대로라 손대지 않는다.
    맨 앞 점이 혼자 동떨어진 경우(상장 첫 주 공모가)는 그 점을 뺀다."""
    def mid(xs):
        xs = sorted(xs)
        return xs[len(xs) // 2] if xs else None

    def offset(s, lo, hi):                       # lo < 달 < hi 범위에서 (그 달 마지막 값 ÷ 월말 종가) 중앙값
        last = {}
        for a, b in s:
            last[a // 100] = b
        return mid([last[k] / mm[k] for k in last if lo < k < hi and mm.get(k)])

    def mshift(k, n):
        y, m = divmod(k, 100)
        t = y * 12 + m - 1 + n
        return (t // 12) * 100 + t % 12 + 1

    for _ in range(6):
        if len(w) > 2 and not 0.6 <= w[1][1] / w[0][1] <= 1.6:
            w = w[1:]
            continue
        hit = None
        for i in range(len(w) - 1):
            r = w[i + 1][1] / w[i][1]
            if 0.6 <= r <= 1.6:
                continue
            k = w[i + 1][0] // 100
            ob = offset(w[:i + 1], mshift(k, -7), k)
            oa = offset(w[i + 1:], k, mshift(k, 7))
            if ob and oa and 0.8 <= (oa / ob) / r <= 1.25:
                hit = (w[i + 1][0], oa / ob)          # 다음 주 표시일 앞까지가 옛 기준
                break
        if not hit:
            break
        cut, f = hit
        w = [[a, rnd(b * f) if a < cut else b] for a, b in w]
        d = [[a, rnd(b * f) if a < cut else b] for a, b in d]
    return d, w


def done_session(d):
    """미국 정규장이 끝난 날인가 — 장중 가격을 종가로 넣지 않는다 (뉴욕 16:20 뒤부터 그날을 넣는다)"""
    try:
        from zoneinfo import ZoneInfo
        now = datetime.now(ZoneInfo("America/New_York"))
    except Exception:                             # noqa: BLE001
        now = datetime.now(timezone.utc) - timedelta(hours=5)
    t = int(now.strftime("%Y%m%d"))
    try:
        if date(d // 10000, d // 100 % 100, d % 100).weekday() >= 5:
            return False
    except (TypeError, ValueError):
        return False
    return d < t or (d == t and now.hour * 60 + now.minute >= 16 * 60 + 20)


def add_latest(syms, path_of, proxy=None):
    """CNBC 1년 일별은 마지막 거래일 막대가 몇 시간~하루 늦게 붙는다 → 정규장 종가(시간외 제외)로 그날을 채운다.
    붙이는 조건 (어긋나면 안 붙이고 다음 수집 때 CNBC 일별 막대를 기다린다):
      · 장이 끝난 날이고 파일 마지막 날보다 뒤
      · 시세의 '종가 − 전일 대비'가 파일의 마지막 종가와 같다 (0.05% 안 · 분할·하루 건너뜀 걸러냄)
      · proxy {지수: ETF} 가 있으면 (지수) — 뉴욕 16:15 뒤 확정 시세이고 등락률이 같은 지수 ETF 와 0.3%p 안
        (2026-11-23 S&P 500 시세가 한때 7,260.30 으로 나왔다 — 확정 종가 7,237.17, SPY 등락률과 0.35%p 차이)
    붙인 종목 수를 돌려준다."""
    proxy = proxy or {}
    q = cnbc_quotes(list(syms) + [e for e in proxy.values() if e not in syms])
    n = 0
    for s in syms:
        if s not in q or not done_session(q[s][0]):
            continue
        d, p, ch, hm = q[s]
        try:
            with open(path_of(s), encoding="utf-8") as f:
                last = (json.load(f).get("d") or [[0, 0]])[-1]
        except Exception:                         # noqa: BLE001
            continue
        if last[0] >= d or ch is None or not last[1] or abs((p - ch) / last[1] - 1) > 0.0005:
            if last[0] < d:
                log("  %-6s 시세 %s %.2f (전일 대비 %s) 가 파일 마지막 %s 와 안 이어짐 — 안 붙임" % (s, d, p, ch, last))
            continue
        if s in proxy:
            e = q.get(proxy[s])
            if hm < 16 * 60 + 15 or not e or e[0] != d or e[2] is None or e[1] == e[2]:
                log("  %-6s 확정 시세 확인 못 함 (시각 %d:%02d · ETF %s) — 안 붙임" % (s, hm // 60, hm % 60, e))
                continue
            gap = abs(ch / (p - ch) - e[2] / (e[1] - e[2])) * 100
            if gap > 0.3:
                log("  %-6s 등락률이 %s 와 %.2f%%p 달라 안 붙임 (시세 %.2f)" % (s, proxy[s], gap, p))
                continue
        if append_quote(path_of(s), (d, p)):
            n += 1
    return n


def keep_tail(path, j):
    """CNBC 일별이 아직 안 붙은 마지막 거래일을, 앞서 확인해 붙여 둔 값으로 남긴다 (다시 받을 때 지워지지 않게).
    있던 파일의 마지막 며칠 중 새 일별 마지막 날보다 뒤이고 10일 안인 날만. 새 일별에 그날이 생기면 그 값을 쓴다."""
    try:
        with open(path, encoding="utf-8") as f:
            old = json.load(f)
    except Exception:                             # noqa: BLE001
        return j
    if os.path.splitext(os.path.basename(path))[0] in NASDAQ_ONLY and old.get("src") != "nasdaq":
        return j  # 이전 출처의 비거래일 꼬리를 되붙이지 않는다.
    if not j.get("d") or not old.get("d"):
        return j
    last = j["d"][-1][0]
    lim = int((date.today() + timedelta(days=1)).strftime("%Y%m%d"))
    dd = lambda x: date(x // 10000, x // 100 % 100, x % 100)   # noqa: E731
    add = [r for r in old["d"][-5:] if last < r[0] <= lim and (dd(r[0]) - dd(last)).days <= 10]
    for r in add:
        j["d"].append(list(r))
        w = j.get("w") or []
        k = date(r[0] // 10000, r[0] // 100 % 100, r[0] % 100).isocalendar()[:2]
        if w and date(w[-1][0] // 10000, w[-1][0] // 100 % 100, w[-1][0] % 100).isocalendar()[:2] == k:
            w[-1] = list(r)
        else:
            w.append(list(r))
        j["w"] = w
    return j


def append_quote(path, q):
    """출처가 다 막힌 날: 있는 파일에 오늘 시세 한 줄만 붙인다."""
    try:
        with open(path, encoding="utf-8") as f:
            j = json.load(f)
    except Exception:                             # noqa: BLE001
        return False
    d, p = q
    if not positive(p) or not done_session(d) or not j.get("d") or j["d"][-1][0] >= d:
        return False
    j["d"].append([d, rnd(p)])
    j["d"] = j["d"][-300:]
    w = j.get("w") or []
    wk_new = date(d // 10000, d // 100 % 100, d % 100).isocalendar()[:2]
    if w:
        lw = w[-1][0]
        if date(lw // 10000, lw // 100 % 100, lw % 100).isocalendar()[:2] == wk_new:
            w[-1] = [d, rnd(p)]
        else:
            w.append([d, rnd(p)])
    j["w"] = w
    if not can_update(path, j):
        return False
    save_json_files({path: j})
    return True


def can_update(path, candidate):
    """시세 한 종목의 역행·훼손 때문에 다른 종목의 게시도 실패하지 않게 한다."""
    if not valid_chart(candidate) or (candidate.get("u") == "USD" and chart_issue("us", candidate)):
        return False
    if not os.path.exists(path):
        return True
    with open(path, encoding="utf-8") as stream:
        old = json.load(stream)
    return all(not old.get(key) or (candidate.get(key) and candidate[key][-1][0] >= old[key][-1][0])
               for key in ("d", "w"))


def main():
    global REPAIR, THROTTLED
    argv = sys.argv[1:]
    REPAIR, THROTTLED = '--repair' in argv, False
    probe = "--probe" in argv
    syms = [a.upper() for a in argv if not a.startswith("--")]
    try:
        with open(IN_MON, encoding="utf-8") as f:
            mon = json.load(f).get("items") or {}
    except Exception:                             # noqa: BLE001
        mon = {}
    names = {}
    if '--plan' in argv:
        from market_refresh import us_schedule
        yesterday = datetime.now(timezone(timedelta(hours=9))).date() - timedelta(days=1)
        due = us_schedule(yesterday, '--retry' in argv)
        print("skip=" + ("1" if due == [] else "0"))
        print("targets=" + " ".join(due or []))
        return
    if not syms:
        # 주가 추이 탭에 나오는 미국 종목 전부: 월말 종가 목록 + 실적 목록(data/us/index.json) + 미국 시총 목록(새 상장사 · 앤트로픽 등)
        allc = set(mon)
        try:
            for c in json.load(open("data/us/index.json", encoding="utf-8")).get("companies", []):
                allc.add(c["code"].upper()); names[c["code"].upper()] = c.get("name") or c["code"]
        except Exception:                         # noqa: BLE001
            pass
        try:
            mu = json.load(open("data/mcap_us.json", encoding="utf-8"))
            for x in mu.get("us") or []:
                if x.get("code"):
                    allc.add(x["code"].upper()); names.setdefault(x["code"].upper(), x.get("name") or x["code"])
            for t, v in (mu.get("stocks") or {}).items():   # 미국 회사 · 시총 20억 달러 이상
                if (v or {}).get("c", 0) >= 20 and not (v or {}).get("f"):
                    allc.add(t.upper()); names.setdefault(t.upper(), (v or {}).get("n") or t)
        except Exception:                         # noqa: BLE001
            pass
        syms = sorted(c for c in allc if c and all(ch.isalnum() or ch in ".-" for ch in c))
    if '--repair' in argv:
        if not syms or len(syms) > 8:
            raise ValueError("선별 수집 범위 초과")
        log("지연 일봉 선별 재시도 %d종목" % len(syms))
    syms = [s for s in syms if s not in US_LAST_SESSION]
    today = date.today()
    os.makedirs(OUT_DIR, exist_ok=True)
    skip_general = False
    skipped = 0
    ok = fail = 0
    srcs = {}
    failed = []
    for i, s in enumerate(syms, 1):
        if skip_general and s not in NASDAQ_ONLY:
            skipped += 1
            continue
        try:
            got, src = build(s, mon, today, probe)
        except (ValueError, TypeError, KeyError, IndexError, OverflowError, ZeroDivisionError) as err:
            log("::warning::%s 시세 변환 실패 (%s) — 기존 차트 유지" % (s, type(err).__name__))
            got, src = None, ""
        if probe:
            log("  %-6s %-24s %s" % (s, src or "(막힘)", got))
            continue
        if got and len(got["d"]) >= 2:
            got = keep_tail(os.path.join(OUT_DIR, s + ".json"), got)
            path = os.path.join(OUT_DIR, s + ".json")
            if not can_update(path, got):
                log("::warning::%s 주가 형식 또는 기준일 후퇴 — 기존 차트 유지" % s)
                fail += 1
                failed.append(s)
                continue
            save_json_files({path: got})
            ok += 1
            srcs[src] = srcs.get(src, 0) + 1
        else:
            fail += 1
            failed.append(s)
        if i % 25 == 0 or i == len(syms):
            log("  %d/%d  성공 %d · 실패 %d  %s" % (i, len(syms), ok, fail, srcs))
        # 처음 15종목이 전부 실패면 출처가 다 막힌 것 — 오래 돌지 말고 시세 한 줄 붙이기로 넘어간다
        if i == 15 and ok == 0:
            log("  처음 15종목이 모두 실패 — 과거 시세 출처가 막혔습니다. 오늘 시세만 붙입니다.")
            skip_general = True
    if skipped:
        log("::warning::일반 공급처 장애로 %d종목 이력 조회 생략" % skipped)
    if probe:
        q = cnbc_quotes(syms)
        for s in syms:
            log("  %-6s 오늘 시세 %s · 장 끝난 날 %s" % (s, q.get(s), q.get(s) and done_session(q[s][0])))
        return
    path_of = lambda s: os.path.join(OUT_DIR, s + ".json")   # noqa: E731
    if failed:
        for pos in range(0, len(failed), 40):
            log("::warning::일봉 이력 조회 실패 또는 보류 — " + ", ".join(failed[pos:pos+40]))
    n = add_latest([s for s in syms if s not in NASDAQ_ONLY], path_of)
    log("  마지막 거래일 종가를 붙인 종목 %d / %d (CNBC 정규장 시세 · 일별 막대가 아직 안 붙은 종목)" % (n, len(syms)))
    # 주가 추이 탭 종목 목록 — 파일이 있는 미국 종목 전부 (returns.json 에 아직 없는 새 상장사도 고를 수 있게)
    lst = {}
    for fn in sorted(os.listdir(OUT_DIR)):
        if fn.endswith(".json") and not fn.startswith("_"):
            c = fn[:-5]; lst[c] = names.get(c) or (mon.get(c) or {}).get("n") or c
    old = {}
    try:
        old = json.load(open(os.path.join("data", "chart", "us_list.json"), encoding="utf-8")).get("items") or {}
    except Exception:                             # noqa: BLE001
        pass
    for c, n in old.items():
        if c in lst and lst[c] == c:
            lst[c] = n
    missing = sorted(set(syms) - set(lst))
    if '--repair' in argv:
        # 이전 명칭을 보존하고 목록 삭제를 금지한다.
        if set(old) - set(lst):
            raise ValueError("종목 목록 손실")
        lst.update(old)
        if old == lst:
            return
    if missing:
        log("::warning::수집 대상 중 저장 파일 없음 — " + ", ".join(missing))
    save_json_files({os.path.join("data", "chart", "us_list.json"):
                     {"updated": today.isoformat(), "count": len(lst), "items": lst}})
    log("끝: 새로 받은 종목 %d · 출처 %s · 목록 %d종목" % (ok, srcs, len(lst)))


if __name__ == "__main__":
    main()
