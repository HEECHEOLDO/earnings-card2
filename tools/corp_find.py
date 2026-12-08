#!/usr/bin/env python3
"""시험: 회사 이름으로 DART 회사코드 찾기 + 최근 감사보고서 목록"""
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
print("파일", path)
names = (os.environ.get("CODES") or "이삭").split(",")
for e in ET.parse(path).getroot():
    nm = e.findtext("corp_name") or ""
    if any(n in nm for n in names):
        cc = e.findtext("corp_code")
        res = C.api_get("list.json", {"corp_code": cc, "bgn_de": "20230101", "pblntf_ty": "F", "page_count": "5"}) or {}
        ls = [(x.get("report_nm"), x.get("rcept_dt")) for x in (res.get("list") or [])][:3]
        print(cc, nm, e.findtext("stock_code"), ls)
