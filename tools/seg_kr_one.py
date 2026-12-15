"""상장사 한 곳의 이번 분기 보고서 원문에서 매출 구분 읽기를 단계별로 출력만 한다 (저장 안 함)"""
import os, sys, json
sys.path.insert(0, os.getcwd())
import collect as C
C.API_KEY = C.get_key()
import collect_flow as F, flow_audit as FA, probe_audit as P
for code in (os.environ.get("CODES") or "").split(","):
    d = json.load(open("data/flow/%s.json" % code))
    doc = P.fetch_doc(d["src"]); tabs = FA._tables(doc) if doc else []
    rev, cum = d["rev"] * 1e8, (d.get("cum_rev") or 0) * 1e8
    print("##", code, d["name"], "rev", d["rev"], "cum", d.get("cum_rev"), "표", len(tabs))
    for lab, t in (("분기", rev), ("누적", cum)):
        if not t: continue
        print(" [%s] seg_table" % lab, F.seg_table(tabs, t))
        print(" [%s] seg_table2" % lab, F.seg_table2(tabs, t))
        print(" [%s] note_segs" % lab, FA.note_segs(tabs, t))
