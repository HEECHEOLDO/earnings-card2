#!/usr/bin/env python3
"""시험: 회사 분기 순이익 줄들 (지배·비지배·전체) — DART 전체 재무제표 API"""
import os
import sys
sys.path.insert(0, os.getcwd())
import collect as C  # noqa: E402
C.API_KEY = C.get_key()
cm = C.load_corp_map()
for code in (os.environ.get("CODES") or "011280").split(","):
    corp = cm[code]["corp_code"]
    rows = C.fetch_fs(corp, 2026, "11014")
    print("==", code, len(rows or []), (rows or [{}])[0].get("rcept_no"))
    for r in rows or []:
        nm = r.get("account_nm", "")
        if ("순이익" in nm or "순손실" in nm or "순손익" in nm) and r.get("sj_div") in ("IS", "CIS"):
            print("  ", r.get("sj_div"), r.get("account_id"), nm, "| 3개월", r.get("thstrm_amount"), "| 누적", r.get("thstrm_add_amount"))
