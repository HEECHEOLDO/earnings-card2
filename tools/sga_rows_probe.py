"""돈의 흐름 — 판관비 주석 표의 줄 이름을 원문 그대로 출력 (출력만, 저장 안 함). CODES=001800,…"""
import json, os, re, sys
sys.argv = ['x']
sys.path.insert(0, os.getcwd())
import collect as C
import flow_audit as FA
import probe_audit as P
C.API_KEY = C.get_key()
for code in (os.environ.get("CODES") or "").split(","):
    d = json.load(open(os.path.join("data", "flow", code + ".json"), encoding="utf-8"))
    print("=" * 80); print(code, d.get("name"), "sga", d.get("sga"), flush=True)
    doc = P.fetch_doc(d.get("src"))
    if not doc:
        print("  원문 없음"); continue
    for i, (rows, u, ctx) in enumerate(FA._tables(doc)):
        if not re.search(r"판매비와\s*관리비|영업비용", re.sub(r"\s+", " ", ctx)[-120:]):
            continue
        if len(rows) < 4:
            continue
        print("  [%d] 단위%s" % (i, u))
        for r in rows[:24]:
            print("     ", repr(r[0])[:60], "→", repr(P.acct(r[0]))[:40], "|", [x for x in r[1:5]])

# 같은 규칙으로 _breakdown 을 돌려 본다 (collect_flow.doc_fallback 과 같은 정규식)
SGA_H = re.compile(r"^(판매비와관리비|판매비와일반관리비|판매관리비)(합계|계)?$")
BAD = re.compile(r"조정|증\s*\(?감|증가|감소|평가|처분|채무|채권|자산(?!\S*상각)|부채|현금|손상차손|외화|이자|배당|법인세|지분|파생|환산|환차|투자|차입|매출액|매출원가")
DROP = re.compile(FA.SGA_DROP.pattern + "|" + BAD.pattern)
for code in (os.environ.get("CODES") or "").split(","):
    d = json.load(open(os.path.join("data", "flow", code + ".json"), encoding="utf-8"))
    doc = P.fetch_doc(d.get("src")); tabs = FA._tables(doc) if doc else []
    t = d["sga"] * 1e8
    for rows, u, ctx in tabs:
        for col in (0, 1, 2, 3):
            its = []
            for r in rows:
                if not r: continue
                n = P.acct(r[0]); am = FA._amounts(r) if col else None
                v = P.first_amount(r) if not col else (am[col] if len(am) > col else None)
                if v is None or not n or FA.TOTAL_RX.match(n) or SGA_H.search(n) or DROP.search(n): continue
                its.append((n, v * u))
            s = sum(x for _, x in its if x > 0)
            if its and abs(s - t) <= t * 0.15 and len(its) >= 4:
                print(code, "col", col, "합 %.1f / 목표 %.1f" % (s / 1e8, d["sga"]), [(n, round(x / 1e8, 1)) for n, x in its][:14])
