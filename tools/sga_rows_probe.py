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
