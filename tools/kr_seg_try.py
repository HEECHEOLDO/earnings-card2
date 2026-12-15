"""분기보고서 카드(XBRL 길)의 매출 구분 시험 — kr_xbrl 을 그대로 돌려 매출·매출 구분만 출력 (저장 안 함)
CODES: 상장 종목코드(6자리) 또는 비상장 DART 회사코드(8자리)"""
import os, sys, json
sys.path.insert(0, os.getcwd())
import collect as C
C.API_KEY = C.get_key()
import collect_flow as F
cm = C.load_corp_map()
n = ok = 0
for code in (os.environ.get("CODES") or "").split(","):
    if not code:
        continue
    n += 1
    corp = code if len(code) == 8 else (cm.get(code) or {}).get("corp_code")
    try:
        old = json.load(open("data/flow/%s.json" % code)) if os.path.exists("data/flow/%s.json" % code) else {}
        v = F.kr_xbrl(corp, None)
        if not isinstance(v, dict):
            print("##", code, old.get("name"), "못 읽음", F.FX.WHY); continue
        sg = [(k, round(x / 1e8, 1)) for k, x in v.get("segs") or []]
        ok += len(sg) >= 2
        print("##", code, old.get("name"), v.get("report"), "rev", round(v["rev"] / 1e8, 1), "옛", old.get("rev"), "|", v.get("seg_from"), sg or "없음", flush=True)
    except Exception as e:
        print("##", code, "오류", repr(e)[:150])
print("합계", n, "구분 있음", ok)
