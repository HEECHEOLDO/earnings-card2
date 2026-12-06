#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""미국 회사의 사업 한 줄(부문·제품) 분기 매출을 SEC 공시 원본(XBRL)에서 뽑는다 -> data/seg/{키}.json

TARGETS 에 적은 것: 유튜브 광고 · AWS · 아마존 광고 · 구글 클라우드 · 아이폰 · 애플 서비스 · 엔비디아 데이터센터
(제품 축 srt:ProductOrServiceAxis 또는 사업부문 축 StatementBusinessSegmentsAxis 의 한 항목. 부문 축은 영업이익도 있다)
분기는 회계 분기(실적 파일 data/us 와 같은 셈법 — 애플은 10월, 엔비디아는 2월부터 1분기).
  python3 collect_seg_us.py [키 ...] [--dump]   (--dump: 결과를 로그에도 찍는다)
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
P, S = "ProductOrServiceAxis", "StatementBusinessSegmentsAxis"   # 제품 축 · 사업부문 축
TARGETS = [
    {"key": "GOOGL-YT", "cik": 1652044, "name": "유튜브 (광고)", "parent": "GOOGL", "parent_name": "알파벳", "fye": 12,
     "axis": P, "member": re.compile(r"YouTubeAdvertising", re.I),
     # 로고: 위키미디어 공용의 유튜브 아이콘 (PNG 미리보기) — 흰 원 안에 넣는다
     "logo": "https://upload.wikimedia.org/wikipedia/commons/thumb/0/09/YouTube_full-color_icon_%282017%29.svg/500px-YouTube_full-color_icon_%282017%29.svg.png"},
    {"key": "AMZN-AWS", "cik": 1018724, "name": "AWS", "parent": "AMZN", "parent_name": "아마존", "fye": 12,
     "axis": S, "member": re.compile(r":AmazonWebServicesSegmentMember$")},
    {"key": "AMZN-AD", "cik": 1018724, "name": "아마존 광고", "parent": "AMZN", "parent_name": "아마존", "fye": 12,
     "axis": P, "member": re.compile(r":Advertising(Services)?Member$")},
    {"key": "GOOGL-CLOUD", "cik": 1652044, "name": "구글 클라우드", "parent": "GOOGL", "parent_name": "알파벳", "fye": 12,
     "axis": S, "member": re.compile(r":GoogleCloudMember$")},
    {"key": "AAPL-IPHONE", "cik": 320193, "name": "아이폰", "parent": "AAPL", "parent_name": "애플", "fye": 9,
     "axis": P, "member": re.compile(r":IPhoneMember$")},
    {"key": "AAPL-SVC", "cik": 320193, "name": "애플 서비스", "parent": "AAPL", "parent_name": "애플", "fye": 9,
     "axis": P, "member": re.compile(r"us-gaap:ServiceMember$")},
    {"key": "MSFT-AZURE", "cik": 789019, "name": "애저", "parent": "MSFT", "parent_name": "마이크로소프트", "fye": 6,
     "axis": P, "member": re.compile(r":AzureMember$"), "min_q": 2, "novs": True},   # '26년 9월 분기부터 따로 공시 — 쌓이기 전엔 비교 탭에 안 낸다 (인포그래픽 클라우드 3사 카드만)
    {"key": "NVDA-DC", "cik": 1045810, "name": "엔비디아 데이터센터", "parent": "NVDA", "parent_name": "엔비디아", "fye": 1,
     "axis": P, "member": re.compile(r":DataCenterMember$")},
]
REV = re.compile(r"<(?:us-gaap:)(RevenueFromContractWithCustomerExcludingAssessedTax|Revenues|OperatingIncomeLoss)\b([^>]*)>\s*([-\d.]+)\s*<")


def contexts(text, t):
    """그 사업 한 줄만 고른 문맥 → {id: (시작, 끝)}
    제품 축이면 사업부문 축이 같이 붙은 건 괜찮다 · 부문 축이면 '연결 항목(사업부문)' 축만 같이 붙어도 된다 · 그 밖의 축은 다른 표"""
    ok_other = ("StatementBusinessSegmentsAxis", "ConsolidationItemsAxis") if t["axis"] == P else ("ConsolidationItemsAxis",)
    out = {}
    for m in re.finditer(r"<(?:xbrli:)?context id=\"([^\"]+)\">(.*?)</(?:xbrli:)?context>", text, re.S):
        cid, body = m.group(1), m.group(2)
        mem = re.findall(r"<xbrldi:explicitMember dimension=\"([^\"]+)\">([^<]+)<", body)
        mine = [v for d, v in mem if d.endswith(t["axis"])]
        other = [(d, v) for d, v in mem if not d.endswith(t["axis"])]
        if len(mine) != 1 or not t["member"].search(mine[0]) or any(not d.endswith(ok_other) for d, _ in other):
            continue
        if any(d.endswith("ConsolidationItemsAxis") and not v.endswith("OperatingSegmentsMember") for d, v in other):
            continue
        s_ = re.search(r"<(?:xbrli:)?startDate>([\d-]+)<", body)
        e = re.search(r"<(?:xbrli:)?endDate>([\d-]+)<", body)
        if s_ and e:
            out[cid] = (s_.group(1), e.group(1))
    return out


def facts(text, ctx):
    """{(시작, 끝): {"rev": 값, "op": 값}} — 백만 달러"""
    got = {}
    for m in REV.finditer(text):
        ref = re.search(r"contextRef=\"([^\"]+)\"", m.group(2))
        if ref and ref.group(1) in ctx:
            got.setdefault(ctx[ref.group(1)], {})["op" if m.group(1) == "OperatingIncomeLoss" else "rev"] = float(m.group(3)) / 1e6
    return got


def fmonth(end):
    """기간이 끝나는 달 (52·53주 결산은 달 초에 끝나기도 한다 — 15일 전이면 앞 달로)"""
    e = date.fromisoformat(end)
    return (e.year, e.month) if e.day >= 15 else ((e.year, e.month - 1) if e.month > 1 else (e.year - 1, 12))


def qlabel(end, fye):
    """회계 분기 — 실적 파일(data/us)과 같은 셈법 (결산 달 fye 뒤 석 달이 1분기)"""
    y, m = fmonth(end)
    k = (m - fye) % 12
    return y + (1 if m > fye else 0), (k // 3 if k else 4)


def fyear(end, fye):
    y, m = fmonth(end)
    return y + (1 if m > fye else 0)


def run(t, dump=False):
    sub = U.get_json(U.SEC_SUBMIT % str(t["cik"]).zfill(10))
    rc = sub["filings"]["recent"]
    per = {}                                                          # (시작, 끝, 항목) → (낸 날, 값)
    n = 0
    for i, f in enumerate(rc["form"]):
        if f not in ("10-Q", "10-K") or rc["reportDate"][i] < "2019-12-31":
            continue
        got = _us_files(t["cik"], rc["accessionNumber"][i])
        if not got:
            print("  XBRL 없음", rc["accessionNumber"][i])
            continue
        n += 1
        for (s_, e), vals in facts(got[0], contexts(got[0], t)).items():
            for k, v in vals.items():
                if (s_, e, k) not in per or per[(s_, e, k)][0] < rc["filingDate"][i]:
                    per[(s_, e, k)] = (rc["filingDate"][i], v)
    q, a = {}, {}                                                     # 항목별
    for (s_, e, k), (_, v) in per.items():
        days = (date.fromisoformat(e) - date.fromisoformat(s_)).days
        if 83 <= days <= 98:
            q.setdefault(k, {})[qlabel(e, t["fye"])] = v
        elif 357 <= days <= 372:
            a.setdefault(k, {})[fyear(e, t["fye"])] = v
    q4made = set()
    for k in list(q):
        for y, v in a.get(k, {}).items():                             # 4분기 = 연간 − 1~3분기
            if (y, 4) not in q[k] and all((y, j) in q[k] for j in (1, 2, 3)):
                q[k][(y, 4)] = v - sum(q[k][(y, j)] for j in (1, 2, 3))
                q4made.add((k, y))
    rq, ra = q.get("rev", {}), a.get("rev", {})
    bad = [x for x, v in rq.items() if v <= 0]
    for k in q:
        for y, v in a.get(k, {}).items():
            if (k, y) not in q4made and all((y, j) in q[k] for j in (1, 2, 3, 4)):
                s4 = sum(q[k][(y, j)] for j in (1, 2, 3, 4))
                if abs(s4 - v) > max(1, abs(v) * 0.005):
                    bad.append((k, y, "합 %.0f ≠ 연간 %.0f" % (s4, v)))
    print("  %s 공시 %d건 · 분기 %d · 연간 %d · 영업이익 분기 %d" % (t["name"], n, len(rq), len(ra), len(q.get("op", {}))))
    if bad or len(rq) < t.get("min_q", 4):
        print("  ! 검산 안 맞음:" if bad else "  ! 분기가 너무 적음", bad or len(rq))
        return False
    qo, ao = q.get("op", {}), a.get("op", {})
    rows = [dict({"y": y, "q": j, "rev": round(v, 1)}, **({"op": round(qo[(y, j)], 1)} if (y, j) in qo else {})) for (y, j), v in sorted(rq.items())]
    ann = [dict({"y": y, "p": y, "rev": round(v, 1)}, **({"op": round(ao[y], 1)} if y in ao else {})) for y, v in sorted(ra.items())]
    for r in rows[-6:]:
        print("   ", r)
    os.makedirs(OUT, exist_ok=True)
    doc = {"name": t["name"], "code": t["key"], "parent": t["parent"], "parent_name": t["parent_name"], "market": "US",
           "currency": "USD", "unit": "백만달러", "seg": True, "fye": t["fye"],
           "src": "SEC 10-Q·10-K %s (4분기 = 연간 − 1~3분기)" % ("사업부문 표" if t["axis"] == S else "매출 세부 표"),
           "updated": date.today().isoformat(), "annual": ann, "quarterly": rows}
    if dump:
        print("@@SEG " + json.dumps(doc, ensure_ascii=False))
    json.dump(doc, open(os.path.join(OUT, t["key"] + ".json"), "w", encoding="utf-8"), ensure_ascii=False)
    return True


def logo(t):
    """logo/seg/{키}.png 가 없으면: 따로 정한 로고를 받아 원형으로, 없으면 모회사 로고를 그대로"""
    path = os.path.join("logo", "seg", t["key"] + ".png")
    if os.path.exists(path):
        return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if not t.get("logo"):
        par = os.path.join("logo", "us", t["parent"] + ".png")
        if os.path.exists(par):
            open(path, "wb").write(open(par, "rb").read())
            print("  로고 (모회사)", path)
        return
    try:
        from make_old_logos import round_logo
        raw = U.get(t["logo"])
        if raw:
            open(path, "wb").write(round_logo(raw))
            print("  로고 저장", path)
    except Exception as e:                                            # noqa: BLE001
        print("  ! 로고", e)


def main():
    ok = []
    only = [a for a in sys.argv[1:] if not a.startswith("--")]
    dump = "--dump" in sys.argv
    tg = [t for t in TARGETS if not only or t["key"] in only]
    if not dump:
        for t in tg:
            logo(t)
    for t in tg:
        try:
            if run(t, dump):
                ok.append(t)
        except Exception as e:                                        # noqa: BLE001
            print("  !", t["key"], e)
    idx = {"updated": date.today().isoformat(),
           "items": [{"s": t["key"], "n": t["name"], "parent": t["parent"], "pn": t["parent_name"]} for t in TARGETS
                     if not t.get("novs") and os.path.exists(os.path.join(OUT, t["key"] + ".json"))]}
    json.dump(idx, open(os.path.join(OUT, "index.json"), "w", encoding="utf-8"), ensure_ascii=False)
    print("끝:", len(ok), "/", len(TARGETS))
    return 0 if ok or "--soft" in sys.argv else 1


if __name__ == "__main__":
    sys.exit(main())
