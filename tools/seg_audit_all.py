"""돈의 흐름 — 매출 구분이 숨겨진(비중)·없는 국내 카드 전체를 원문으로 다시 보고 어떤 표가 맞는지 분류만 한다 (저장 안 함)
CODES=… 또는 CODES=ALL (seg_note 에 '비중'이 있거나 segs 가 없는 KR 카드)"""
import json, os, sys, glob, collections
sys.argv = ['x']
sys.path.insert(0, os.getcwd())
import collect as C
C.API_KEY = C.get_key()
import collect_flow as F, flow_audit as FA, probe_audit as P
codes = (os.environ.get("CODES") or "").split(",")
if codes == ["ALL"]:
    codes = []
    for f in sorted(glob.glob("data/flow/*.json")):
        try: d = json.load(open(f, encoding="utf-8"))
        except Exception: continue
        if isinstance(d, dict) and d.get("market") == "KR" and d.get("src") and ("비중" in (d.get("seg_note") or "") or not d.get("segs")):
            codes.append(os.path.basename(f)[:-5])
cnt = collections.Counter()
for code in codes:
    try:
        d = json.load(open("data/flow/%s.json" % code, encoding="utf-8"))
        doc = P.fetch_doc(d["src"]); tabs = FA._tables(doc) if doc else []
        rev, cum = (d.get("rev") or 0) * 1e8, (d.get("cum_rev") or 0) * 1e8
        res = []
        for lab, t in (("분기", rev), ("누적", cum)):
            if not t: continue
            a = F.seg_pick(tabs, t); b = FA.note_segs(tabs, t)
            if a and F.seg_ok(a): res.append(lab + "표:" + "/".join(list(a[0])[:4]))
            if b: res.append(lab + "주석:" + "/".join(n for n, _ in b[:4]))
        key = "분기 있음" if any(r.startswith("분기") for r in res) else "누적만" if res else "없음"
        cnt[key] += 1
        print("##", code, d.get("name"), "|", key, "|", " ; ".join(res)[:200], flush=True)
    except Exception as e:
        cnt["오류"] += 1; print("##", code, "오류", str(e)[:80], flush=True)
print("== 요약", dict(cnt))
