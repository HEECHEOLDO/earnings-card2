"""비상장(감사보고서) 매출 구분이 빈 회사 — 매출 합계와 같은 숫자가 든 주석 표를 찾아 줄 이름·숫자를 출력만 한다 (저장 안 함)"""
import os, sys, re, json
sys.path.insert(0, os.getcwd())
import collect as C
C.API_KEY = C.get_key()
import flow_audit as FA, collect_audit as A, probe_audit as P
for code in (os.environ.get("CODES") or "").split(","):
    try:
        d = json.load(open("data/flow/%s.json" % code))
        rev = d["rev"] * 1e8
        doc = P.fetch_doc(d["src"])
        if not doc:
            print("##", code, "원문 없음"); continue
        print("##", code, d.get("name"), "rev", d["rev"], flush=True)
        for i, (rows, u, ctx) in enumerate(FA._tables(doc)):
            hit = None
            for r in rows:
                for v in FA._amounts(r)[:4]:
                    if v and abs(v * u - rev) <= rev * 0.005:
                        hit = r[0]; break
                if hit: break
            if not hit or len(rows) < 3 or len(rows) > 40:
                continue
            names = [P.acct(r[0]) for r in rows if r]
            if any(re.search(r"영업이익|당기순이익|자산총계|부채총계", n) for n in names):
                continue
            print("  T%d u=%s ctx=%s" % (i, u, re.sub(r"\s+", " ", ctx)[-90:]))
            for r in rows[:25]:
                am = FA._amounts(r)[:2]
                print("    ", P.acct(r[0])[:30], "|", " ".join(c[:14] for c in r[1:4]), "|", [round(a * u / 1e8, 1) for a in am])
    except Exception as e:
        print("##", code, "오류", e)
