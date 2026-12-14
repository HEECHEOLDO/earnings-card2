"""감사보고서 손익계산서 표 전체와 '영업외' 관련 주석 표를 출력만 한다"""
import os, sys, re, json
sys.path.insert(0, os.getcwd())
import collect as C
C.API_KEY = C.get_key()
import flow_audit as FA, probe_audit as P
for code in (os.environ.get("CODES") or "").split(","):
    d = json.load(open("data/flow/%s.json" % code))
    doc = P.fetch_doc(d["src"])
    print("##", code, d.get("name"))
    for i, (rows, u, ctx) in enumerate(FA._tables(doc or "")):
        flat = " ".join(" ".join(r) for r in rows)
        if re.search(r"당기순|금융수익|기타수익|영업외수익|중단영업", flat) and re.search(r"이익|수익", flat) and len(rows) < 45:
            print(" T%d u=%s ctx=%s" % (i, u, re.sub(r"\s+", " ", ctx)[-100:]))
            for r in rows:
                print("    ", " | ".join(c[:22] for c in r[:5]))
