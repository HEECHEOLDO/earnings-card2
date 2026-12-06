#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""미국 회사의 사업 한 줄(부문·제품) 분기 매출을 SEC 공시 원본(XBRL)에서 뽑는다 -> data/seg/{키}.json

지금은 '유튜브 광고'(알파벳 10-Q·10-K 의 매출 세부 표 · srt:ProductOrServiceAxis = YouTubeAdvertisingRevenueMember).
비교 탭에서 넷플릭스 같은 회사와 나란히 고를 수 있게, 실적 파일(data/us/*.json)과 같은 모양으로 쓴다.

- 10-Q: 3개월 값을 그대로 쓴다
- 4분기: 10-K 연간 − 같은 해 1~3분기 (공시가 4분기만 따로 내지 않는다)
- 같은 기간이 여러 공시에 있으면 가장 늦게 낸 공시 값을 쓴다 (나중에 고친 값)
검산: 분기 4개 합 = 연간 (4분기를 뺄셈으로 만들지 않은 해만), 값이 모두 0보다 커야 싣는다.
"""
import json
import os
import re
import sys
from datetime import date

import collect_us as U
from collect_flow import _us_files

OUT = os.path.join("data", "seg")
TARGETS = [
    {"key": "GOOGL-YT", "cik": 1652044, "name": "유튜브 (광고)", "parent": "GOOGL", "parent_name": "알파벳",
     "member": re.compile(r"YouTubeAdvertising", re.I),
     # 로고: 위키미디어 공용의 유튜브 아이콘 (PNG 미리보기) — 흰 원 안에 넣는다
     "logo": "https://upload.wikimedia.org/wikipedia/commons/thumb/0/09/YouTube_full-color_icon_%282017%29.svg/500px-YouTube_full-color_icon_%282017%29.svg.png"},
]
REV = re.compile(r"<(?:us-gaap:)(RevenueFromContractWithCustomerExcludingAssessedTax|Revenues)\b([^>]*)>\s*([-\d.]+)\s*<")


def contexts(text, member):
    """그 사업 한 줄만 고른 문맥 (다른 축이 같이 붙은 문맥은 뺀다) → {id: (시작, 끝)}"""
    out = {}
    for m in re.finditer(r"<(?:xbrli:)?context id=\"([^\"]+)\">(.*?)</(?:xbrli:)?context>", text, re.S):
        cid, body = m.group(1), m.group(2)
        mem = re.findall(r"<xbrldi:explicitMember dimension=\"([^\"]+)\">([^<]+)<", body)
        prod = [v for d, v in mem if d.endswith("ProductOrServiceAxis")]
        other = [d for d, v in mem if not d.endswith("ProductOrServiceAxis")]
        # 제품 축 하나(유튜브 광고)만 — 사업부문 축(구글 서비스)이 같이 붙은 건 괜찮다, 그 밖의 축은 다른 표
        if len(prod) != 1 or not member.search(prod[0]) or any(not d.endswith("StatementBusinessSegmentsAxis") for d in other):
            continue
        s = re.search(r"<(?:xbrli:)?startDate>([\d-]+)<", body)
        e = re.search(r"<(?:xbrli:)?endDate>([\d-]+)<", body)
        if s and e:
            out[cid] = (s.group(1), e.group(1))
    return out


def facts(text, ctx):
    got = {}
    for m in REV.finditer(text):
        ref = re.search(r"contextRef=\"([^\"]+)\"", m.group(2))
        if ref and ref.group(1) in ctx:
            got[ctx[ref.group(1)]] = float(m.group(3)) / 1e6          # 백만 달러
    return got


def qlabel(start, end):
    """달력 분기 (알파벳·넷플릭스는 12월 결산) — 끝나는 달로"""
    e = date.fromisoformat(end)
    return e.year, (e.month - 1) // 3 + 1


def run(t):
    sub = U.get_json(U.SEC_SUBMIT % str(t["cik"]).zfill(10))
    rc = sub["filings"]["recent"]
    per = {}                                                          # (시작, 끝) → (낸 날, 값)
    n = 0
    for i, f in enumerate(rc["form"]):
        if f not in ("10-Q", "10-K") or rc["reportDate"][i] < "2019-12-31":
            continue
        got = _us_files(t["cik"], rc["accessionNumber"][i])
        if not got:
            print("  XBRL 없음", rc["accessionNumber"][i])
            continue
        n += 1
        fx = facts(got[0], contexts(got[0], t["member"]))
        for k, v in fx.items():
            if k not in per or per[k][0] < rc["filingDate"][i]:
                per[k] = (rc["filingDate"][i], v)
    q, a = {}, {}
    for (s, e), (_, v) in per.items():
        days = (date.fromisoformat(e) - date.fromisoformat(s)).days
        if 85 <= days <= 95:
            q[qlabel(s, e)] = v
        elif 360 <= days <= 370:
            a[date.fromisoformat(e).year] = v
    q4made = set()
    for y, v in a.items():                                            # 4분기 = 연간 − 1~3분기
        if (y, 4) not in q and all((y, k) in q for k in (1, 2, 3)):
            q[(y, 4)] = v - sum(q[(y, k)] for k in (1, 2, 3))
            q4made.add(y)
    bad = [k for k, v in q.items() if v <= 0]
    for y, v in a.items():
        if y not in q4made and all((y, k) in q for k in (1, 2, 3, 4)):
            s4 = sum(q[(y, k)] for k in (1, 2, 3, 4))
            if abs(s4 - v) > max(1, v * 0.005):
                bad.append((y, "합 %.0f ≠ 연간 %.0f" % (s4, v)))
    print("  %s 공시 %d건 · 분기 %d · 연간 %d · 4분기 뺄셈 %d" % (t["name"], n, len(q), len(a), len(q4made)))
    if bad or len(q) < 4:
        print("  ! 검산 안 맞음:" if bad else "  ! 분기가 너무 적음", bad or len(q))
        return False
    rows = [{"y": y, "q": k, "rev": round(v, 1)} for (y, k), v in sorted(q.items())]
    ann = [{"y": y, "p": y, "rev": round(v, 1)} for y, v in sorted(a.items())]
    for r in rows[-8:]:
        print("   ", r)
    os.makedirs(OUT, exist_ok=True)
    doc = {"name": t["name"], "code": t["key"], "parent": t["parent"], "parent_name": t["parent_name"], "market": "US",
           "currency": "USD", "unit": "백만달러", "seg": True,
           "src": "SEC 10-Q·10-K 매출 세부 표 (4분기 = 연간 − 1~3분기)", "updated": date.today().isoformat(),
           "annual": ann, "quarterly": rows}
    json.dump(doc, open(os.path.join(OUT, t["key"] + ".json"), "w", encoding="utf-8"), ensure_ascii=False)
    return True


def logo(t):
    """logo/seg/{키}.png 가 없으면 받아서 원형으로"""
    path = os.path.join("logo", "seg", t["key"] + ".png")
    if os.path.exists(path) or not t.get("logo"):
        return
    try:
        from make_old_logos import round_logo
        raw = U.get(t["logo"])
        if raw:
            os.makedirs(os.path.dirname(path), exist_ok=True)
            open(path, "wb").write(round_logo(raw))
            print("  로고 저장", path)
    except Exception as e:                                            # noqa: BLE001
        print("  ! 로고", e)


def main():
    ok = []
    for t in TARGETS:
        logo(t)
    for t in TARGETS:
        try:
            if run(t):
                ok.append(t)
        except Exception as e:                                        # noqa: BLE001
            print("  !", t["key"], e)
    idx = {"updated": date.today().isoformat(),
           "items": [{"s": t["key"], "n": t["name"], "parent": t["parent"], "pn": t["parent_name"]} for t in TARGETS
                     if os.path.exists(os.path.join(OUT, t["key"] + ".json"))]}
    json.dump(idx, open(os.path.join(OUT, "index.json"), "w", encoding="utf-8"), ensure_ascii=False)
    print("끝:", len(ok), "/", len(TARGETS))
    return 0 if ok or "--soft" in sys.argv else 1


if __name__ == "__main__":
    sys.exit(main())
