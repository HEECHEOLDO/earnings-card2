#!/usr/bin/env python3
"""시험: 미국 회사 최근 10-K·10-Q 에서 사업부문·제품 축별 매출(과 부문 영업이익) 이름표 목록 — 비교 탭 '사업 한 줄' 후보 찾기"""
import os
import re
import sys
from collections import defaultdict
from datetime import date

sys.path.insert(0, os.getcwd())
import collect_us as U  # noqa: E402
from collect_flow import _us_files  # noqa: E402

CIKS = {"AMZN": 1018724, "GOOGL": 1652044, "MSFT": 789019, "NVDA": 1045810, "AAPL": 320193}
TAGS = r"RevenueFromContractWithCustomerExcludingAssessedTax|Revenues|OperatingIncomeLoss"
FACT = re.compile(r"<(?:us-gaap:)(" + TAGS + r")\b([^>]*)>\s*([-\d.]+)\s*<")


def ctxs(text):
    out = {}
    for m in re.finditer(r"<(?:xbrli:)?context id=\"([^\"]+)\">(.*?)</(?:xbrli:)?context>", text, re.S):
        body = m.group(2)
        mem = re.findall(r"<xbrldi:explicitMember dimension=\"([^\"]+)\">([^<]+)<", body)
        s = re.search(r"<(?:xbrli:)?startDate>([\d-]+)<", body)
        e = re.search(r"<(?:xbrli:)?endDate>([\d-]+)<", body)
        if s and e and len(mem) <= 2:
            out[m.group(1)] = (tuple(sorted(mem)), s.group(1), e.group(1))
    return out


def probe(tk, cik):
    sub = U.get_json(U.SEC_SUBMIT % str(cik).zfill(10))
    rc = sub["filings"]["recent"]
    seen = set()
    for i, f in enumerate(rc["form"]):
        if f not in ("10-K", "10-Q") or f in seen:
            continue
        seen.add(f)
        got = _us_files(cik, rc["accessionNumber"][i])
        if not got:
            continue
        cx = ctxs(got[0])
        rows = defaultdict(dict)
        for m in FACT.finditer(got[0]):
            ref = re.search(r"contextRef=\"([^\"]+)\"", m.group(2))
            if not ref or ref.group(1) not in cx:
                continue
            mem, s, e = cx[ref.group(1)]
            if not mem or not any(d.endswith(("ProductOrServiceAxis", "StatementBusinessSegmentsAxis")) for d, _ in mem):
                continue
            days = (date.fromisoformat(e) - date.fromisoformat(s)).days
            per = ("Y" if days > 300 else "Q" if days < 100 else "%dd" % days) + e[:7]
            key = " + ".join("%s=%s" % (d.split(":")[-1].replace("Axis", ""), v.split(":")[-1].replace("Member", "")) for d, v in mem)
            tag = "op" if m.group(1) == "OperatingIncomeLoss" else "rev"
            rows[(key, tag)][per] = round(float(m.group(3)) / 1e6)
        print("\n=== %s %s %s (보고 %s)" % (tk, f, rc["accessionNumber"][i], rc["reportDate"][i]))
        for (key, tag), v in sorted(rows.items()):
            last = sorted(v.items(), key=lambda kv: kv[0][1:])[-3:]
            print("  %-3s %-90s %s" % (tag, key[:90], " · ".join("%s %s" % kv for kv in last)))
        if len(seen) == 2:
            break


for tk in (os.environ.get("CODES") or ",".join(CIKS)).split(","):
    tk = tk.strip().upper()
    if tk in CIKS:
        try:
            probe(tk, CIKS[tk])
        except Exception as ex:  # noqa: BLE001
            print("!", tk, ex)
