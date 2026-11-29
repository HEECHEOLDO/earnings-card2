#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""비상장 '돈의 흐름'이 DART 최신 공시를 쓰고 있는지 하나하나 확인 (2026-11, 손으로만)

회사마다 DART 공시 목록(list.json)에서 정기보고서(사업·반기·분기)와 감사보고서를 찾아
가장 최근 기간(예: 2026.09)을 돈의 흐름 카드의 기간(end)과 견준다. 더 새 공시가 있으면 '늦음'으로 적는다.
  python3 tools/ul_latest_check.py     (DART_API_KEY 필요 · 회사당 1~2번 호출)
"""
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

KEY = os.environ.get("DART_API_KEY", "").strip()
if not KEY:
    sys.exit("DART_API_KEY 없음")
RX = re.compile(r"(사업보고서|반기보고서|분기보고서|감사보고서|연결감사보고서)\s*\((\d{4})\.(\d{2})\)")


def lst(corp, ty):
    q = urllib.parse.urlencode({"crtfc_key": KEY, "corp_code": corp, "bgn_de": "20250101", "pblntf_ty": ty, "page_count": 100})
    for _ in range(3):
        try:
            with urllib.request.urlopen("https://opendart.fss.or.kr/api/list.json?" + q, timeout=20) as r:
                j = json.load(r)
            if j.get("status") in ("000", "013"):
                return j.get("list") or []
            if j.get("status") == "020":           # 한도
                sys.exit("DART 한도 초과")
            return []
        except Exception:                          # noqa: BLE001
            time.sleep(1.5)
    return None


def main():
    idx = json.load(open("data/flow/index.json", encoding="utf-8"))["items"]
    ul = json.load(open("data/unlisted/index.json", encoding="utf-8"))["companies"]
    names = {c["code"]: c["name"] for c in ul}
    codes = sorted(set(k for k, v in idx.items() if v.get("m") == "UL") | set(names))
    late, ok, nodata, fail = [], 0, [], []
    for n, code in enumerate(codes):
        try:
            f = json.load(open("data/flow/%s.json" % code, encoding="utf-8"))
            mine = (f.get("end") or "")[:7].replace("-", ".")
        except Exception:                          # noqa: BLE001
            f, mine = {}, ""
        best = None
        for ty in ("A", "F"):                      # 정기보고서 · 외부감사 관련
            L = lst(code, ty)
            if L is None:
                fail.append(code)
                continue
            for r in L:
                m = RX.search(r.get("report_nm", ""))
                if not m:
                    continue
                per = m.group(2) + "." + m.group(3)
                if not best or per > best[0] or (per == best[0] and r["rcept_no"] > best[2]):
                    best = (per, r["report_nm"].strip(), r["rcept_no"], r.get("rcept_dt"))
            time.sleep(0.12)
        nm = names.get(code) or f.get("name") or code
        if not mine:
            nodata.append((code, nm, best))
        elif best and best[0] > mine:
            late.append((code, nm, mine, f.get("src"), best))
        else:
            ok += 1
        if n % 50 == 0:
            print("…", n, "/", len(codes), flush=True)
    print("\n=== 결과: 전체 %d · 최신 %d · 더 새 공시 있음 %d · 카드 없음 %d · 조회 실패 %d ===" % (len(codes), ok, len(late), len(nodata), len(set(fail))))
    for c, nm, mine, src, b in late:
        print("늦음 %s %s  카드 %s (%s)  →  DART %s %s %s" % (c, nm, mine, src, b[1], b[2], b[3]))
    for c, nm, b in nodata:
        print("카드없음 %s %s  DART 최근: %s" % (c, nm, b and (b[1] + " " + b[2])))
    for c in sorted(set(fail)):
        print("실패", c)


if __name__ == "__main__":
    main()
