"""분기 부문 매출 = 이번 누적(1~9월) − 앞 보고서 누적(1~6월) — 시험만 (저장 안 함)

돈의 흐름 카드에 누적 부문만 있고 분기 부문이 없는 회사(엘리스 등)를 대상으로,
앞 정기보고서 원문에서 같은 이름의 누적 매출 표를 찾아 뺀다.
검산: 이름이 모두 같고 · 모든 분기 값이 0 이상 · 분기 부문 합이 분기 매출(공시)과 1% 안에서 같아야 싣는다.
결과는 'QSEG {json}' 한 줄씩 찍는다.
"""
import json
import os
import re
import sys

sys.argv = ['x']
sys.path.insert(0, os.getcwd())
import collect as C                                  # noqa: E402
import collect_flow as F                             # noqa: E402
import flow_audit as FA                              # noqa: E402
import flow_cum as FC                                # noqa: E402
import probe_audit as P                              # noqa: E402

C.API_KEY = C.get_key()
cmap = C.load_corp_map()
REV_H = re.compile(r"^(매출액|영업수익|수익|매출)(합계|계)?$")


def prev_report(corp, d):
    """이번 보고서(d['src']) 바로 앞 누적 보고서 — 3분기면 반기, 반기면 1분기"""
    res = C.api_get("list.json", {"corp_code": corp, "bgn_de": "%s0101" % d["start"][:4], "pblntf_ty": "A", "page_count": 40}) or {}
    rows = res.get("list") or []
    cur = next((r for r in rows if r["rcept_no"] == d["src"]), None)
    if not cur:
        return None, None, "이번 보고서 못 찾음"
    nm = cur["report_nm"]
    want = ".06" if ".09" in nm else ".03" if ".06" in nm else None
    yr = re.search(r"\((\d{4})\.", nm)
    if not want or not yr:
        return None, None, "1분기·사업보고서는 뺄 앞 누적이 없음"
    pv = next((r for r in rows if r["rcept_dt"] < cur["rcept_dt"] and "(%s%s" % (yr.group(1), want) in r["report_nm"]), None)
    if not pv:
        return None, None, "앞 정기보고서 없음 (새로 상장)"
    return pv, ("11012" if want == ".06" else "11013"), ""


def prev_cum_rev(corp, year, rc):
    """앞 보고서의 누적 매출 (주요계정 API · 연결 우선) → 원"""
    for fs in ("CFS", "OFS"):
        res = C.api_get("fnlttSinglAcntAll.json", {"corp_code": corp, "bsns_year": year, "reprt_code": rc, "fs_div": fs}) or {}
        for r in res.get("list") or []:
            if r.get("sj_div") in ("IS", "CIS") and re.sub(r"\s+", "", r.get("account_nm", "")) in ("매출액", "영업수익", "수익(매출액)", "매출", "수익"):
                v = r.get("thstrm_add_amount") or r.get("thstrm_amount")
                try:
                    return float(str(v).replace(",", ""))
                except ValueError:
                    pass
    return None


def segs_in(tabs, tgt):
    """원문 표 중 합계 줄이 tgt(원)와 맞는 매출 표 → {이름: 원} (flow_cum.cum_segs_doc 과 같은 읽기)"""
    tol = 0.051e8
    for tab in tabs:
        rows, tu, _ = tab
        if len(rows) < 4:
            continue
        tots = set()
        for r in rows[1:]:
            if not r or not any(F.SEG2_TOT.match(re.sub(r"\s+", "", x)) or F.SEGT_TOT.match(re.sub(r"\s+", "", x)) for x in r[:3]):
                continue
            for x in r[1:]:
                v = P.num(re.sub(r"\(\s*-?[\d.,]+\s*%\s*\)$", "", (x or "").strip()))
                if v and abs(v * tu - tgt) <= tol + tu:
                    tots.add(v * tu)
        for t in tots:
            g = F.seg_pick([tab], t)
            if g and sum(1 for x in g[0].values() if x >= abs(t) * 0.01) >= 2:
                return g[0]
    cand = set()
    for rows, tu, _ in tabs:
        for r in rows:
            for x in r or []:
                v = P.num(x) if x and len(x) < 40 else None
                if v and abs(v * tu - tgt) <= tol + tu:
                    cand.add(v * tu)
    for t in sorted(cand)[:4]:
        rv = FA._breakdown(tabs, t, REV_H, FA.REV_KEEP, FA.REV_DROP)
        sg = FA._segments([x for x in rv if not FA.REV_DROP.search(x[0])], t) if rv else []
        if sg and sum(1 for _, x in sg if x >= abs(t) * 0.01) >= 2:
            return dict(sg)
    return None


def one(code):
    d = json.load(open(os.path.join("data", "flow", code + ".json"), encoding="utf-8"))
    cs = d.get("cum_segs") or (d.get("cum") or {}).get("segs")
    out = {"code": code, "name": d.get("name")}
    if d.get("segs") or not cs:
        return dict(out, ok=False, why="대상 아님")
    info = cmap.get(code)
    if not info:
        return dict(out, ok=False, why="코드 없음")
    pv, rc, why = prev_report(info["corp_code"], d)
    if not pv:
        return dict(out, ok=False, why=why)
    prev = prev_cum_rev(info["corp_code"], d["start"][:4], rc)
    if not prev:
        return dict(out, ok=False, why="앞 누적 매출 못 읽음")
    doc = P.fetch_doc(pv["rcept_no"])
    tabs = FA._tables(doc) if doc else []
    got = segs_in(tabs, prev) if tabs else None
    if not got:
        return dict(out, ok=False, why="앞 보고서에 맞는 매출 표 없음", prev=round(prev / 1e8, 1))
    pc = {FC.seg_clean(k): v / 1e8 for k, v in got.items() if v > 0}
    now = dict(cs)
    if set(pc) != set(now):
        return dict(out, ok=False, why="부문 이름이 다름", now=sorted(now), prev=sorted(pc))
    q = [[k, round(now[k] - pc[k], 1)] for k in now]
    if any(v < -0.05 for _, v in q):
        return dict(out, ok=False, why="빼니 음수", q=q)
    s = sum(v for _, v in q)
    if abs(s - d["rev"]) > max(0.01 * d["rev"], 0.2):
        return dict(out, ok=False, why="분기 합이 분기 매출과 다름 %.1f vs %.1f" % (s, d["rev"]), q=q)
    return dict(out, ok=True, q=sorted(q, key=lambda t: -t[1]), rev=d["rev"], sum=round(s, 1), prev_report=pv["report_nm"])


codes = os.environ.get("CODES") or ""
if codes.startswith("auto"):
    idx = json.load(open("data/flow/index.json", encoding="utf-8"))["items"]
    pick = []
    for c, v in idx.items():
        if v.get("m") != "KR":
            continue
        dd = json.load(open(os.path.join("data", "flow", c + ".json"), encoding="utf-8"))
        if not dd.get("segs") and (dd.get("cum_segs") or (dd.get("cum") or {}).get("segs")):
            pick.append(c)
    codes = ",".join(pick)
for code in [c for c in codes.split(",") if c]:
    try:
        r = one(code)
    except Exception as e:                            # noqa: BLE001
        r = {"code": code, "ok": False, "why": "오류 %s" % e}
    print("QSEG", json.dumps(r, ensure_ascii=False), flush=True)
print("DART 호출", C._call_count)
