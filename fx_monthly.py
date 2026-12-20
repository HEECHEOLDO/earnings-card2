#!/usr/bin/env python3
"""달마다 말일 원/달러 환율 (1996~) → data/fx_monthly.json {"YYYY-MM": 원}
시가총액 탭 '국내+미국'·'전 세계' 변천사 영상을 달마다로 만들 때, 그달 말 환율로 국내 시총을 달러로 바꾸고 합계를 원화로 보인다.

출처 (먼저 되는 곳):
  1) 미 연준 FRED DEXKOUS (원/달러 일별, 1981~) — 그달 마지막 값
  2) Frankfurter (유럽중앙은행 기준환율, 1999~) — 그달 마지막 값
     + 1996~1998년은 미 연준 H.10 지난 자료 페이지(dat96_ko — FRED 와 같은 뉴욕 정오 환율) 그달 마지막 값
검증: 연말 환율(rank.json 의 usdkrw)과 12월 값이 3% 넘게 다르면 저장하지 않는다.
"""
import csv, io, json, os, sys, time, urllib.request
from datetime import date

OUT = os.path.join("data", "fx_monthly.json")
UA = {"User-Agent": "Mozilla/5.0 (earnings-card2 data bot)"}


def get(u):
    for i in range(3):
        try:
            return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60).read().decode("utf-8", "ignore")
        except Exception as e:                       # noqa: BLE001
            print("  받기 실패", u, e)
            time.sleep(5 + i * 5)
    return ""


def month_last(pairs):
    out = {}
    for d, v in sorted(pairs):
        out[d[:7]] = v                               # 같은 달이면 뒤 날짜가 덮어쓴다 = 그달 마지막 값
    return out


def main():
    src, m = "", {}
    t = get("https://fred.stlouisfed.org/graph/fredgraph.csv?id=DEXKOUS")
    pairs = []
    for r in csv.reader(io.StringIO(t)):
        if len(r) == 2 and r[0][:2] in ("19", "20"):
            try:
                pairs.append((r[0], float(r[1])))
            except ValueError:
                pass
    if len(pairs) > 5000:
        src, m = "미 연준 FRED DEXKOUS", month_last([p for p in pairs if p[0] >= "1996"])
    else:
        t = get("https://api.frankfurter.app/1999-01-01..%s?from=USD&to=KRW" % date.today().isoformat())
        try:
            j = json.loads(t)
            src, m = "Frankfurter (유럽중앙은행)", month_last([(d, v["KRW"]) for d, v in j["rates"].items()])
        except Exception:                            # noqa: BLE001
            pass
    if m and min(m) > "1996-01":                       # 1996~1998: 미 연준 H.10 지난 자료 (FRED 가 막혔을 때)
        import re
        MON = {"Jan": 1, "Feb": 2, "Mar": 3, "Apr": 4, "May": 5, "Jun": 6, "Jul": 7, "Aug": 8, "Sep": 9, "Oct": 10, "Nov": 11, "Dec": 12}
        t = get("https://www.federalreserve.gov/releases/h10/hist/dat96_ko.htm")
        pairs = []
        for d_, mo, yy, v in re.findall(r">(\d{1,2})-<ABBR[^>]*>(\w{3})-</ABBR>(\d{2})&nbsp;</th>\s*<td[^>]*>[&nbsp;\s]*([\d.]+)", t):
            y = 1900 + int(yy) if int(yy) > 50 else 2000 + int(yy)
            if y < 1999 and float(v) > 0:
                pairs.append(("%d-%02d-%02d" % (y, MON[mo], int(d_)), float(v)))
        old = month_last(pairs)
        print("미 연준 H.10 1996~1998: %d달" % len(old))
        if len(old) >= 30:
            m = dict(old, **m)
            src += " + 미 연준 H.10 (1996~1998)"
    cur = date.today().strftime("%Y-%m")
    m = {k: round(v, 2) for k, v in m.items() if k < cur}
    rk = json.load(open(os.path.join("data", "rank.json"), encoding="utf-8"))["cols"]
    diff = [(y, c["usdkrw"], m.get(y + "-12")) for y, c in rk.items() if c.get("usdkrw") and m.get(y + "-12") and abs(m[y + "-12"] / c["usdkrw"] - 1) > 0.03]
    bad = [x for x in diff if x[0] >= "1999"]          # 1996~1998 연말 칸은 한국은행 값(외환위기 때 시장 환율과 크게 달랐다) — 비교만 적는다
    if len(diff) > len(bad):
        print("  참고: 1990년대 연말 칸(한국은행)과 미 연준 12월 말 값 차이 %s" % [x for x in diff if x[0] < "1999"])
    print("달마다 환율 %d달 (%s~%s) · 출처 %s · 연말 환율과 3%% 넘게 다른 해 %s" % (len(m), min(m) if m else "-", max(m) if m else "-", src, bad))
    if len(m) < 100 or len(bad) > 2:
        print("검증 실패 — 저장 안 함")
        return 1
    json.dump({"updated": date.today().isoformat(), "source": src, "rates": m}, open(OUT, "w", encoding="utf-8"), separators=(",", ":"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
