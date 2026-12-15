"""비상장 FA.flow 를 그대로 돌려 결과만 출력 (저장 안 함) — 흐름 카드가 없던 회사 시험"""
import os, sys
sys.path.insert(0, os.getcwd())
import collect as C
C.API_KEY = C.get_key()
import flow_audit as FA
for code in (os.environ.get("CODES") or "").split(","):
    if not code:
        continue
    try:
        d = FA.flow(code)
        if not d:
            print("##", code, "못 읽음", FA.WHY); continue
        print("##", code, d["report"], d["src"], {k: (round(d[k] / 1e8, 1) if isinstance(d.get(k), (int, float)) else d.get(k)) for k in ("rev", "cogs", "gross", "sga", "op", "tax", "ni")},
              "segs", [(k, round(v / 1e8, 1)) for k, v in d.get("segs") or []], "items", len(d.get("items") or []), flush=True)
    except Exception as e:
        print("##", code, "오류", repr(e))
