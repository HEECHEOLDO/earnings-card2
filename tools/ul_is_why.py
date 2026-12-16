"""돈의 흐름 카드가 안 만들어진 비상장 회사 — 고른 감사보고서와 손익계산서 후보 표를 출력만 한다 (저장 안 함)"""
import os, sys, re
from datetime import date
sys.path.insert(0, os.getcwd())
import collect as C
C.API_KEY = C.get_key()
import flow_audit as FA, collect_audit as A, probe_audit as P

for code in (os.environ.get("CODES") or "").split(","):
    if not code:
        continue
    try:
        by = A.list_reports([code], date.today().year - 3)
        print("##", code, "보고서", {k: [(r["report_nm"], r["rcept_no"], r.get("_kind")) for r in v] for k, v in sorted(by.items())} if by else "없음", flush=True)
        if not by:
            continue
        per = sorted(by)[-1]
        want = any("연결" in r["report_nm"] or r["_kind"] == "A" for r in by[per])
        r = A.choose(by[per], want)
        doc = P.fetch_doc(r["rcept_no"])
        print("   고른 것", r["report_nm"], r["rcept_no"], "원문", len(doc or ""))
        if not doc:
            continue
        tabs = list(re.finditer(r"<TABLE[^>]*>(.*?)</TABLE>", doc, re.S | re.I))
        shown = 0
        for i, m in enumerate(tabs):
            rows = P.rows_of(m.group(1))
            flat = " ".join(" ".join(x) for x in rows)
            if not re.search(r"매출|영업수익|수익", flat) or not re.search(r"당기순|영업이익|영업손실|영업손익", flat):
                continue
            shown += 1
            if shown > 3:
                break
            print("   T%d rev=%s op=%s ni=%s" % (i, A.pick2(rows, P.REV, False), A.pick2(rows, P.OP, True), A.pick2(rows, P.NI, True)))
            for x in rows[:40]:
                print("      ", " | ".join(c[:20] for c in x[:5]))
            for x in rows[40:]:
                if re.search(r"순이익|순손실|법인세|순손익", " ".join(x)):
                    print("     *", repr(x[:5]))
        if not shown:
            print("   손익 표 후보 없음 — 표 수", len(tabs))
    except Exception as e:
        print("##", code, "오류", repr(e))
