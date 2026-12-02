#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""돈의 흐름 '누적' 보기 자료를 이미 있는 카드에 채운다 (2026-12) — data/flow/코드.json 의 cum
  python3 flow_cum.py            누적이 없는 국내 분기·반기 카드 (하루 FLOW_CUM_BUDGET 회까지)
같은 보고서(접수번호가 카드와 같은 것)의 DART 재무제표 API 누적 칸(1~9월 등)만 쓴다 — collect_flow.xcheck_kr 와 같은 길.
새로 만드는 카드는 collect_flow 가 처음부터 넣는다."""
import glob
import json
import os
from datetime import date

import collect as C
import collect_flow as F

BUDGET = int(os.environ.get("FLOW_CUM_BUDGET", "2500"))


def main():
    C.API_KEY = C.get_key()
    cm = C.load_corp_map()
    n = {"채움": 0, "누적 없음": 0, "건너뜀": 0}
    for p in sorted(glob.glob(os.path.join("data", "flow", "[0-9A-Z]*.json"))):
        try:
            d = json.load(open(p, encoding="utf-8"))
        except Exception:                          # noqa: BLE001
            continue
        if not isinstance(d, dict) or d.get("market") not in ("KR", "UL") or d.get("cum") or not d.get("src") or not d.get("end"):
            continue
        if d.get("cum_none") == d.get("src"):
            n["건너뜀"] += 1
            continue
        if (date.fromisoformat(d["end"]) - date.fromisoformat(d["start"])).days > 100:
            continue
        corp = d["code"] if d.get("market") == "UL" else (cm.get(d["code"]) or {}).get("corp_code")
        if not corp:
            continue
        if C._call_count >= BUDGET:
            break
        try:
            F.xcheck_kr(d["code"], corp, d)
        except Exception as e:                     # noqa: BLE001
            print("  !", d["code"], e)
            continue
        if d.get("cum"):
            n["채움"] += 1
        else:
            d["cum_none"] = d["src"]               # 같은 보고서로 다시 묻지 않는다
            n["누적 없음"] += 1
        json.dump(d, open(p, "w", encoding="utf-8"), ensure_ascii=False)
        if C.ABORT:
            print("!! 중단:", C.ABORT)
            break
    print("끝:", n, "· DART 호출", C._call_count)


if __name__ == "__main__":
    main()
