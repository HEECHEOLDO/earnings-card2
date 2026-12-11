"""돈의 흐름 — 매출 구분·영업비용 세부가 비어 있는 회사의 보고서 원문 표 살펴보기 (출력만, 저장 안 함)
CODES=01585225,01250666 … (data/flow/<code>.json 의 src 접수번호 원문을 연다)"""
import json, os, re, sys
sys.argv = ['x']
sys.path.insert(0, os.getcwd())
import collect as C
import flow_audit as FA
import probe_audit as P

C.API_KEY = C.get_key()
KEY = re.compile(r"영업비용|비용의\s*성격|성격별|판매비와\s*관리비|판매비와관리비|수익의\s*분해|매출의\s*구성|영업수익|고객과의\s*계약|부문")
for code in (os.environ.get("CODES") or "01585225,01250666").split(","):
    d = json.load(open(os.path.join("data", "flow", code + ".json"), encoding="utf-8"))
    print("=" * 100)
    print(code, d.get("name"), d.get("report"), "src", d.get("src"), "rev", d.get("rev"), "cogs", d.get("cogs"),
          "sga", d.get("sga"), "op", d.get("op"), "segs", len(d.get("segs") or []), "items", len(d.get("items") or []), flush=True)
    doc = P.fetch_doc(d.get("src"))
    if not doc:
        print("  원문 없음"); continue
    tabs = FA._tables(doc)
    print("  표", len(tabs))
    for i, (rows, u, ctx) in enumerate(tabs):
        c = re.sub(r"\s+", " ", ctx)[-140:]
        head = " / ".join(P.acct(r[0]) for r in rows[:14] if r)
        if not (KEY.search(c) or KEY.search(head)):
            continue
        amts = [(P.acct(r[0]), P.first_amount(r)) for r in rows if r]
        amts = [(n, v * u / 1e8) for n, v in amts if v is not None and n]
        print("  [%d] 단위%s | 앞글: %s" % (i, u, c))
        print("      " + " | ".join("%s %.1f" % (n[:14], v) for n, v in amts[:30]))
