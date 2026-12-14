"""비상장(감사보고서) 매출 구분 새 읽기 시험 — FA.flow 로 다시 읽어 매출 구분만 출력 (저장 안 함)"""
import os, sys, json
sys.path.insert(0, os.getcwd())
import collect as C
C.API_KEY = C.get_key()
import flow_audit as FA
n = ok = 0
for code in (os.environ.get("CODES") or "").split(","):
    n += 1
    try:
        d = FA.flow(code)
        old = json.load(open("data/flow/%s.json" % code))
        if not d:
            print("##", code, old.get("name"), "못 읽음", FA.WHY); continue
        segs = [(k, round(v / 1e8, 1)) for k, v in d.get("segs") or []]
        ok += bool(segs)
        print("##", code, old.get("name"), "rev", round(d["rev"] / 1e8, 1), "옛", old.get("rev"), "|", segs or "없음", flush=True)
    except Exception as e:
        print("##", code, "오류", e)
print("합계", n, "구분 생김", ok)
