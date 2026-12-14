"""한 회사 감사보고서 원문에서 매출·수익이 들어간 표와 글을 출력만 한다"""
import os, sys, re, json
sys.path.insert(0, os.getcwd())
import collect as C
C.API_KEY = C.get_key()
import flow_audit as FA, probe_audit as P
for code in (os.environ.get("CODES") or "").split(","):
    d = json.load(open("data/flow/%s.json" % code))
    doc = P.fetch_doc(d["src"])
    print("##", code, d.get("name"), d["rev"], len(doc or ""))
    for i, (rows, u, ctx) in enumerate(FA._tables(doc or "")):
        flat = " ".join(" ".join(r) for r in rows)
        if re.search(r"매출|수익|수입", flat + ctx[-120:]):
            print(" T%d u=%s ctx=%s" % (i, u, re.sub(r"\s+", " ", ctx)[-120:]))
            for r in rows[:14]:
                print("    ", " | ".join(c[:18] for c in r[:5]))
    txt = re.sub(r"<[^>]+>", " ", doc or "")
    for m in re.finditer(r"(광고|수익|매출)[^。]{0,200}", txt):
        if re.search(r"광고수익|매출.*구성|수익.*구분|주요.*수익", m.group(0)):
            print("  글:", re.sub(r"\s+", " ", m.group(0))[:200])
