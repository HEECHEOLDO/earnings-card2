#!/usr/bin/env python3
"""시험: 해외 공시(20-F) 회사 SEC companyfacts — ifrs-full 매출·영업이익·순이익이 있는지, 분기(3개월) 값이 있는지, 통화"""
import os
import sys
from datetime import date
sys.path.insert(0, os.getcwd())
import collect_us as U  # noqa: E402
tick = U.get_json(U.SEC_TICKERS)
cik = {v["ticker"]: v["cik_str"] for v in tick.values()}
for t in (os.environ.get("CODES") or "TSM").split(","):
    if t not in cik:
        print("==", t, "CIK 없음"); continue
    f = U.get_json(U.SEC_FACTS % str(cik[t]).zfill(10)) or {}
    fa = f.get("facts", {})
    print("==", t, cik[t], list(fa))
    for ns in ("ifrs-full", "us-gaap"):
        for tag in ("Revenue", "Revenues", "RevenueFromContractWithCustomerExcludingAssessedTax", "ProfitLossFromOperatingActivities", "OperatingIncomeLoss", "ProfitLoss", "ProfitLossAttributableToOwnersOfParent", "NetIncomeLoss"):
            u = fa.get(ns, {}).get(tag, {}).get("units", {})
            for cur, rows in u.items():
                q = [r for r in rows if r.get("start") and (date.fromisoformat(r["end"]) - date.fromisoformat(r["start"])).days < 100]
                a = [r for r in rows if r.get("start") and (date.fromisoformat(r["end"]) - date.fromisoformat(r["start"])).days > 300]
                last = sorted(rows, key=lambda r: r["end"])[-1]
                print("  %s:%s %s 연간 %d 분기 %d 마지막 %s %s %s" % (ns, tag, cur, len(a), len(q), last["end"], last.get("form"), last["val"]))
