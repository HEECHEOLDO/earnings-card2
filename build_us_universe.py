#!/usr/bin/env python3
"""미국 실적·돈의 흐름 탭에 넣을 회사를 넓힌다 → us_tickers_auto.txt

대상: 뉴욕증권거래소·나스닥에 상장된 미국 회사(분기 보고서 10-Q 를 내는 곳) 중 시가총액 20억 달러 이상.
      (S&P 500·나스닥 100 은 us_tickers.txt 에 이미 있으니 그 밖의 회사만 적는다)
자료:
  · SEC company_tickers_exchange.json — 티커·CIK·거래소
  · SEC XBRL frames — 최근 분기 순이익(NetIncomeLoss)을 낸 회사 = 10-Q 를 내는 미국 회사 (외국 회사 20-F·40-F 는 분기 값이 없다)
  · SEC XBRL frames — 표지에 적힌 발행주식 수(dei:EntityCommonStockSharesOutstanding)
  · 야후 파이낸스 spark — 마지막 종가
  시가총액 = 발행주식 수 × 종가 (회사를 고르는 데만 쓴다. 카드의 시총 숫자는 따로 모은다)
검증: 고른 회사 수가 300~2,500 사이가 아니면 파일을 건드리지 않는다. 한번 들어온 회사는 시총이 잠깐 내려가도
      바로 빼지 않는다(1.5억 달러 아래로 떨어지거나 상장 폐지된 경우만 뺀다 — 실적 자료가 들쭉날쭉하지 않게).
"""
import json, os, sys, time, urllib.request
from datetime import date

SEC_UA = {"User-Agent": os.environ.get("SEC_UA") or "fincard personal project heecheoldo@gmail.com"}
Y_UA = {"User-Agent": "Mozilla/5.0"}
OUT = "us_tickers_auto.txt"
MIN_CAP, KEEP_CAP = 2e9, 1.5e9


def get(url, h, timeout=60, tries=3):
    for i in range(tries):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=timeout).read()
        except Exception as e:                       # noqa: BLE001
            if "404" in str(e):
                return None
            time.sleep(2 + i * 3)
    return None


def quarters(n):
    """최근 끝난 분기부터 거꾸로 n개 ('CY2026Q3' 꼴)"""
    d = date.today()
    y, q = d.year, (d.month - 1) // 3          # 지금 분기 바로 앞 분기
    if q == 0:
        y, q = y - 1, 4
    out = []
    for _ in range(n):
        out.append("CY%dQ%d" % (y, q))
        q -= 1
        if q == 0:
            y, q = y - 1, 4
    return out


def frame(tag, unit, period):
    b = get("https://data.sec.gov/api/xbrl/frames/%s/%s/%s.json" % (tag, unit, period), SEC_UA)
    time.sleep(0.2)
    try:
        return json.loads(b)["data"] if b else []
    except Exception:                            # noqa: BLE001
        return []


def main():
    j = json.loads(get("https://www.sec.gov/files/company_tickers_exchange.json", SEC_UA) or b"{}")
    f = j.get("fields") or []
    rows = [dict(zip(f, r)) for r in j.get("data") or []]
    listed = {}
    for r in rows:                                   # CIK 마다 첫 티커(보통주) 하나
        if r.get("exchange") in ("Nasdaq", "NYSE") and r.get("ticker") and r["cik"] not in listed:
            listed[r["cik"]] = r["ticker"].upper()
    print("SEC 상장 목록: 나스닥·뉴욕 %d곳" % len(listed))

    qs = quarters(3)
    quarterly = set()
    for p in qs:
        quarterly |= {d["cik"] for d in frame("us-gaap/NetIncomeLoss", "USD", p) if d.get("end", "")}
    print("최근 분기(%s) 순이익을 낸 회사 %d곳" % ("·".join(qs), len(quarterly)))

    shares = {}
    for p in reversed(qs):                           # 오래된 것부터 → 최신으로 덮어쓰기
        for d in frame("dei/EntityCommonStockSharesOutstanding", "shares", p + "I"):
            shares[d["cik"]] = d["val"]
    print("발행주식 수 %d곳" % len(shares))

    cand = {cik: t for cik, t in listed.items() if cik in quarterly and cik in shares}
    price = {}
    ts = sorted(set(cand.values()))
    ymap = {t.replace(".", "-"): t for t in ts}      # 야후는 BRK.B 를 BRK-B 로 쓴다
    for i in range(0, len(ts), 20):
        part = ",".join(t.replace(".", "-") for t in ts[i:i + 20])
        b = get("https://query1.finance.yahoo.com/v7/finance/spark?symbols=%s&range=5d&interval=1d" % part, Y_UA, timeout=30)
        try:
            for r in json.loads(b)["spark"]["result"]:
                m = (r.get("response") or [{}])[0].get("meta") or {}
                if m.get("regularMarketPrice") and m.get("instrumentType") == "EQUITY":
                    price[ymap.get(r["symbol"], r["symbol"])] = m["regularMarketPrice"]
        except Exception:                            # noqa: BLE001
            pass
        time.sleep(0.3)
    print("종가 %d / %d" % (len(price), len(ts)))

    base = set()
    for line in open("us_tickers.txt", encoding="utf-8"):
        line = line.split("#")[0].strip()
        if line:
            base.add(line.split()[0].upper())
    old = {}
    if os.path.exists(OUT):
        for line in open(OUT, encoding="utf-8"):
            line = line.split("#")[0].strip()
            if line:
                p = line.split()
                old[p[0].upper()] = p[1] if len(p) > 1 else ""

    pick = {}
    for cik, t in cand.items():
        px = price.get(t)
        if not px or t in base:
            continue
        cap = shares[cik] * px
        if cap >= MIN_CAP or (t in old and cap >= KEEP_CAP):
            pick[t] = (cik, cap)
    # 새로 상장해 아직 10-Q 가 없는 미국 회사 (앤트로픽·스페이스X 등) — 나스닥 시총 목록(data/mcap_us.json · 억 달러)에서 20억 달러 이상인 미국 회사(f=False)
    try:
        st = (json.load(open("data/mcap_us.json", encoding="utf-8")).get("stocks") or {})
    except Exception:                                # noqa: BLE001
        st = {}
    cik_of = {t: c for c, t in listed.items()}
    newipo = []
    for t, v in st.items():
        t = t.upper()
        if t in base or t in pick or t not in cik_of or (v or {}).get("f") or not (v or {}).get("c"):
            continue
        if v["c"] >= MIN_CAP / 1e8 and cik_of[t] not in quarterly:
            pick[t] = (cik_of[t], v["c"] * 1e8); newipo.append(t)
    print("10-Q 아직 없는 새 상장 미국 회사 %d곳: %s" % (len(newipo), " ".join(sorted(newipo)[:40])))
    print("시총 20억 달러 이상(지수 밖) %d곳 · 지난 목록 %d곳 · 새로 %d · 빠짐 %d"
          % (len(pick), len(old), len(set(pick) - set(old)), len(set(old) - set(pick))))
    if not (300 <= len(pick) <= 2500):
        print("검증 실패 — 회사 수가 이상해서 파일을 그대로 둠")
        return 1
    with open(OUT, "w", encoding="utf-8") as fo:
        fo.write("# 자동 생성 — build_us_universe.py (매일 해외 실적 수집 전에). 뉴욕·나스닥 상장 미국 회사(10-Q · 새 상장사 포함) 중 시총 20억 달러 이상, S&P 500·나스닥 100 밖\n")
        fo.write("# 생성일 %s · %d곳 · '티커 CIK'\n" % (date.today().isoformat(), len(pick)))
        for t, (cik, cap) in sorted(pick.items(), key=lambda x: -x[1][1]):
            fo.write("%s %d\n" % (t, cik))
    return 0


if __name__ == "__main__":
    sys.exit(main())
