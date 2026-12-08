#!/usr/bin/env python3
"""시험: 회사 이름으로 DART 회사코드 찾기 + 최근 감사보고서 목록"""
import os
import sys
import xml.etree.ElementTree as ET
sys.path.insert(0, os.getcwd())
import collect as C  # noqa: E402
C.API_KEY = C.get_key()
names0 = [n for n in (os.environ.get('CODES') or '').split(',') if n and not n.startswith('@')]
if names0:
    C.load_corp_map()
path = None if not names0 else next((p for p in ("corpCode.xml", ".cache/CORPCODE.xml", "CORPCODE.xml") if os.path.exists(p)), None)
if names0 and not path:
    for root, _, fs in os.walk("."):
        for f in fs:
            if f.lower().startswith("corpcode") and f.endswith(".xml"):
                path = os.path.join(root, f)
print("파일", path)
names = [n for n in (os.environ.get("CODES") or "이삭").split(",") if n and not n.startswith("@")]
for e in (ET.parse(path).getroot() if names else []):
    nm = e.findtext("corp_name") or ""
    if any(n in nm for n in names):
        cc = e.findtext("corp_code")
        res = C.api_get("list.json", {"corp_code": cc, "bgn_de": "20230101", "pblntf_ty": "F", "page_count": "5"}) or {}
        ls = [(x.get("report_nm"), x.get("rcept_dt")) for x in (res.get("list") or [])][:3]
        print(cc, nm, e.findtext("stock_code"), ls)
for cc in [x[1:] for x in (os.environ.get("CODES") or "").split(",") if x.startswith("@")]:
    if cc:
        r = C.api_get("company.json", {"corp_code": cc}) or {}
        print("회사", cc, r.get("corp_name"), r.get("ceo_nm"), r.get("adres"), r.get("hm_url"), r.get("induty_code"), r.get("est_dt"))
