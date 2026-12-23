"""데이터 전수 검사 (읽기만) — 숫자끼리 안 맞거나 단위가 튀거나 오래된 것 찾기. python3 tools/data_audit.py [자세히=1]"""
import json, glob, os, sys, collections, datetime
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from data_checks import annual_issues, fiscal_quarters
P = collections.defaultdict(list)
def J(f):
    try: return json.load(open(f, encoding="utf-8"))
    except Exception: return None
today = datetime.date.today()
# 1) 국내 실적
for f in glob.glob("data/[0-9A-Z]*.json"):
    d = J(f)
    if not isinstance(d, dict) or "annual" not in d: continue
    c, n = d.get("code") or os.path.basename(f)[:-5], d.get("name")
    A = {r["p"]: r for r in d.get("annual") or [] if "p" in r}
    Q = collections.defaultdict(dict)
    for r in d.get("quarterly") or []:
        if "y" in r: Q[r["y"]][r["q"]] = r
    issues = annual_issues(d)
    for y, r in A.items():
        rev, op, ni = r.get("rev"), r.get("op"), r.get("ni")
        if rev is not None and rev < 0: P["연간 매출 음수"].append((c, n, y, rev))
        if rev and op is not None and op > rev * 1.01 and rev > 10: P["영업이익 > 매출"].append((c, n, y, rev, op))
        if y in issues:
            total = sum(t["rev"] for t in fiscal_quarters(d, r))
            P["분기 매출 합 ≠ 연간 · " + issues[y]].append((c, n, y, round(total, 1), rev))
        for field in ("dps", "dps_adj", "yield"):
            if (r.get(field) or 0) < 0:
                P["배당 음수 · " + field].append((c, n, y, r[field]))
    ys = sorted(A)
    for a, b in zip(ys, ys[1:]):
        ra, rb = A[a].get("rev"), A[b].get("rev")
        if ra and rb and ra > 50 and (rb / ra > 20 or rb / ra < 0.05): P["연간 매출 20배 넘게 튐(단위?)"].append((c, n, a, ra, b, rb))
    qq = sorted((y, q) for y in Q for q in Q[y])
    for (y1, q1), (y2, q2) in zip(qq, qq[1:]):
        r1, r2 = Q[y1][q1].get("rev"), Q[y2][q2].get("rev")
        if r1 and r2 and r1 > 30 and (r2 / r1 > 30 or r2 / r1 < 0.03): P["분기 매출 30배 넘게 튐"].append((c, n, "%d.%dQ" % (y1, q1), r1, "%d.%dQ" % (y2, q2), r2))
    if qq and qq[-1][0] < today.year - 1 and "스팩" not in (n or ""): P["분기 실적 1년 넘게 멈춤"].append((c, n, qq[-1]))
# 2) 비상장
for f in glob.glob("data/unlisted/[0-9]*.json"):
    d = J(f)
    if not isinstance(d, dict): continue
    a = d.get("annual") or []
    if a and a[-1].get("p", 0) < today.year - 2: P["비상장 실적 2년 넘게 멈춤"].append((d.get("code"), d.get("name"), a[-1].get("p")))
    for r in a:
        if r.get("rev") == 0: P["비상장 매출 0"].append((d.get("code"), d.get("name"), r.get("p")))
        if r.get("rev") and r.get("op") is not None and r["op"] > r["rev"] * 1.01 and r["rev"] > 10: P["비상장 영업이익 > 매출"].append((d.get("code"), d.get("name"), r.get("p"), r["rev"], r["op"]))
# 3) 비교 탭 묶음 회사의 데이터가 있는지·오래됐는지
import re
vs = open("vs.html", encoding="utf-8").read()
for kind, code in re.findall(r"\{ (k|u|us):'([0-9A-Z.\-]+)'", vs):
    p = {"k": "data/%s.json", "u": "data/unlisted/%s.json", "us": "data/us/%s.json"}[kind] % code
    d = J(p)
    if not d: P["비교 카드 회사 데이터 없음"].append((kind, code)); continue
    a = d.get("annual") or []
    last = max([r.get("p", 0) for r in a] or [0])
    if kind != "us" and last and last < today.year - 1: P["비교 카드 회사 실적 오래됨"].append((kind, code, d.get("name"), last))
for k, v in sorted(P.items(), key=lambda x: -len(x[1])):
    print("■ %s — %d건" % (k, len(v)))
    for x in v[: (40 if len(sys.argv) > 1 else 6)]: print("   ", x)
