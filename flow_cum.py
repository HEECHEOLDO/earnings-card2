#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""돈의 흐름 '누적' 보기 자료를 이미 있는 카드에 채운다 (2026-12) — data/flow/코드.json 의 cum
  python3 flow_cum.py            누적이 없는 국내 분기·반기 카드 (하루 FLOW_CUM_BUDGET 회까지)
  python3 flow_cum.py --us       미국 10-Q 카드: SEC 사실표(companyfacts)에서 같은 공시(접수번호)의 연초부터 누적(6·9개월) — 실적 탭 분기 합과 맞을 때만 넣는다
  python3 flow_cum.py --segs     국내 누적 카드의 매출 구분(부문) 누적 — 같은 보고서 XBRL 의 누적 기간 부문 매출. 이름이 분기 카드와 같고 합이 누적 매출과 같은 비율일 때만
  python3 flow_cum.py --verify   이미 넣은 누적을 DART '주요계정' API(다른 길)로 다시 맞춰 보고, 안 맞거나 맞춰 볼 수 없으면 뺀다
같은 보고서(접수번호가 카드와 같은 것)의 DART 재무제표 API 누적 칸(1~9월 등)만 쓴다 — collect_flow.xcheck_kr 와 같은 길.
새로 만드는 카드는 collect_flow 가 처음부터 넣는다."""
import glob
import json
import os
from datetime import date, timedelta

import collect as C
import collect_flow as F

BUDGET = int(os.environ.get("FLOW_CUM_BUDGET", "2500"))


TOL = lambda v: max(0.15, abs(v) * 0.002)          # 억원 — 반올림 차이만 허용


def tidy(d):
    """누적 숫자의 짜임을 분기 카드와 맞춘다: 분기 카드에 매출총이익이 없으면 누적에도 없게 (증권사 등에서 엉뚱한 줄을 잡은 것 방지)."""
    c = d.get("cum")
    if not c:
        return
    if d.get("gross") is None:
        for k in ("gross", "cogs", "sga"):
            c.pop(k, None)
    elif c.get("gross") is not None and c.get("cogs") is not None and abs(c["rev"] - c["cogs"] - c["gross"]) > TOL(c["rev"]) * 5:
        for k in ("gross", "cogs", "sga"):
            c.pop(k, None)
        c["no_gross"] = 1
    if c.get("pretax") is not None and c.get("tax") is not None:      # 법인세 부호: 세전 − 법인세 = 순이익 이 되게 (보고서마다 '법인세비용(수익)' 부호가 다르다)
        t = max(0.6, abs(c["rev"]) * 0.003)
        if abs(c["pretax"] - c["tax"] - c["ni"]) > t and abs(c["pretax"] + c["tax"] - c["ni"]) <= t:
            c["tax"] = -c["tax"]
    if c.get("tax") is None and d.get("tax") is not None:              # 분기 카드엔 법인세가 있는데 누적엔 없으면 그림 짜임이 달라진다
        return "누적 법인세 없음"


def verify(cm):
    """주요계정(fnlttSinglAcnt)의 누적 칸으로 매출·영업이익·순이익을 다시 맞춘다. 결과는 cum_ok(맞음) 또는 누적을 빼고 cum_bad(이유)."""
    n = {"맞음": 0, "안 맞아 뺌": 0, "맞춰 볼 수 없어 뺌": 0, "이미 확인": 0}
    bad = []
    NM = {"rev": ("매출액", "영업수익", "수익(매출액)"), "op": ("영업이익", "영업이익(손실)"), "ni": ("당기순이익", "당기순이익(손실)", "분기순이익", "반기순이익")}
    for p in sorted(glob.glob(os.path.join("data", "flow", "[0-9A-Z]*.json"))):
        try:
            d = json.load(open(p, encoding="utf-8"))
        except Exception:                          # noqa: BLE001
            continue
        c = d.get("cum") if isinstance(d, dict) else None
        if not c:
            continue
        if d.get("cum_ok") == d.get("src"):
            n["이미 확인"] += 1
            continue
        if C._call_count >= BUDGET:
            break
        corp = d["code"] if d.get("market") == "UL" else (cm.get(d["code"]) or {}).get("corp_code")
        mon = int(c["end"][5:7]) - int(c["start"][5:7]) + 1
        mon = mon if mon > 0 else mon + 12
        rc = {6: "11012", 9: "11014"}.get(mon)
        why = None
        res = C.api_get("fnlttSinglAcnt.json", {"corp_code": corp, "bsns_year": c["start"][:4], "reprt_code": rc}) if corp and rc else None
        if C.ABORT:
            break
        rows = (res or {}).get("list") or []
        u = 1e8 if abs(d["rev"]) < 1e9 else 1

        def val(r, k):
            v = F.num(r.get(k))
            return None if v is None else (round(v / 1e8, 2) if u == 1e8 else v)
        best = None
        for fs in ("CFS", "OFS"):                  # 분기 매출이 카드와 같은 쪽(연결/별도)을 고른다
            rr = [r for r in rows if r.get("fs_div") == fs and r.get("sj_div") in ("IS", "CIS")]
            got = {}
            for k, names in NM.items():
                for r in rr:
                    if (r.get("account_nm") or "").replace(" ", "") in [x.replace(" ", "") for x in names]:
                        got[k] = (val(r, "thstrm_amount"), val(r, "thstrm_add_amount"))
                        break
            if got.get("rev") and got["rev"][0] is not None and abs(got["rev"][0] - d["rev"]) <= TOL(d["rev"]) * 3:
                best = got
                break
        if not best:
            why = "주요계정에서 같은 매출을 못 찾음"
        else:
            for k in ("rev", "op", "ni"):
                if k not in best or best[k][1] is None:
                    why = (why or "") + " %s 누적 없음" % k
                elif c.get(k) is None or abs(best[k][1] - c[k]) > TOL(best[k][1]):
                    why = (why or "") + " %s 누적 %s ≠ 주요계정 %s" % (k, c.get(k), best[k][1])
        if why:
            unver = why.startswith("주요계정") or "누적 없음" in why
            n["맞춰 볼 수 없어 뺌" if unver else "안 맞아 뺌"] += 1
            bad.append((d["code"], d.get("name"), why.strip()))
            d.pop("cum", None)
            d["cum_none"] = d["src"]
            d["cum_bad"] = why.strip()
        else:
            why = tidy(d)
            if why:
                n["맞춰 볼 수 없어 뺌"] += 1
                bad.append((d["code"], d.get("name"), why))
                d.pop("cum", None)
                d["cum_none"] = d["src"]
                d["cum_bad"] = why
            else:
                d["cum_ok"] = d["src"]
                n["맞음"] += 1
        json.dump(d, open(p, "w", encoding="utf-8"), ensure_ascii=False)
    print("검증 끝:", n, "· DART 호출", C._call_count)
    for b in bad[:300]:
        print("  뺌", *b)


def us_cum():
    """미국 10-Q 카드의 누적. 출처 1: SEC 사실표에서 접수번호·끝날이 카드와 같고 기간이 5~10개월인 값.
    출처 2: 실적 탭(data/us/코드.json)의 같은 회계연도 분기 합. 매출·영업이익·순이익이 둘 다 맞아야 cum_ok."""
    import collect_us as U
    n = {"넣음": 0, "분기 합과 다름": 0, "누적 없음": 0, "분기 자료 없음": 0, "이미": 0}
    bad = []
    near = lambda a, b, tol: abs(a - b) <= max(abs(b) * tol, 0.6)      # noqa: E731
    for p in sorted(glob.glob(os.path.join("data", "flow", "[A-Z]*.json"))):
        try:
            d = json.load(open(p, encoding="utf-8"))
        except Exception:                          # noqa: BLE001
            continue
        if not isinstance(d, dict) or d.get("market") != "US" or not str(d.get("report", "")).startswith("10-Q") or not d.get("end"):
            continue
        if d.get("cum_ok") == d.get("src") or d.get("cum_none") == d.get("src"):
            n["이미"] += 1
            continue
        if (date.fromisoformat(d["end"]) - date.fromisoformat(d["start"])).days > 100:
            continue
        us = {}
        try:
            us = json.load(open(os.path.join("data", "us", d["code"] + ".json"), encoding="utf-8"))
        except Exception:                          # noqa: BLE001
            pass
        cik = us.get("cik")
        cik = cik[0] if isinstance(cik, list) else cik
        if not cik:
            continue
        f = U.get_json(U.SEC_FACTS % str(int(cik)).zfill(10))
        g = ((f or {}).get("facts") or {}).get("us-gaap") or {}
        acc = d["src"]

        def ytd(tags):
            for t in tags:
                for u in ((g.get(t) or {}).get("units") or {}).get("USD", []):
                    if u.get("end") == d["end"] and u.get("accn") == acc and u.get("start"):
                        days = (date.fromisoformat(u["end"]) - date.fromisoformat(u["start"])).days
                        if 150 <= days <= 290:
                            return u["start"], u["val"] / 1e6
            return None
        rv = ytd(F.SEC_REV)
        if not rv:
            d["cum_none"] = acc; n["누적 없음"] += 1
            json.dump(d, open(p, "w", encoding="utf-8"), ensure_ascii=False)
            continue
        st = rv[0]
        c = {"rev": rv[1]}
        for k, tags in (("cogs", F.US_TAGS["cogs"]), ("gross", F.US_TAGS["gross"]), ("op", F.US_TAGS["op"]),
                        ("pretax", F.US_TAGS["pretax"]), ("tax", F.US_TAGS["tax"]), ("ni", F.SEC_NI)):
            x = ytd(tags)
            if x and x[0] == st:
                c[k] = x[1]
        if c.get("op") is None or c.get("ni") is None or c["rev"] < d["rev"] * 0.999:
            d["cum_none"] = acc; n["누적 없음"] += 1
            json.dump(d, open(p, "w", encoding="utf-8"), ensure_ascii=False)
            continue
        if d.get("gross") is None:                 # 카드 짜임에 맞춘다
            c.pop("gross", None); c.pop("cogs", None)
        else:
            if c.get("gross") is None and c.get("cogs") is not None:
                c["gross"] = c["rev"] - c["cogs"]
            if c.get("cogs") is None and c.get("gross") is not None:
                c["cogs"] = c["rev"] - c["gross"]
            if c.get("gross") is None:
                d["cum_none"] = acc; n["누적 없음"] += 1
                json.dump(d, open(p, "w", encoding="utf-8"), ensure_ascii=False)
                continue
        if c.get("tax") is None and d.get("tax") is not None:
            d["cum_none"] = acc; n["누적 없음"] += 1
            json.dump(d, open(p, "w", encoding="utf-8"), ensure_ascii=False)
            continue
        # 출처 2: 실적 탭 분기 합 — 이번 분기가 실적 탭의 어느 (회계연도, 분기)인지 매출로 찾는다
        qs = us.get("quarterly") or []
        me = [r for r in qs if r.get("rev") and near(d["rev"], r["rev"], 0.005)]
        mon = round((date.fromisoformat(d["end"]) - date.fromisoformat(st)).days / 30.4)
        nq = round(mon / 3)
        if not me or nq not in (2, 3):
            n["분기 자료 없음"] += 1
            continue
        y, q = me[-1]["y"], me[-1]["q"]
        part = [r for r in qs if r.get("y") == y and q - nq < r.get("q", 0) <= q]
        if len(part) != nq:
            n["분기 자료 없음"] += 1
            continue
        why = []
        for k, tol in (("rev", 0.005), ("op", 0.01), ("ni", 0.01)):
            sm = sum(r.get(k) or 0 for r in part)
            if not near(c[k], sm, tol):
                why.append("%s 누적 %.0f ≠ 분기 합 %.0f" % (k, c[k], sm))
        if why:
            n["분기 합과 다름"] += 1
            bad.append((d["code"], d.get("name"), " · ".join(why)))
            d["cum_none"] = acc; d["cum_bad"] = " · ".join(why)
            d.pop("cum", None)
            json.dump(d, open(p, "w", encoding="utf-8"), ensure_ascii=False)
            continue
        c = {k: round(v, 1) for k, v in c.items()}
        sd, ed = date.fromisoformat(st), date.fromisoformat(d["end"])
        c.update({"start": st, "end": d["end"], "lab": "%d~%d월" % ((sd + timedelta(days=3)).month, ed.month)})
        if c.get("pretax") is not None and c.get("tax") is not None:
            t = max(0.6, abs(c["rev"]) * 0.003)
            if abs(c["pretax"] - c["tax"] - c["ni"]) > t and abs(c["pretax"] + c["tax"] - c["ni"]) <= t:
                c["tax"] = -c["tax"]
        d["cum"] = c
        d["cum_ok"] = acc
        d.pop("cum_bad", None)
        n["넣음"] += 1
        json.dump(d, open(p, "w", encoding="utf-8"), ensure_ascii=False)
    print("미국 누적 끝:", n)
    for b in bad:
        print("  다름", *b)


def cum_segs():
    import flow_xbrl as FX
    import xbrl_dims as XD
    cm = C.load_corp_map()
    import faulthandler, sys, time
    n = {"넣음": 0, "XBRL 없음": 0, "누적 부문 없음": 0, "이름·합 안 맞음": 0, "이미": 0, "시간": 0}
    bad = []
    t0 = time.time()
    LIMIT = float(os.environ.get("FLOW_CUM_SEGS_MIN", "60")) * 60
    for p in sorted(glob.glob(os.path.join("data", "flow", "[0-9]*.json"))):
        try:
            d = json.load(open(p, encoding="utf-8"))
        except Exception:                          # noqa: BLE001
            continue
        c = d.get("cum") if isinstance(d, dict) else None
        if not c or d.get("market") not in ("KR", "UL") or not d.get("segs") or d.get("cum_ok") != d.get("src"):
            continue
        if c.get("segs") or d.get("cum_segs") or d.get("cum_segs_try") == d["src"]:
            n["이미"] += 1
            continue
        if C._call_count >= BUDGET:
            break
        if time.time() - t0 > LIMIT:
            n["시간"] = 1
            break
        faulthandler.dump_traceback_later(240, exit=False)
        t1 = time.time()
        done = sum(n.values()) - n["이미"]
        if done and done % 50 == 0:
            print("  …", done, "곳", int(time.time() - t0), "초", n, flush=True)
        mon = int(c["end"][5:7]) - int(c["start"][5:7]) + 1
        rc = {6: "11012", 9: "11014"}.get(mon if mon > 0 else mon + 12)
        d["cum_segs_try"] = d["src"]
        blob = C.api_get("fnlttXbrl.xml", {"rcept_no": d["src"], "reprt_code": rc}, raw=True) if rc else None
        if C.ABORT:
            break
        if not blob or blob[:2] != b"PK":
            n["XBRL 없음"] += 1
            json.dump(d, open(p, "w", encoding="utf-8"), ensure_ascii=False)
            continue
        try:
            files = XD.unzip(blob)
            inst = [k for k in files if k.endswith(".xbrl")]
            lab = [k for k in files if "lab-ko" in k]
            if time.time() - t1 > 30:
                print("  느림(받기)", d["code"], int(time.time() - t1), "초", len(blob), flush=True)
            v = FX.from_instance(files[inst[0]], files[lab[0]] if lab else "", us=False) if inst else None
            if v:
                v = F.to_won(v, F.inst_ccy(files[inst[0]]), int(v["end"][:4]))
        except Exception as e:                     # noqa: BLE001
            v = None
            print("  !", d["code"], e)
        if time.time() - t1 > 30:
            print("  느림", d["code"], int(time.time() - t1), "초", flush=True)
        geo = d.get("seg_kind") == "지역"
        sc = (v or {}).get("cum_segs_geo" if geo else "cum_segs") or []
        if not sc:
            n["누적 부문 없음"] += 1
            json.dump(d, open(p, "w", encoding="utf-8"), ensure_ascii=False)
            continue
        u = 1e8 if abs(d["rev"]) < 1e9 else 1
        sc = [[nm, round(x / 1e8, 1) if u == 1e8 else x] for nm, x in sc]
        qn = set(nm for nm, _ in d["segs"])
        rq = sum(x for _, x in d["segs"]) / d["rev"]
        rcm = sum(x for _, x in sc) / c["rev"]
        qd = dict(d["segs"])
        low = [nm for nm, x in sc if qd.get(nm, 0) > 0 and x < qd[nm] * 0.99]   # 누적이 한 분기보다 작으면 뺌
        if low or set(nm for nm, _ in sc) != qn or abs(rcm - rq) > 0.03 or not (0.85 <= rcm <= 1.25):
            n["이름·합 안 맞음"] += 1
            bad.append((d["code"], d.get("name"), "분기 %s · 누적 %s · 합 비율 %.3f/%.3f" % (sorted(qn)[:3], sorted(set(nm for nm, _ in sc))[:3], rq, rcm)))
            json.dump(d, open(p, "w", encoding="utf-8"), ensure_ascii=False)
            continue
        d["cum_segs"] = sc
        c["segs"] = sc
        n["넣음"] += 1
        json.dump(d, open(p, "w", encoding="utf-8"), ensure_ascii=False)
    faulthandler.cancel_dump_traceback_later()
    print("누적 부문 끝:", n, "· DART 호출", C._call_count, "·", int(time.time() - t0), "초")
    for b in bad[:60]:
        print("  안 맞음", *b)


def retidy():
    """이미 확인한 누적에 짜임 규칙만 다시 (API 0회)"""
    n = 0
    for p in sorted(glob.glob(os.path.join("data", "flow", "[0-9A-Z]*.json"))):
        try:
            d = json.load(open(p, encoding="utf-8"))
        except Exception:                          # noqa: BLE001
            continue
        if not isinstance(d, dict) or not d.get("cum"):
            continue
        before = json.dumps(d, ensure_ascii=False, sort_keys=True)
        why = tidy(d)
        if why:
            d.pop("cum", None); d.pop("cum_ok", None)
            d["cum_none"] = d["src"]; d["cum_bad"] = why
        if json.dumps(d, ensure_ascii=False, sort_keys=True) != before:
            json.dump(d, open(p, "w", encoding="utf-8"), ensure_ascii=False)
            n += 1
    print("짜임 다시:", n)


def main():
    if "--retidy" in os.sys.argv:
        return retidy()
    if "--us" in os.sys.argv:
        return us_cum()
    if "--segs" in os.sys.argv:
        C.API_KEY = C.get_key()
        return cum_segs()
    C.API_KEY = C.get_key()
    cm = C.load_corp_map()
    if "--verify" in os.sys.argv:
        return verify(cm)
    n = {"채움": 0, "누적 없음": 0, "건너뜀": 0}
    for p in sorted(glob.glob(os.path.join("data", "flow", "[0-9A-Z]*.json"))):
        try:
            d = json.load(open(p, encoding="utf-8"))
        except Exception:                          # noqa: BLE001
            continue
        if not isinstance(d, dict) or d.get("market") not in ("KR", "UL") or d.get("cum") or not d.get("src") or not d.get("end"):
            continue
        if d.get("cum_none") == d.get("src"):
            n["건너뜀"] += 1
            continue
        if (date.fromisoformat(d["end"]) - date.fromisoformat(d["start"])).days > 100:
            continue
        corp = d["code"] if d.get("market") == "UL" else (cm.get(d["code"]) or {}).get("corp_code")
        if not corp:
            continue
        if C._call_count >= BUDGET:
            break
        try:
            F.xcheck_kr(d["code"], corp, d)
        except Exception as e:                     # noqa: BLE001
            print("  !", d["code"], e)
            continue
        if d.get("cum"):
            n["채움"] += 1
        else:
            d["cum_none"] = d["src"]               # 같은 보고서로 다시 묻지 않는다
            n["누적 없음"] += 1
        json.dump(d, open(p, "w", encoding="utf-8"), ensure_ascii=False)
        if C.ABORT:
            print("!! 중단:", C.ABORT)
            break
    print("끝:", n, "· DART 호출", C._call_count)


if __name__ == "__main__":
    main()
