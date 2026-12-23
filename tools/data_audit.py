"""데이터 전수 검사 (읽기만) — 숫자끼리 안 맞거나 단위가 튀거나 오래된 것 찾기. python3 tools/data_audit.py [자세히=1]"""
import json, glob, os, sys, collections, datetime, calendar
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from data_checks import annual_issues, fiscal_quarters
P = collections.defaultdict(list)
def J(f):
    try:
        return json.loads(Path(f).read_text(encoding="utf-8"))
    except (OSError, ValueError) as e:
        P["파일 읽기 실패"].append((str(f), type(e).__name__))
        return None
today = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9))).date()
def stale(year, month, years, asof=today):
    target = year + years
    return datetime.date(target, month, calendar.monthrange(target, month)[1]) < asof

def multiple(a, b, limit):
    return bool(a and b and min(a, b) > 0 and max(a, b) > limit * min(a, b))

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
        if ra and ra > 50 and multiple(ra, rb, 20):
            label = "연간 매출 20배 초과" if b == a + 1 else "연간 매출 비교 기간 공백"
            P[label].append((c, n, a, ra, b, rb))
    qq = sorted((y, q) for y in Q for q in Q[y])
    for (y1, q1), (y2, q2) in zip(qq, qq[1:]):
        r1, r2 = Q[y1][q1].get("rev"), Q[y2][q2].get("rev")
        if r1 and r1 > 30 and multiple(r1, r2, 30):
            label = "분기 매출 30배 초과" if 4 * (y2 - y1) + q2 - q1 == 1 else "분기 매출 비교 기간 공백"
            P[label].append((c, n, "%d.%dQ" % (y1, q1), r1, "%d.%dQ" % (y2, q2), r2))
    if qq and stale(qq[-1][0], qq[-1][1] * 3, 1):
        label = "기업인수목적회사 분기 경과" if any(k in (n or "") for k in ("스팩", "기업인수목적")) else "마지막 분기말 1년 경과"
        P[label].append((c, n, qq[-1]))
# 2) 비상장
for f in glob.glob("data/unlisted/[0-9]*.json"):
    d = J(f)
    if not isinstance(d, dict): continue
    a = d.get("annual") or []
    if a and stale(max(r["p"] for r in a), d.get("fy_end") or 12, 2):
        P["비상장 결산일 2년 경과"].append((d.get("code"), d.get("name"), max(r["p"] for r in a)))
    for r in a:
        if r.get("rev") is None: P["비상장 매출 공란"].append((d.get("code"), d.get("name"), r.get("p")))
        if r.get("rev") == 0: P["비상장 매출 0"].append((d.get("code"), d.get("name"), r.get("p")))
        if r.get("rev") and r.get("op") is not None and r["op"] > r["rev"] * 1.01 and r["rev"] > 10: P["비상장 영업이익 > 매출"].append((d.get("code"), d.get("name"), r.get("p"), r["rev"], r["op"]))
# 3) 비교 탭 묶음 회사의 데이터가 있는지·오래됐는지
import re
vs = Path("vs.html").read_text(encoding="utf-8")
for kind, code in re.findall(r"\{ (k|u|us):'([0-9A-Z.\-]+)'", vs):
    p = {"k": "data/%s.json", "u": "data/unlisted/%s.json", "us": "data/us/%s.json"}[kind] % code
    d = J(p)
    if not d: P["비교 카드 회사 데이터 없음"].append((kind, code)); continue
    a = d.get("annual") or []
    last = max([r.get("p", 0) for r in a] or [0])
    if kind != "us" and last and stale(last, d.get("fy_end") or 12, 2): P["비교 카드 회사 실적 오래됨"].append((kind, code, d.get("name"), last))
if __name__ == "__main__":
    for rows in P.values():
        rows.sort(key=str)
    ordered = sorted(P.items(), key=lambda x: (-len(x[1]), x[0]))
    if "--json" in sys.argv:
        print(json.dumps({"asof": today.isoformat(), "review": dict(ordered)}, ensure_ascii=False, indent=2))
    elif "--report" in sys.argv:
        print(f"# 실적 검토 목록 · {today}\n")
        print("원자료 확인을 위한 후보입니다. 건수는 중복될 수 있습니다. 금액 단위는 억원입니다.\n")
        print("기간 경과는 마지막 결산일 기준입니다. 매출 배수 비교는 직전 매출이 연간 50억원, 분기 30억원을 초과한 양수 구간만 대상으로 합니다.\n")
        for k, v in ordered:
            print(f"- {k} · {len(v)}건")
        for k, v in ordered:
            print(f"\n## {k}\n")
            for row in v:
                print("- " + " · ".join(str(x).replace("<", "&lt;").replace(">", "&gt;") for x in row))
    else:
        for k, v in ordered:
            print("■ %s — %d건" % (k, len(v)))
            for x in v[:len(v) if len(sys.argv)>1 else 6]:
                print("   ", x)
