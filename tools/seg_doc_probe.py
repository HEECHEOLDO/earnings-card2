#!/usr/bin/env python3
"""시험: 보고서 안 '클라우드'·'서비스' 가 들어간 표를 그대로 찍는다 (엘리스 3분기 부문 매출 3개월 칸이 있는지)"""
import os
import re
import sys
sys.path.insert(0, os.getcwd())
import collect as C  # noqa: E402
import collect_flow as F  # noqa: E402,F401
import probe_audit as P  # noqa: E402
import flow_audit as FA  # noqa: E402

C.API_KEY = C.get_key()
rc = os.environ.get("CODES", "20261116001525").split(",")[0]
doc = P.fetch_doc(rc)
tabs = FA._tables(doc) if doc else []
print("표", len(tabs))
for i, (rows, tu, _) in enumerate(tabs):
    txt = " ".join(" ".join(x or "" for x in r) for r in rows)
    if (re.search(r"클라우드", txt) and re.search(r"3개월|누적", txt)) or re.search(r"(수익|매출).{0,6}(분해|구분)|부문별", txt):
        print("=== 표", i, "단위", tu)
        for r in rows[:14]:
            print("   ", " | ".join((x or "")[:24] for x in r))
