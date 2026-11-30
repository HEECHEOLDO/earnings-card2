# 시험용 — 매출 구조가 없거나 어림(비중)인 국내 카드의 보고서 원문을 내려받아 artifact 로 (이번 보고서 + 바로 앞 보고서)
#   CODES 가 'auto:N' 이면 매출 구조가 없거나 비중 어림인 회사 중 N곳을 고른다
import os, sys, re, json, gzip, time
T0 = time.time()
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import collect as C
C.API_KEY = C.get_key()
import probe_audit as P
cm = C.load_corp_map()
codes = (os.environ.get("CODES") or "auto:60").split(",")
if codes[0].startswith("auto:"):
    _p = codes[0].split(":")      # auto:N 또는 auto:N:시작
    n, off = int(_p[1]), int(_p[2] if len(_p) > 2 else os.environ.get("OFF") or 0)
    idx = json.load(open("data/flow/index.json", encoding="utf-8"))["items"]
    pick = []
    for k, v in sorted(idx.items()):
        if v.get("m") != "KR":
            continue
        j = json.load(open("data/flow/%s.json" % k, encoding="utf-8"))
        if len(j.get("segs") or []) < 2 or "비중" in (j.get("seg_note") or ""):
            pick.append(k)
    codes = pick[off:off + n]
os.makedirs("out", exist_ok=True)
for code in codes:
    if time.time() - T0 > 95 * 60:      # 시간 한도 — 받은 데까지 저장
        print("시간 한도로 멈춤"); break
    try:
        j = json.load(open("data/flow/%s.json" % code, encoding="utf-8"))
        corp = cm[code]["corp_code"]
        res = C.api_get("list.json", {"corp_code": corp, "bgn_de": "20250101", "pblntf_ty": "A", "page_count": 40})
        rows = sorted([r for r in res.get("list") or [] if re.search("분기보고서|사업보고서|반기보고서", r["report_nm"])], key=lambda r: r["rcept_dt"], reverse=True)
        r0 = next((r for r in rows if r["rcept_no"] == j.get("src")), rows[0] if rows else None)
        if not r0:
            continue
        nm = r0["report_nm"]
        want = ".06" if ".09" in nm else ".03" if ".06" in nm else None
        yr = re.search(r"\((\d{4})\.", nm)
        pv = next((r for r in rows if want and yr and r["rcept_dt"] < r0["rcept_dt"] and "(%s%s" % (yr.group(1), want) in r["report_nm"]), None)
        meta = {k: j.get(k) for k in ("name", "rev", "cum_rev", "cum_lab", "report", "src", "segs", "seg_note", "seg_err", "doc_err", "unit")}
        meta["r0"], meta["pv"] = r0, pv
        for tag, r in (("cur", r0), ("prev", pv)):
            if not r:
                continue
            doc = P.fetch_doc(r["rcept_no"])
            if doc:
                with gzip.open("out/%s_%s.html.gz" % (code, tag), "wt", encoding="utf-8") as f:
                    f.write(doc)
        json.dump(meta, open("out/%s.json" % code, "w", encoding="utf-8"), ensure_ascii=False)
        print("ok", code, j.get("name"), nm, "prev" if pv else "")
    except Exception as e:  # noqa: BLE001
        print("fail", code, e)
