#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""주요 시장 지수 → data/chart/idx/{코드}.json  (주가 추이 카드용, 2026-11)

  python3 collect_chart_idx.py

국내 지수는 네이버(일별 11년 치 한 번에), 해외 지수는 CNBC(1년 일별 + 약 10년 주별).
네이버가 막히면 국내도 CNBC(.KS11 등)로 받는다. 받은 게 없으면 있던 파일을 그대로 둔다.
파일 모양은 종목과 같다: {"u":"PT","d":[[YYYYMMDD,값]...],"w":[[YYYYMMDD,값]...]}
"""
import json
import os
import re
import sys
import time
from datetime import date, timedelta

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from collect_chart_us import add_latest, keep_tail, cnbc_bars, get, weekly  # noqa: E402

OUT_DIR = os.path.join("data", "chart", "idx")
DAYS = 400
YEARS = 11

# 코드: (이름, 네이버 기호, CNBC 기호)  — 코드·이름은 price.js 의 INDICES 와 맞춘다
INDICES = {
    "KOSPI":    ("코스피", "KOSPI", ".KS11"),
    "KOSDAQ":   ("코스닥", "KOSDAQ", ".KQ11"),
    "KOSPI200": ("코스피 200", "KPI200", None),
    "SPX":      ("S&P 500", None, ".SPX"),
    "IXIC":     ("나스닥 종합", None, ".IXIC"),
    "NDX":      ("나스닥 100", None, ".NDX"),
    "DJI":      ("다우존스", None, ".DJI"),
    "SOX":      ("필라델피아 반도체", None, ".SOX"),
    "RUT":      ("러셀 2000", None, ".RUT"),
    "N225":     ("닛케이 225", None, ".N225"),
    "HSI":      ("항셍", None, ".HSI"),
    "SSEC":     ("상하이 종합", None, ".SSEC"),
}
# 주요 코인 (원화 · CNBC 달러 시세 × 그날 원·달러 환율 — 일별 2년 + 주별 10년) — 코드·이름은 price.js 의 COINS 와 맞춘다 · 로고는 코인게코 그림을 원형으로
COINS = {
    "BTC":  ("비트코인", "BTC.CM=", "bitcoin"),
    "ETH":  ("이더리움", "ETH.CM=", "ethereum"),
    "XRP":  ("리플", "XRP.CM=", "ripple"),
    "SOL":  ("솔라나", "SOL.CM=", "solana"),
    "BNB":  ("BNB", "BNB.CM=", "binancecoin"),
    "DOGE": ("도지코인", "DOGE.CM=", "dogecoin"),
    "ADA":  ("에이다", "ADA.CM=", "cardano"),
}
COIN_LOGO = os.path.join("logo", "coin")


def sig(v):
    """코인은 1달러 아래도 있어 소수점을 고정하지 않고 유효숫자 6자리로"""
    return float("%.6g" % v)


def coin_logo(code, gid):
    path = os.path.join(COIN_LOGO, code + ".png")
    if os.path.exists(path):
        return
    try:
        import io
        from PIL import Image, ImageDraw
        url = {"dogecoin": "https://coin-images.coingecko.com/coins/images/5/large/dogecoin.png",
               "cardano": "https://coin-images.coingecko.com/coins/images/975/large/cardano.png"}.get(gid)   # 코인게코 API 가 막히는 날(호출 한도) 대비 그림 주소를 바로
        if not url:
            j = json.loads(get("https://api.coingecko.com/api/v3/coins/%s?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false" % gid, tries=2, accept="application/json") or "{}")
            url = (j.get("image") or {}).get("large")
        if not url:
            return
        import urllib.request
        raw = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=30).read()
        im = Image.open(io.BytesIO(raw)).convert("RGBA").resize((256, 256), Image.LANCZOS)
        bg = Image.new("RGBA", (256, 256), (255, 255, 255, 255))
        bg.alpha_composite(im)
        m = Image.new("L", (256, 256), 0)
        ImageDraw.Draw(m).ellipse((0, 0, 255, 255), fill=255)
        out = Image.new("RGBA", (256, 256), (0, 0, 0, 0))
        out.paste(bg, (0, 0), m)
        os.makedirs(COIN_LOGO, exist_ok=True)
        out.save(path, "PNG")
        print("  로고 저장", path)
    except Exception as e:                    # noqa: BLE001
        print("  ! 코인 로고", code, e)


def fx_rows():
    """원·달러 환율 (CNBC KRW=) — 일별 2년 + 주별 10년을 합친 [(YYYYMMDD, 원)]"""
    d = cnbc_bars("KRW=", "1Y") or []
    w = cnbc_bars("KRW=", "5Y") or []
    m = {a: b for a, b in w}
    m.update({a: b for a, b in d})
    return sorted(m.items())


def to_krw(rows, fx):
    """그날(없으면 그 앞 가장 가까운 날) 환율을 곱한다 — 주말·휴일엔 금요일 환율. 앞에 환율이 없는 날은 뺀다"""
    import bisect
    ks = [a for a, _ in fx]
    out = []
    for a, b in rows:
        i = bisect.bisect_right(ks, a) - 1
        if i < 0 or a - ks[i] > 15:                  # 15일 넘게 떨어진 환율은 쓰지 않는다
            continue
        out.append((a, b * fx[i][1]))
    return out


def coins(d0, w0):
    ok = 0
    fx = fx_rows()
    if len(fx) < 300:
        print("  ! 원·달러 환율을 못 받아 코인은 있던 파일 그대로")
        return 0
    for code, (name, cn, gid) in COINS.items():
        daily = cnbc_bars(cn, "1Y")
        time.sleep(0.4)
        try:                                  # 코인은 쉬지 않고 거래 — 일봉은 하루(세계 표준시)가 끝나야 생기니, 지금 시세를 그날 값으로 붙인다
            from collect_chart_us import cnbc_quotes
            q = list(cnbc_quotes([cn]).values())
            if daily and q and q[0][0] > daily[-1][0]:
                daily = list(daily) + [(q[0][0], q[0][1])]
        except Exception as e:                # noqa: BLE001
            print("  ! 지금 시세", code, e)
        if not daily or len(daily) < 2:
            print("  %-5s %s  실패 — 있던 파일 그대로" % (code, name))
            continue
        wk = weekly(sorted(set(x for x in (cnbc_bars(cn, "5Y") or []) if x[0] < daily[0][0]) | set(daily)))
        daily, wk = to_krw(daily, fx), to_krw(wk, fx)
        j = {"u": "KRWC", "src": "cnbc", "d": [[a, sig(b)] for a, b in daily if a >= d0], "w": [[a, sig(b)] for a, b in wk if a >= w0]}
        with open(os.path.join(OUT_DIR, code + ".json"), "w", encoding="utf-8") as f:
            json.dump(j, f, separators=(",", ":"))
        coin_logo(code, gid)
        time.sleep(2)                         # 코인게코 호출 한도
        ok += 1
        print("  %-5s %-6s 일별 %d · 주별 %d · 마지막 %s %s" % (code, name, len(j["d"]), len(j["w"]), j["d"][-1][0], j["d"][-1][1]))
    return ok


# 나스닥 지수 기호 (S&P 500 은 나스닥에 없다 — 2026-12 시험: SPX·INX·GSPC 모두 없음)
NQ_IDX = {"IXIC": "COMP", "NDX": "NDX", "DJI": "INDU", "RUT": "RUT", "SOX": "SOX"}


def nq_rank(sym, today, w):
    try:
        import daily_rank
        url = ("https://api.nasdaq.com/api/quote/%s/historical?assetclass=index&fromdate=%s&limit=9999"
               % (sym, (today - timedelta(days=int(10.2 * 365.25))).strftime("%Y-%m-%d")))
        t = get(url, tries=2)
        rows = []
        for x in ((((json.loads(t).get("data") or {}).get("tradesTable")) or {}).get("rows") or []) if t else []:
            m, d, y = (x.get("date") or "").split("/")
            c = float(str(x.get("close") or "0").replace(",", ""))
            if c > 0:
                rows.append((int(y + m + d), c))
        rows.sort()
        wm = {a: b for a, b in w}
        ok = [abs(b / wm[a] - 1) < 0.01 for a, b in rows if a in wm]
        if len(rows) > 2000 and len(ok) >= 50 and sum(ok) >= len(ok) * 0.98:
            return daily_rank.rank(rows)
        print("  %-6s 10년 일별 %d · 주별과 맞음 %d/%d — 순위 안 만듦" % (sym, len(rows), sum(ok), len(ok)))
    except Exception as e:                    # noqa: BLE001
        print("  %-6s 10년 일별 오류 %s" % (sym, e))
    return None


def naver_rows(sym, today):
    url = ("https://api.finance.naver.com/siseJson.naver?symbol=%s&requestType=1&startTime=%s&endTime=%s&timeframe=day"
           % (sym, (today - timedelta(days=int(YEARS * 365.25) + 10)).strftime("%Y%m%d"), today.strftime("%Y%m%d")))
    t = get(url, tries=3, accept="*/*")
    if not t:
        return None
    out = []
    for m in re.finditer(r'\["(\d{8})"\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)', t):
        c = float(m.group(5))
        if c > 0:
            out.append((int(m.group(1)), c))
    out.sort()
    # 장이 끝나기 전에는 네이버가 오늘 날짜 줄(장 전·장중 값)을 준다 → 서울 15:40 전이면 오늘 줄은 뺀다
    from datetime import datetime, timezone
    now = datetime.now(timezone.utc) + timedelta(hours=9)
    t = int(now.strftime("%Y%m%d"))
    out = [r for r in out if r[0] < t or (r[0] == t and now.hour * 60 + now.minute >= 15 * 60 + 40)]
    return out if len(out) > 100 else None


def main():
    today = date.today()
    d0 = int((today - timedelta(days=DAYS)).strftime("%Y%m%d"))
    w0 = int((today - timedelta(days=int(YEARS * 365.25))).strftime("%Y%m%d"))
    os.makedirs(OUT_DIR, exist_ok=True)
    if "--coins" in sys.argv:                 # 코인만 (주말에도 도는 '코인 시세' 워크플로)
        print("코인: %d / %d" % (coins(d0, w0), len(COINS)))
        return
    ok = 0
    for code, (name, nv, cn) in INDICES.items():
        daily = wk = None
        src = ""
        if nv:
            rows = naver_rows(nv, today)
            if rows:
                daily, wk, src = rows, weekly(rows), "naver"
        if not daily and cn:
            daily = cnbc_bars(cn, "1Y")
            if daily:
                wk = weekly(sorted(set(x for x in (cnbc_bars(cn, "5Y") or []) if x[0] < daily[0][0]) | set(daily)))
                src = "cnbc"
        time.sleep(0.4)
        if not daily or len(daily) < 2:
            print("  %-9s %s  실패 — 있던 파일 그대로" % (code, name))
            continue
        j = {"u": "PT", "src": src,
             "d": [[a, round(b, 2)] for a, b in daily if a >= d0],
             "w": [[a, round(b, 2)] for a, b in wk if a >= w0]}
        if src == "naver":                    # 11년 일별이 있을 때만 — 3·5·10년 하루 등락률 상위 5일
            try:
                import daily_rank
                r = daily_rank.rank(daily)
                if r:
                    j["r"] = r
            except Exception:                 # noqa: BLE001
                pass
        if src == "cnbc" and code in NQ_IDX:   # 해외 지수 하루 등락 순위 — 나스닥 지수 10년 일별 (주별과 98% 넘게 1% 안에서 맞을 때만)
            r = nq_rank(NQ_IDX[code], today, j["w"])
            if r:
                j["r"] = r
        if src == "cnbc":
            j = keep_tail(os.path.join(OUT_DIR, code + ".json"), j)
        with open(os.path.join(OUT_DIR, code + ".json"), "w", encoding="utf-8") as f:
            json.dump(j, f, separators=(",", ":"))
        ok += 1
        print("  %-9s %-10s %-6s 일별 %d · 주별 %d · 마지막 %s %.2f" % (code, name, src, len(j["d"]), len(j["w"]), j["d"][-1][0], j["d"][-1][1]))
    cn = [c for c, v in INDICES.items() if not v[1] and v[2]]   # 해외 지수: CNBC 일별이 늦으면 정규장 종가로 마지막 날을 채운다
    sym = {INDICES[c][2].replace(".", "-").upper(): c for c in cn}
    try:
        etf = {"-SPX": "SPY", "-IXIC": "ONEQ", "-NDX": "QQQ", "-DJI": "DIA", "-RUT": "IWM"}
        n = add_latest([s for s in sym if s in etf], lambda s: os.path.join(OUT_DIR, sym[s] + ".json"), etf)
        print("  마지막 거래일 종가를 붙인 지수 %d / %d (닛케이·항셍·상하이는 견줄 ETF 가 없어 CNBC 일별만)" % (n, len(etf)))
    except Exception as e:                    # noqa: BLE001
        print("  마지막 거래일 종가 붙이기 실패 %s" % e)
    print("끝: %d / %d" % (ok, len(INDICES)))   # 코인은 따로 (collect_coins.yml · --coins)


if __name__ == "__main__":
    main()
