#!/usr/bin/env python3
"""시험: 회사 이름(정확히 같은 법인명)으로 DART 회사코드 + 최근 감사·사업보고서 (CODES=이름,이름)"""
import os
import sys
import xml.etree.ElementTree as ET
sys.path.insert(0, os.getcwd())
import collect as C  # noqa: E402
C.API_KEY = C.get_key()
C.load_corp_map()
path = next((p for p in ("corpCode.xml", ".cache/CORPCODE.xml", "CORPCODE.xml") if os.path.exists(p)), None)
if not path:
    for root, _, fs in os.walk("."):
        for f in fs:
            if f.lower().startswith("corpcode") and f.endswith(".xml"):
                path = os.path.join(root, f)
want = [n.strip() for n in (os.environ.get("CODES") or "").split(",") if n.strip()]
norm = lambda s: s.replace("(주)", "").replace("주식회사", "").replace("(유)", "").replace("유한회사", "").replace(" ", "")
hits = {}
for e in ET.parse(path).getroot():
    nm = e.findtext("corp_name") or ""
    k = norm(nm)
    for n in want:
        if k == norm(n):
            hits.setdefault(n, []).append((e.findtext("corp_code"), nm, (e.findtext("stock_code") or "").strip()))
for n in want:
    rows = hits.get(n) or []
    if not rows:
        print("없음", n)
    for cc, nm, sc in rows:
        if sc:
            print("상장", n, cc, nm, sc)
            continue
        res = C.api_get("list.json", {"corp_code": cc, "bgn_de": "20240101", "pblntf_ty": "F", "page_count": "3"}) or {}
        ls = [(x.get("report_nm"), x.get("rcept_dt")) for x in (res.get("list") or [])][:2]
        if not ls:  # 감사보고서가 없으면 정기보고서(사업·분기보고서)를 본다
            res = C.api_get("list.json", {"corp_code": cc, "bgn_de": "20240101", "pblntf_ty": "A", "page_count": "3"}) or {}
            ls = [("정기 " + (x.get("report_nm") or ""), x.get("rcept_dt")) for x in (res.get("list") or [])][:2]
        print("찾음", n, cc, nm, ls)
