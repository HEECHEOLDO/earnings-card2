#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""주요 시장 지수 연간 수익률 → data/returns_idx.json  (연간 수익률 탭, 2027-01)
  python3 collect_index_returns.py            # 받아서 저장
  python3 collect_index_returns.py --print    # 저장하지 않고 결과만 출력

해마다 마지막 거래일 종가를 두 출처에서 받아 같은 값(0.05% 안)인 해만 쓴다. 어림값 없음.
  국내(코스피·코스닥·코스피 200): 네이버 일별 종가(한국거래소 발표) ↔ 야후 파이낸스 월봉 12월 종가
  해외: 야후 파이낸스 월봉 12월 종가 ↔ 네이버 해외지수 월봉 12월 종가
두 출처가 어긋나는 해가 있으면 그 해부터 앞은 버린다 (연간 수익률이 이어지지 않으므로).
올해는 가장 최근 거래일까지 (두 출처의 최근 종가가 같을 때만).
지수는 배당을 넣지 않은 가격 지수다. 코드·이름은 collect_chart_idx.py · price.js 의 지수와 맞춘다.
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
FIRST = 1996                      # 이 해 말 종가부터 (수익률은 1997년부터)
TOL = 0.0005                      # 두 출처 차이 허용 (0.05%)

# 코드, 이름, 국기, 나라, 설명, 시장(화면 분류), 야후 기호, 네이버(국내 일별 기호 또는 해외 지수 코드)
INDEX = [
    ("KOSPI",    "코스피",          "🇰🇷", "KR", "한국 대표 지수",          "KR", "^KS11",     ("kr", "KOSPI")),
    ("KOSDAQ",   "코스닥",          "🇰🇷", "KR", "한국 중소형·기술주 지수",  "KR", "^KQ11",     ("kr", "KOSDAQ")),
    ("KOSPI200", "코스피 200",      "🇰🇷", "KR", "코스피 대형주 200",       "KR", "^KS200",    ("kr", "KPI200")),
    ("SPX",      "S&P 500",        "🇺🇸", "US", "미국 대형주 500",         "US", "^GSPC",     ("world", ".INX")),
    ("IXIC",     "나스닥 종합",      "🇺🇸", "US", "미국 나스닥 상장 전체",     "US", "^IXIC",     ("world", ".IXIC")),
    ("NDX",      "나스닥 100",      "🇺🇸", "US", "나스닥 대형주 100",       "US", "^NDX",      ("world", ".NDX")),
    ("DJI",      "다우존스",         "🇺🇸", "US", "미국 우량주 30",          "US", "^DJI",      ("world", ".DJI")),
    ("SOX",      "필라델피아 반도체",  "🇺🇸", "US", "미국 반도체 30",          "US", "^SOX",      ("world", ".SOX")),
    ("RUT",      "러셀 2000",       "🇺🇸", "US", "미국 소형주 2000",        "US", "^RUT",      ("world", ".RUT")),
    ("N225",     "닛케이 225",      "🇯🇵", "JP", "일본 대표 지수",          "US", "^N225",     ("world", ".N225")),
    ("HSI",      "항셍",            "🇭🇰", "HK", "홍콩 대표 지수",          "US", "^HSI",      ("world", ".HSI")),
    ("SSEC",     "상하이 종합",      "🇨🇳", "CN", "중국 상하이 상장 전체",     "US", "000001.SS", ("world", ".SSEC")),
]


def log(*a):
    print(*a, flush=True)


def get(url, tries=3):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "*/*"})
            with urllib.request.urlopen(req, timeout=25) as r:
                return r.read().decode("utf-8", "replace")
        except Exception as e:                    # noqa: BLE001
            if i == tries - 1:
                log("  못 받음", url.split("?")[0][-60:], type(e).__name__)
            time.sleep(1.5 * (i + 1))
    return None


def yahoo_months(sym):
    """야후 월봉 → ({YYYYMM: 종가}, 최근 거래일 YYYYMMDD)"""
    for host in ("query1", "query2"):
        t = get("https://%s.finance.yahoo.com/v8/finance/chart/%s?range=40y&interval=1mo" % (host, urllib.parse.quote(sym)), tries=2)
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
                # 월봉 시각은 그 달 1일 0시(현지) 근처 — 하루 더해 달이 넘어가지 않게
                out[int(datetime.fromtimestamp(ts + off + 3 * 86400, timezone.utc).strftime("%Y%m"))] = float(c)
        last = meta.get("regularMarketTime")
        last = int(datetime.fromtimestamp(last + off, timezone.utc).strftime("%Y%m%d")) if last else None
        if out:
            return out, last
    return {}, None


def naver_kr_days(sym, today):
    """네이버 국내 지수 일별 종가 → {YYYYMMDD: 종가}"""
    t = get("https://api.finance.naver.com/siseJson.naver?symbol=%s&requestType=1&startTime=%d0101&endTime=%s&timeframe=day"
            % (sym, FIRST - 1, today))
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
    """네이버 해외지수 월봉 → {YYYYMM: 종가}"""
    t = get("https://api.stock.naver.com/chart/foreign/index/%s/month?startDateTime=%d01010000&endDateTime=%s2359"
            % (urllib.parse.quote(code), FIRST - 1, today))
    out = {}
    try:
        for r in json.loads(t or "[]"):
            d, c = str(r.get("localDate") or ""), r.get("closePrice")
            if len(d) == 8 and c:
                out[int(d[:6])] = float(c)
    except Exception:                             # noqa: BLE001
        return {}
    return out


def year_ends(main, check):
    """{해: 종가} 두 벌 → 두 출처가 같은 해만. 어긋나면 그 해와 그 앞은 버린다."""
    ok = {}
    for y in sorted(set(main) & set(check), reverse=True):
        a, b = main[y], check[y]
        if abs(a / b - 1) > TOL:
            log("  %d년 말 어긋남: %.2f vs %.2f — %d년 앞은 쓰지 않음" % (y, a, b, y))
            break
        ok[y] = a
    return ok


def build(row, today, this_year):
    code, name, flag, cc, desc, market, ysym, (kind, nsym) = row
    ym, ylast = yahoo_months(ysym)
    if kind == "kr":
        days = naver_kr_days(nsym, today)
        if not days:
            return None
        main = {}
        for d in sorted(days):
            main[d // 10000] = days[d]                       # 그 해 마지막 거래일 종가
        last_day = max(days)
        check = {m // 100: c for m, c in ym.items() if m % 100 == 12}
        cur_main, cur_check = days[last_day], ym.get(last_day // 100)
        src = ["네이버 금융 일별 종가(한국거래소)", "야후 파이낸스 월봉"]
    else:
        nm = naver_world_months(nsym, today)
        if not ym or not nm:
            return None
        main = {m // 100: c for m, c in ym.items() if m % 100 == 12}
        check = {m // 100: c for m, c in nm.items() if m % 100 == 12}
        last_day = ylast
        cur_main = ym.get(max(ym)) if ym else None
        cur_check = nm.get(max(ym)) if ym else None
        src = ["야후 파이낸스 월봉", "네이버 증권 해외지수 월봉"]
    # 올해(진행 중인 해)는 12월 값이 아니라 최근 종가
    main.pop(this_year, None)
    check.pop(this_year, None)
    ends = year_ends(main, check)
    if last_day and last_day // 10000 == this_year and cur_main and cur_check and abs(cur_main / cur_check - 1) <= TOL:
        ends[this_year] = cur_main
    ys = sorted(y for y in ends if y >= FIRST)
    years = {}
    for a, b in zip(ys, ys[1:]):
        if b == a + 1:
            years[str(b)] = round((ends[b] / ends[a] - 1) * 100, 2)
    if not years:
        return None
    asof = str(last_day) if last_day else None
    return {"name": name, "market": market, "kind": "index", "flag": flag, "cc": cc, "desc": desc,
            "years": years, "asof": "%s-%s-%s" % (asof[:4], asof[4:6], asof[6:]) if asof else "",
            "ends": {str(y): ends[y] for y in ys}, "sources": src}


def main():
    now = datetime.now(KST)
    today = now.strftime("%Y%m%d")
    items = {}
    for row in INDEX:
        log("==", row[1])
        it = build(row, today, now.year)
        if it:
            ys = sorted(it["years"])
            log("  %s~%s년 %d개 · %s 기준 · 최근 %s" % (ys[0], ys[-1], len(ys), it["asof"],
                                                  ", ".join("%s %+.2f%%" % (y, it["years"][y]) for y in ys[-3:])))
            items[row[0]] = it
        else:
            log("  건너뜀 (출처를 못 받음)")
    if True:
        print(json.dumps(items, ensure_ascii=False)[:6000])
        return
    old = {}
    if os.path.exists(OUT):
        try:
            old = json.load(open(OUT, encoding="utf-8")).get("items") or {}
        except (OSError, ValueError):
            old = {}
    for k, v in old.items():                         # 이번에 못 받은 지수는 있던 값 그대로
        items.setdefault(k, v)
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
