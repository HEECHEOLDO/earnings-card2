#!/usr/bin/env python3
"""돈의 흐름 전체 검산 — data/flow/*.json 분기·누적 숫자가 서로 맞는지
  매출총이익 = 매출 − 매출원가 · 영업이익 = 매출총이익 − 판관비 · 순이익 = 세전 − 법인세(누적)
  매출 구분 합 ≈ 매출 · 비용 구분 합 ≈ 판관비 · DART API 값(xcheck)과 같은지 · 누적 ≥ 분기, 기간 끝이 같은지
  python3 tools/flow_verify.py [--list 분류]   → 분류별 개수, --list 면 그 분류 회사들"""
import glob
import json
import sys
from collections import defaultdict

bad = defaultdict(list)


def tol(rev):
    return max(0.6, abs(rev or 0) * 0.005)


def chk(code, nm, d, tag):
    rev, cogs, gross, sga, op, ni = (d.get(k) for k in ("rev", "cogs", "gross", "sga", "op", "ni"))
    t = tol(rev)
    if rev is None or rev <= 0:
        bad[tag + " 매출 없음/0 이하"].append((code, nm, rev))
        return
    if cogs is not None and gross is not None and abs(rev - cogs - gross) > t:
        bad[tag + " 매출총이익≠매출−원가"].append((code, nm, rev, cogs, gross))
    if cogs is not None and cogs < 0:
        bad[tag + " 원가 음수"].append((code, nm, cogs))
    if gross is not None and sga is not None and op is not None and abs(gross - sga - op) > t:
        bad[tag + " 영업이익≠총이익−판관비"].append((code, nm, gross, sga, op, round(gross - sga - op, 1)))
    if sga is not None and sga < 0:
        bad[tag + " 판관비 음수"].append((code, nm, sga))
    if d.get("pretax") is not None and d.get("tax") is not None and ni is not None and abs(d["pretax"] - d["tax"] - ni) > t:
        bad[tag + " 순이익≠세전−법인세"].append((code, nm, d["pretax"], d["tax"], ni))
    segs = d.get("segs") if tag == "분기" else d.get("segs")
    if isinstance(segs, str):
        try:
            segs = json.loads(segs.replace("'", '"'))
        except Exception:                                    # noqa: BLE001
            segs = None
    if segs:
        s = sum(v for _, v in segs)
        if any(v < 0 for _, v in segs):
            bad[tag + " 매출 구분에 음수"].append((code, nm, segs))
        if s < rev - max(t, rev * 0.02):
            bad[tag + " 매출 구분 합 < 매출 (빠짐)"].append((code, nm, rev, round(s, 1), round(s / rev * 100, 1)))
        elif s > rev * 1.6:
            bad[tag + " 매출 구분 합이 매출의 1.6배 넘음"].append((code, nm, rev, round(s, 1)))
    return segs


def main():
    n = 0
    for f in sorted(glob.glob("data/flow/*.json")):
        if "/_" in f or f.endswith("index.json"):
            continue
        try:
            d = json.load(open(f, encoding="utf-8"))
        except Exception:                                    # noqa: BLE001
            bad["파일 읽기 실패"].append((f,))
            continue
        n += 1
        code, nm = d.get("code"), d.get("name")
        chk(code, nm, d, "분기")
        items, sga = d.get("items"), d.get("sga")
        if items and sga:
            s = sum(v for _, v in items)
            if abs(s - sga) > max(tol(d["rev"]), sga * 0.01):
                bad["분기 비용 구분 합≠판관비"].append((code, nm, sga, round(s, 1)))
        x = d.get("xcheck") or {}
        for k in ("rev", "op", "ni"):
            if x.get(k) is not None and d.get(k) is not None and abs(x[k] - d[k]) > max(0.6, abs(x[k]) * 0.005):
                bad["분기 DART API 값과 다름(%s)" % k].append((code, nm, d[k], x[k]))
        c = d.get("cum")
        if c and d.get("cum_ok"):
            chk(code, nm, c, "누적")
            if d.get("cum_rev") is not None and abs(d["cum_rev"] - c.get("rev", 0)) > 0.6:
                bad["누적 cum_rev≠cum.rev"].append((code, nm, d["cum_rev"], c.get("rev")))
            if c.get("end") and d.get("end") and c["end"] != d["end"]:
                bad["누적 끝 날짜≠분기 끝"].append((code, nm, c["end"], d["end"]))
            if c.get("rev") and d.get("rev") and c["rev"] < d["rev"] - 0.6:
                bad["누적 매출 < 분기 매출"].append((code, nm, c["rev"], d["rev"]))
            if c.get("start", "")[:4] == d.get("start", "")[:4] and c.get("start") == d.get("start") and abs(c["rev"] - d["rev"]) > 0.6:
                bad["1분기인데 누적≠분기"].append((code, nm, c["rev"], d["rev"]))
    only = sys.argv[sys.argv.index("--list") + 1] if "--list" in sys.argv else None
    print("회사 %d곳" % n)
    for k in sorted(bad, key=lambda k: -len(bad[k])):
        print("  %-34s %d" % (k, len(bad[k])))
        if only and only in k:
            for r in bad[k][:80]:
                print("      ", r)


if __name__ == "__main__":
    main()
