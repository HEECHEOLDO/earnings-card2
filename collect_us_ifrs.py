#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""미국에 연간보고서(20-F)만 숫자 자료로 내는 해외 회사 (TSMC·ASML·소니·토요타·노보노디스크·알리바바 …) -> data/us/{티커}.json

- SEC companyfacts 의 연간 값 (20-F · ifrs-full 또는 us-gaap) — 분기 실적은 숫자 자료(XBRL)로 내지 않아 연간만
- 통화: 공시에 미국 달러 값이 있으면 그 값, 없으면 그 회계연도 하루하루 환율(유럽중앙은행 · frankfurter) 평균으로 달러 환산
- 같은 기간이 여러 공시에 있으면 가장 늦게 낸 공시 값 (나중에 고친 값)
- 실적 파일(data/us)과 같은 모양 · quarterly 는 빈 목록 · 'ifrs': true · ccy_note 에 원래 통화와 환산 방법
깃허브 Actions '해외 공시(20-F) 연간 실적' 이 매주 돈다 (SEC·환율 API 는 거기서만 닿는다).
"""
import json
import os
import sys
import urllib.request
from datetime import date, datetime, timedelta, timezone

import collect_us as U

OUT = "data/us"
# 티커: 한국어 이름 (us_ko.js 에도 같은 이름)
TARGETS = {
    "TSM": "TSMC", "ASML": "ASML", "SONY": "소니", "TM": "토요타", "HMC": "혼다", "NVO": "노보노디스크",
    "SPOT": "스포티파이", "SAP": "SAP", "BABA": "알리바바", "JD": "징둥닷컴", "PDD": "핀둬둬(테무)", "BIDU": "바이두",
    "NIO": "니오", "LI": "리오토", "XPEV": "샤오펑", "TCOM": "트립닷컴", "SE": "씨(쇼피)", "GRAB": "그랩", "NU": "누뱅크",
    "AZN": "아스트라제네카", "GSK": "GSK", "NVS": "노바티스", "SNY": "사노피", "UL": "유니레버", "DEO": "디아지오",
    "SHEL": "셸", "BP": "BP", "TTE": "토탈에너지스", "RACE": "페라리", "STLA": "스텔란티스", "UBS": "UBS", "HSBC": "HSBC",
    "NTES": "넷이즈", "TME": "텐센트뮤직", "BILI": "빌리빌리", "ONON": "온러닝", "BIRK": "버켄스탁",
    "PHG": "필립스",
}
REV = [("ifrs-full", "Revenue"), ("ifrs-full", "RevenueFromContractsWithCustomers"), ("us-gaap", "Revenues"),
       ("us-gaap", "RevenueFromContractWithCustomerExcludingAssessedTax")]
OP = [("ifrs-full", "ProfitLossFromOperatingActivities"), ("us-gaap", "OperatingIncomeLoss")]
NI = [("ifrs-full", "ProfitLossAttributableToOwnersOfParent"), ("us-gaap", "NetIncomeLoss"), ("ifrs-full", "ProfitLoss"), ("us-gaap", "ProfitLoss")]
_FX = {}


def fx_avg(cur, start, end):
    """그 기간 하루하루 '1달러 = 몇 cur' 평균 (유럽중앙은행 기준환율)"""
    k = (cur, start, end)
    if k in _FX:
        return _FX[k]
    v = None
    try:
        u = "https://api.frankfurter.dev/v1/%s..%s?base=USD&symbols=%s" % (start, end, cur)
        j = json.loads(urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0"}), timeout=40).read())
        xs = [r[cur] for r in (j.get("rates") or {}).values() if cur in r]
        if len(xs) > 150:
            v = sum(xs) / len(xs)
    except Exception as e:                                  # noqa: BLE001
        print("  ! 환율", cur, start, e)
    _FX[k] = v
    return v


def annual(fa, tags):
    """{(시작, 끝): (통화, 값)} — 1년짜리 · 20-F/10-K/40-F · 같은 기간은 가장 늦게 낸 값. 미국 달러가 있으면 달러를 먼저"""
    for ns, tag in tags:
        units = fa.get(ns, {}).get(tag, {}).get("units", {})
        if not units:
            continue
        out = {}
        for cur, rows in units.items():
            if len(cur) != 3:
                continue
            for r in rows:
                if not r.get("start") or r.get("form") not in ("20-F", "20-F/A", "10-K", "40-F"):
                    continue
                days = (date.fromisoformat(r["end"]) - date.fromisoformat(r["start"])).days
                if not 350 <= days <= 380:
                    continue
                key = (r["start"], r["end"])
                prev = out.get(key)
                better = prev is None or (cur == "USD" and prev[0] != "USD") or (cur == prev[0] and r.get("filed", "") > prev[2])
                if better:
                    out[key] = (cur, float(r["val"]), r.get("filed", ""))
        if out:
            return out
    return {}


def run(t, cik):
    f = U.get_json(U.SEC_FACTS % str(cik).zfill(10)) or {}
    fa = f.get("facts", {})
    R, O, N = annual(fa, REV), annual(fa, OP), annual(fa, NI)
    rows, curs = [], set()
    for (s, e), (cur, v, _) in sorted(R.items(), key=lambda kv: kv[0][1]):
        o, n = O.get((s, e)), N.get((s, e))
        if not o or not n:
            continue
        vals = {}
        for nm, (c2, x) in (("rev", (cur, v)), ("op", o[:2]), ("ni", n[:2])):
            if c2 == "USD":
                vals[nm] = x / 1e6
            else:
                r = fx_avg(c2, s, e)
                if not r:
                    vals = None
                    break
                vals[nm] = x / r / 1e6
                curs.add(c2)
        if not vals or vals["rev"] <= 0:
            continue
        y = date.fromisoformat(e).year                      # 회계연도 = 끝나는 해 (미국 실적 파일과 같은 셈법 · 소니 '25 = 2025년 3월 끝)
        rows.append({"p": y, "rev": round(vals["rev"], 1), "op": round(vals["op"], 1), "ni": round(vals["ni"], 1),
                     "assets": None, "liab": None, "equity": None, "dps": None, "payout": None, "yield": None, "dps_adj": None, "end": e})
    seen, ann = set(), []
    for r in sorted(rows, key=lambda r: r["end"]):       # 같은 해가 두 번(결산 달 바뀜)이면 나중 것
        if r["p"] in seen:
            ann = [a for a in ann if a["p"] != r["p"]]
        seen.add(r["p"])
        ann.append(r)
    ann = ann[-10:]
    why = None
    if len(ann) < 2:
        why = "연간 %d" % len(ann)
    elif ann[-1]["p"] < date.today().year - 2:                    # 몇 년째 새 값이 없다 = 다른 태그로 바꿔 공시 — 낡은 숫자를 싣지 않는다
        why = "마지막 %d년 (낡음)" % ann[-1]["p"]
    else:
        rv = [a["rev"] for a in ann]
        for i in range(1, len(rv)):                              # 앞에서 커진 매출이 갑자기 10분의 1 아래 = 단위·태그가 다른 값 (니오 24) · 초기 성장(핀둬둬)은 괜찮다
            if rv[i] < max(rv[:i]) * 0.1:
                why = "매출이 튐 %d년 %.0f / 앞선 최대 %.0f" % (ann[i]["p"], rv[i], max(rv[:i]))
                break
    if why:
        print("  %-5s 싣지 않음 — %s" % (t, why))
        path = os.path.join(OUT, t + ".json")
        if os.path.exists(path) and json.load(open(path, encoding="utf-8")).get("ifrs"):
            os.remove(path)                                        # 예전에 이 수집기가 쓴 파일은 지운다
        return False
    fye = date.fromisoformat(ann[-1]["end"]).month
    for a in ann:
        a.pop("end", None)
    note = "해외 공시(20-F) 연간 실적 · 분기 실적은 숫자 자료로 공시하지 않음"
    if curs:
        note += " · %s → 그해 평균 환율로 달러 환산" % "·".join(sorted(curs))
    doc = {"name": TARGETS[t], "split_adjusted": False, "restated_from": None, "legal_name": (f.get("entityName") or "").upper(),
           "code": t, "cik": str(cik).zfill(10), "market": "미국", "currency": "USD", "unit": "백만달러", "fiscal": fye != 12, "fye": fye,
           "updated": datetime.now(timezone(timedelta(hours=9))).strftime("%Y-%m-%d"), "ifrs": True, "ccy_note": note,
           "annual": ann, "quarterly": []}
    json.dump(doc, open(os.path.join(OUT, t + ".json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("  %-5s %-10s %d년 (%s~%s) · 마지막 매출 %.0f · 영업이익 %.0f %s" % (t, TARGETS[t], len(ann), ann[0]["p"], ann[-1]["p"], ann[-1]["rev"], ann[-1]["op"], "· " + "·".join(sorted(curs)) if curs else ""))
    return True


def main():
    only = [a.upper() for a in sys.argv[1:] if not a.startswith("-")]
    tick = U.get_json(U.SEC_TICKERS) or {}
    cik = {v["ticker"]: v["cik_str"] for v in tick.values()}
    ok = 0
    for t in TARGETS:
        if only and t not in only:
            continue
        if t not in cik:
            print("  %-5s CIK 없음" % t)
            continue
        try:
            ok += run(t, cik[t])
        except Exception as e:                              # noqa: BLE001
            print("  !", t, e)
    print("인덱스 %d종목" % U.rebuild_index())
    print("끝: %d / %d" % (ok, len(only or TARGETS)))
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
