#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""주요 시장 지수 연간 수익률 → data/returns_idx.json  (연간 수익률 탭, 2027-01)
  python3 collect_index_returns.py            # 받아서 저장
  python3 collect_index_returns.py --print    # 저장하지 않고 결과만 출력

해마다 마지막 거래일 종가를 여러 출처에서 받아, 두 출처 이상이 같은 값(0.05% 안)인 해만 쓴다. 어림값 없음.
  국내(코스피 1980~ · 코스닥 1996~): 한국거래소 정보데이터시스템 12월 일별 종가(공식) ↔ 네이버 일별 ↔ 야후 월봉 ↔ CNBC 분기봉
  해외: 야후 월봉 12월 종가 ↔ 네이버 해외지수 월봉(2010~) ↔ CNBC 분기봉 4분기 종가(1980~)
가장 최근 해부터 거꾸로 훑어, 두 출처가 어긋나거나 한 출처밖에 없는 해가 나오면 그 해부터 앞은 버린다
(연간 수익률이 이어지지 않으므로). 올해는 가장 최근 거래일까지 (두 출처의 최근 종가가 같을 때만).
지수는 배당을 넣지 않은 가격 지수다. 코드·이름은 collect_chart_idx.py · price.js 의 지수와 맞춘다.
(코스피 200 은 야후 월봉이, 러셀 2000 은 네이버 해외지수가 없어 두 출처 대조가 안 돼 뺐다 — 2027-01)
"""
import json
import os
import sys
import time
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone

OUT = os.path.join("data", "returns_idx.json")
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
KST = timezone(timedelta(hours=9))
FIRST = 1979                      # 이 해 말 종가부터 (수익률은 1980년부터 — 코스피 기준일 1980-01-04 = 100)
TOL = 0.0005                      # 두 출처 차이 허용 (0.05%)

# 코드, 이름, 국기, 나라, 설명, 시장(화면 분류), 야후 기호, 네이버(국내 일별 기호 또는 해외 지수 코드), CNBC 기호, 거래소 지수(계열, 시작 해)
INDEX = [
    ("KOSPI",  "코스피",          "🇰🇷", "KR", "한국 대표 지수",         "KR", "^KS11",     ("kr", "KOSPI"),    ".KS11", ("1", 1980)),
    ("KOSDAQ", "코스닥",          "🇰🇷", "KR", "한국 중소형·기술주 지수", "KR", "^KQ11",     ("kr", "KOSDAQ"),   ".KQ11", ("2", 1996)),
    ("SPX",    "S&P 500",        "🇺🇸", "US", "미국 대형주 500",        "US", "^GSPC",     ("world", ".INX"),  ".SPX",  None),
    ("IXIC",   "나스닥 종합",      "🇺🇸", "US", "미국 나스닥 상장 전체",    "US", "^IXIC",     ("world", ".IXIC"), ".IXIC", None),
    ("NDX",    "나스닥 100",      "🇺🇸", "US", "나스닥 대형주 100",      "US", "^NDX",      ("world", ".NDX"),  ".NDX",  None),
    ("DJI",    "다우존스",         "🇺🇸", "US", "미국 우량주 30",         "US", "^DJI",      ("world", ".DJI"),  ".DJI",  None),
    ("SOX",    "필라델피아 반도체",  "🇺🇸", "US", "미국 반도체 30",         "US", "^SOX",      ("world", ".SOX"),  ".SOX",  None),
    ("N225",   "닛케이 225",      "🇯🇵", "JP", "일본 대표 지수",         "US", "^N225",     ("world", ".N225"), ".N225", None),
    ("HSI",    "항셍",            "🇭🇰", "HK", "홍콩 대표 지수",         "US", "^HSI",      ("world", ".HSI"),  ".HSI",  None),
    ("SSEC",   "상하이 종합",      "🇨🇳", "CN", "중국 상하이 상장 전체",    "US", "000001.SS", ("world", ".SSEC"), ".SSEC", None),
]


def log(*a):
    print(*a, flush=True)


def get(url, tries=3, data=None, headers=None, timeout=30):
    for i in range(tries):
        try:
            h = {"User-Agent": UA, "Accept": "*/*"}
            h.update(headers or {})
            with urllib.request.urlopen(urllib.request.Request(url, data=data, headers=h), timeout=timeout) as r:
                return r.read().decode("utf-8", "replace")
        except Exception as e:                    # noqa: BLE001
            if i == tries - 1:
                log("  못 받음", url.split("?")[0][-60:], type(e).__name__)
            time.sleep(1.5 * (i + 1))
    return None


def num(s):
    try:
        return float(str(s).replace(",", ""))
    except (TypeError, ValueError):
        return None


def yahoo_months(sym):
    """야후 월봉 → ({YYYYMM: 종가}, 최근 거래일 YYYYMMDD). range=max 는 분기로 줄여 주므로 기간을 직접 준다."""
    p2 = int(time.time()) + 86400
    for host in ("query1", "query2"):
        t = get("https://%s.finance.yahoo.com/v8/finance/chart/%s?period1=315532800&period2=%d&interval=1mo"
                % (host, urllib.parse.quote(sym), p2), tries=2)
        if not t:
            continue
        try:
            r = json.loads(t)["chart"]["result"][0]
        except Exception:                         # noqa: BLE001
            continue
        meta = r.get("meta") or {}
        if (meta.get("symbol") or "").upper() != sym.upper():
            continue
        off = int(meta.get("gmtoffset") or 0)
        closes = ((r.get("indicators") or {}).get("quote") or [{}])[0].get("close") or []
        out = {}
        for ts, c in zip(r.get("timestamp") or [], closes):
            if c:
                # 월봉 시각은 그 달 1일 0시(현지) 근처 — 사흘 더해 달이 넘어가지 않게
                out[int(datetime.fromtimestamp(ts + off + 3 * 86400, timezone.utc).strftime("%Y%m"))] = float(c)
        last = meta.get("regularMarketTime")
        last = int(datetime.fromtimestamp(last + off, timezone.utc).strftime("%Y%m%d")) if last else None
        if out:
            return out, last
    return {}, None


def naver_kr_days(sym, today):
    """네이버 국내 지수 일별 종가 → {YYYYMMDD: 종가}"""
    t = get("https://api.finance.naver.com/siseJson.naver?symbol=%s&requestType=1&startTime=%d0101&endTime=%s&timeframe=day"
            % (sym, FIRST, today))
    out = {}
    for line in (t or "").splitlines():
        line = line.strip().rstrip(",")
        if not line.startswith('["'):
            continue
        try:
            row = json.loads(line.replace("'", '"'))
            out[int(row[0])] = float(row[4])
        except Exception:                         # noqa: BLE001
            continue
    return out


def naver_world_months(code, today):
    """네이버 해외지수 월봉 → {YYYYMM: 종가} (2010년 7월부터 있다)"""
    t = get("https://api.stock.naver.com/chart/foreign/index/%s/month?startDateTime=%d01010000&endDateTime=%s2359"
            % (urllib.parse.quote(code), FIRST, today))
    out = {}
    try:
        for r in json.loads(t or "[]"):
            d, c = str(r.get("localDate") or ""), r.get("closePrice")
            if len(d) == 8 and c:
                out[int(d[:6])] = float(c)
    except Exception:                             # noqa: BLE001
        return {}
    return out


def cnbc_year_ends(sym):
    """CNBC 전체 기간 차트(분기봉) → {해: 4분기 종가} — 1980년대부터 있다"""
    t = get("https://ts-api.cnbc.com/harmony/app/charts/ALL.json?symbol=%s" % urllib.parse.quote(sym))
    out = {}
    try:
        for b in ((json.loads(t or "{}").get("barData") or {}).get("priceBars")) or []:
            d, c = str(b.get("tradeTime") or ""), num(b.get("close"))
            if len(d) >= 8 and d[4:6] == "10" and c:   # 4분기 막대 (10월에 시작)
                out[int(d[:4])] = c
    except Exception:                             # noqa: BLE001
        return {}
    return out


def krx_year_ends(idx, first, this_year):
    """한국거래소 정보데이터시스템 지수 일별(MDCSTAT00301) — 해마다 12월의 마지막 거래일 종가 {해: 종가}"""
    out = {}
    for y in range(first, this_year):
        body = urllib.parse.urlencode({"bld": "dbms/MDC/STAT/standard/MDCSTAT00301", "locale": "ko_KR",
                                       "indIdx": idx, "indIdx2": "001", "strtDd": "%d1201" % y, "endDd": "%d1231" % y,
                                       "share": "2", "money": "3", "csvxls_isNo": "false"}).encode()
        t = get("https://data.krx.co.kr/comm/bldAttendant/getJsonData.cmd", tries=2, data=body, headers={
            "Referer": "https://data.krx.co.kr/contents/MDC/MDI/mdiLoader/index.cmd?menuId=MDC0201010101",
            "X-Requested-With": "XMLHttpRequest", "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8"})
        try:
            rows = json.loads(t or "{}").get("output") or []
        except ValueError:
            rows = []
        best = None
        for r in rows:
            d, c = str(r.get("TRD_DD") or "").replace("/", ""), num(r.get("CLSPRC_IDX"))
            if len(d) == 8 and c and (best is None or d > best[0]):
                best = (d, c)
        if best:
            out[y] = best[1]
        time.sleep(0.3)
    return out


def verified_ends(sources):
    """[(이름, {해: 종가}), ...] (앞이 우선) → ({해: 종가}, {해: 맞은 출처들}).
    가장 최근 해부터 거꾸로, 첫 출처 값과 0.05% 안에서 같은 출처가 하나 이상 있는 해만. 없으면 거기서 멈춘다."""
    years = sorted({y for _, d in sources for y in d}, reverse=True)
    ends, who = {}, {}
    for y in years:
        vals = [(n, d[y]) for n, d in sources if y in d]
        if not vals:
            break
        v = vals[0][1]
        same = [n for n, x in vals[1:] if abs(v / x - 1) <= TOL]
        if not same:
            if len(vals) > 1:
                log("  %d년 말 어긋남: %s — %d년 앞은 쓰지 않음" % (y, ", ".join("%s %.2f" % (n, x) for n, x in vals), y))
            break
        ends[y] = v
        who[y] = [vals[0][0]] + same
    return ends, who


def build(row, today, this_year):
    code, name, flag, cc, desc, market, ysym, (kind, nsym), csym, krx = row
    ym, ylast = yahoo_months(ysym)
    ydec = {m // 100: c for m, c in ym.items() if m % 100 == 12 and m // 100 < this_year}
    cn = {y: c for y, c in cnbc_year_ends(csym).items() if y < this_year} if csym else {}
    if kind == "kr":
        days = naver_kr_days(nsym, today)
        nv = {}
        for d in sorted(days):
            if d // 10000 < this_year:
                nv[d // 10000] = days[d]                     # 그 해 마지막 거래일 종가
        kx = krx_year_ends(krx[0], krx[1], this_year) if krx else {}
        sources = [("한국거래소", kx), ("네이버", nv), ("야후", ydec), ("CNBC", cn)]
        last_day = max(days) if days else None
        cur_main = days.get(last_day) if last_day else None
        cur_check = ym.get(last_day // 100) if last_day else None
    else:
        nm = naver_world_months(nsym, today)
        nv = {m // 100: c for m, c in nm.items() if m % 100 == 12 and m // 100 < this_year}
        sources = [("야후", ydec), ("네이버", nv), ("CNBC", cn)]
        last_day = ylast
        cur_main = ym.get(max(ym)) if ym else None
        cur_check = nm.get(max(ym)) if ym and nm else None
    ends, who = verified_ends([s for s in sources if s[1]])
    if last_day and last_day // 10000 == this_year and cur_main and cur_check and abs(cur_main / cur_check - 1) <= TOL:
        ends[this_year] = cur_main
        who[this_year] = ["최근 종가 2곳"]
    ys = sorted(y for y in ends if y >= FIRST)
    ends = {y: round(ends[y], 2) for y in ys}      # 저장하는 종가(소수 2자리)로 계산해 파일만으로 다시 검산되게 (분석 사이트 market.js 0.005%p)
    years = {}
    for a, b in zip(ys, ys[1:]):
        if b == a + 1:
            years[str(b)] = round((ends[b] / ends[a] - 1) * 100, 2)
    if not years:
        return None
    used = sorted({n for y in ys for n in who.get(y, []) if n != "최근 종가 2곳"})
    asof = str(last_day) if last_day else None
    return {"name": name, "market": market, "kind": "index", "flag": flag, "cc": cc, "desc": desc,
            "years": years, "asof": "%s-%s-%s" % (asof[:4], asof[4:6], asof[6:]) if asof else "",
            "ends": {str(y): round(ends[y], 2) for y in ys}, "sources": used,
            "checks": {str(y): who.get(y, []) for y in ys}}            # 해마다 같은 값을 준 출처 (첫 번째 값을 씀)


def main():
    now = datetime.now(KST)
    today = now.strftime("%Y%m%d")
    items = {}
    for row in INDEX:
        log("==", row[1])
        it = build(row, today, now.year)
        if it:
            ys = sorted(it["years"])
            log("  %s~%s년 %d개 · %s 기준 · 출처 %s · 최근 %s" % (ys[0], ys[-1], len(ys), it["asof"], "·".join(it["sources"]),
                                                          ", ".join("%s %+.2f%%" % (y, it["years"][y]) for y in ys[-3:])))
            items[row[0]] = it
        else:
            log("  건너뜀 (출처를 못 받음)")
    if "--print" in sys.argv:
        print("## JSON " + json.dumps(items, ensure_ascii=False, separators=(",", ":")))
        return
    old = {}
    if os.path.exists(OUT):
        try:
            old = json.load(open(OUT, encoding="utf-8")).get("items") or {}
        except (OSError, ValueError):
            old = {}
    for k, v in old.items():
        if k not in items:                           # 이번에 못 받은 지수는 있던 값 그대로
            items[k] = v
        elif len(v.get("years") or {}) > len(items[k]["years"]) + 2 and v.get("checks"):
            # 한 출처가 잠깐 막혀 기간이 크게 줄었으면 이번 값을 쓰지 않고 있던 항목을 통째로 둔다
            # (해마다 종가·근거가 함께 있어야 분석 사이트가 검산한다 — 섞으면 근거 없는 해가 생긴다)
            items[k] = v
            log("  %s: 이번에 받은 기간이 짧아 있던 값 그대로" % k)
    if not items:
        log("받은 지수 없음 — 파일을 두지 않는다")
        return
    out = {"updated": now.strftime("%Y-%m-%d"), "basis": "해마다 마지막 거래일 종가 · 배당 제외 가격 지수",
           "count": len(items), "items": {k: items[k] for k in [r[0] for r in INDEX] if k in items}}
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")
    log("저장:", OUT, len(items), "개")


if __name__ == "__main__":
    main()
