"""무상증자·액면분할 확인 → data/splits.json (2026-12)
배당성향으로 역산한 주식 수만으로는 흔들려서 놓치거나 잘못 잡는 해가 있다 (네오팜 2024 1:1 무상증자).
후보 해만 DART 원문 두 가지로 확인한다:
  ① 주당순이익(EPS): 무상증자·분할을 하면 다음 해 보고서가 '전기' EPS를 새 주식 수로 다시 적는다 (K-IFRS 1033).
     배수 = 전년 보고서의 당기 EPS / 올해 보고서의 전기 EPS
  ② 유통 주식 수(주식의 총수 현황) 증가 배수가 ①과 ±6% 안에서 맞을 때만 쓴다 (합병·유상증자는 EPS를 다시 적지 않아 ①에서 걸러진다)
두 원문 값이 서로 맞을 때만 싣는다 — 어림값 없음."""
import os, sys, json, glob
sys.path.insert(0, os.getcwd())
import collect as C
C.API_KEY = C.get_key()
m = C.load_corp_map()
OUT = os.path.join(C.OUT_DIR, "splits.json")
try:
    known = json.load(open(OUT, encoding="utf-8"))
except Exception:
    known = {}
CHK = os.path.join(C.OUT_DIR, "splits_checked.json")  # 이미 확인했는데 분할 아님 → 다시 안 부른다
try:
    checked = json.load(open(CHK, encoding="utf-8"))
except Exception:
    checked = {}
MAXC = int(os.environ.get("MAX_CALLS") or 3000)
_al, _st = {}, {}


def alot(cc, y):
    k = (cc, y)
    if k not in _al:
        r = C.api_get("alotMatter.json", {"corp_code": cc, "bsns_year": str(y), "reprt_code": "11011"}) or {}
        _al[k] = r.get("list", []) if r.get("status") == "000" else []
    return _al[k]


def eps(rows, col):
    """보통주 주당순이익 — 연결 먼저, 없으면 별도"""
    best = {}
    for r in rows:
        se = (r.get("se") or "").replace(" ", "")
        if "주당순이익" not in se:
            continue
        knd = (r.get("stock_knd") or "").replace(" ", "")
        if knd and ("우선" in knd or "의결권없" in knd):
            continue
        v = C.to_num(r.get(col))
        if v is None:
            continue
        best.setdefault("연결" in se, v)
    return best.get(True, best.get(False))


def shares(cc, y):
    k = (cc, y)
    if k not in _st:
        r = C.api_get("stockTotqySttus.json", {"corp_code": cc, "bsns_year": str(y), "reprt_code": "11011"}) or {}
        v = None
        for x in r.get("list", []) if r.get("status") == "000" else []:
            se = (x.get("se") or "").replace(" ", "")
            n = C.to_num(x.get("distb_stock_co")) or C.to_num(x.get("istc_totqy"))
            if se == "보통주" and n:
                v = n; break
            if se == "합계" and n and v is None:
                v = n
        _st[k] = v
    return _st[k]


cands = []
for f in sorted(glob.glob(os.path.join(C.OUT_DIR, "??????.json"))):
    code = os.path.basename(f)[:-5]
    try:
        d = json.load(open(f, encoding="utf-8"))
    except Exception:
        continue
    if not isinstance(d, dict) or not d.get("annual") or code not in m:
        continue
    a = d["annual"]
    for p, c in zip(a, a[1:]):
        if c["p"] != p["p"] + 1 or str(c["p"]) in known.get(code, {}) or str(c["p"]) in checked.get(code, []):
            continue
        if not (p.get("dps") and c.get("dps")):
            continue
        r = None
        try:
            r = (c["payout"] * c["ni"] / c["dps"]) / (p["payout"] * p["ni"] / p["dps"])
        except Exception:
            pass
        drop = c["dps"] / p["dps"]
        if (r and (r >= 1.4 or r <= 0.7)) or drop <= 0.7 or drop >= 1.6:
            cands.append((code, d.get("name"), c["p"]))
print("후보 %d개 해" % len(cands), flush=True)

stat = {"넣음": 0, "EPS 없음": 0, "EPS 그대로": 0, "주식 수 안 맞음": 0, "호출 한도": 0}
for code, name, y in cands:
    if C._call_count > MAXC:
        stat["호출 한도"] += 1
        continue
    cc = m[code]["corp_code"]
    e0, e1 = eps(alot(cc, y - 1), "thstrm"), eps(alot(cc, y), "frmtrm")
    if not e0 or not e1 or (e0 > 0) != (e1 > 0) or min(abs(e0), abs(e1)) < 1:
        stat["EPS 없음"] += 1
        checked.setdefault(code, []).append(str(y))
        continue
    f = e0 / e1
    if 1 / 1.1 < f < 1.1:
        stat["EPS 그대로"] += 1
        checked.setdefault(code, []).append(str(y))
        continue
    if f < 1 and not any(abs(1 / f / c - 1) <= 0.03 for c in C.CLEAN_RATIOS):
        stat["EPS 그대로"] += 1  # 주식 병합이 아닌 감소(소각·손실 변동)는 분할 아님
        checked.setdefault(code, []).append(str(y))
        continue
    s0, s1 = shares(cc, y - 1), shares(cc, y)
    s = (s1 / s0) if s0 and s1 else None
    if not s or not (0.94 <= s / f <= 1.06):
        stat["주식 수 안 맞음"] += 1
        checked.setdefault(code, []).append(str(y))
        print("  ✗ %s %s %d  EPS배수 %.3f  주식수배수 %s" % (code, name, y, f, s and round(s, 3)), flush=True)
        continue
    known.setdefault(code, {})[str(y)] = round(f, 4)
    stat["넣음"] += 1
    print("  ✓ %s %s %d  EPS %s→%s 배수 %.3f · 주식수배수 %.3f" % (code, name, y, e0, e1, f, s), flush=True)

json.dump(checked, open(CHK, "w", encoding="utf-8"), ensure_ascii=False, sort_keys=True)
json.dump(known, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1, sort_keys=True)
print("== 끝:", stat, "· DART 호출", C._call_count)
