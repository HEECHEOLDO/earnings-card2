#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""'돈의 흐름'(생키) 카드용 손익 세부 — data/flow/{종목코드|티커}.json

매출 → 매출원가 / 매출총이익 → 판관비(미국은 연구개발비·판매관리비·기타 따로) / 영업이익
     → 법인세 / 영업외 손익 / 순이익   — 가장 최근 분기(3개월) 하나.

국내: DART 전체 재무제표 API (fnlttSinglAcntAll, 키 DART_API_KEY) — 분기·반기 보고서의 '3개월' 값,
      가장 최근 것이 사업보고서면 연간 값.
미국: SEC companyfacts (키 없음, SEC_UA) — 같은 분기(frame CY2026Q3 처럼 3개월)로 맞춘 값.
대상: 국내 시총 상위 30 · 미국 시총 상위 30 (보통주)
"""
import json
import multiprocessing
import os
import sys
import time
from datetime import date, datetime, timedelta

import collect as C
import foreign_earnings as foreign_fx
import collect_us as U
import flow_extras
import flow_xbrl as FX
import xbrl_dims as XD
import re

OUT = os.path.join("data", "flow")
TODAY = date.today()


def num(v):
    try:
        return float(str(v).replace(",", ""))
    except (TypeError, ValueError):
        return None


# ------------------------------------------------------------------ 국내
KR_IDS = {
    "rev": ["ifrs-full_Revenue", "ifrs-full_RevenueFromContractsWithCustomers"],
    "cogs": ["ifrs-full_CostOfSales"],
    "gross": ["ifrs-full_GrossProfit"],
    "sga": ["dart_TotalSellingGeneralAdministrativeExpenses", "ifrs-full_SellingGeneralAndAdministrativeExpense"],
    "op": ["dart_OperatingIncomeLoss", "ifrs-full_ProfitLossFromOperatingActivities"],
    "pretax": ["ifrs-full_ProfitLossBeforeTax"],
    "tax": ["ifrs-full_IncomeTaxExpenseContinuingOperations"],
    "ni": ["ifrs-full_ProfitLoss"],
}
KR_NM = {"rev": ["매출액", "수익(매출액)", "영업수익", "매출"], "cogs": ["매출원가", "영업비용"], "gross": ["매출총이익"],
         "sga": ["판매비와관리비", "판매비와 관리비"], "op": ["영업이익", "영업이익(손실)"], "pretax": ["법인세비용차감전순이익", "법인세비용차감전순이익(손실)"],
         "tax": ["법인세비용", "법인세비용(수익)"], "ni": ["당기순이익", "당기순이익(손실)", "분기순이익", "반기순이익", "분기순이익(손실)", "반기순이익(손실)"]}


def kr_pick(rows, k, quarter):
    rows = [r for r in rows if r.get("sj_div") in ("IS", "CIS")]
    for aid in KR_IDS[k]:
        for r in rows:
            if r.get("account_id") == aid:
                v = num(r.get("thstrm_amount"))
                if v is not None:
                    return v
    for nm in KR_NM[k]:
        for r in rows:
            if (r.get("account_nm") or "").replace(" ", "") == nm.replace(" ", ""):
                v = num(r.get("thstrm_amount"))
                if v is not None:
                    return v
    return None


def kr_one(code, corp):
    y = TODAY.year
    for yy, rc, q in ((y, "11014", 3), (y, "11012", 2), (y, "11013", 1), (y - 1, "11011", 0), (y - 1, "11014", 3)):
        rows = C.fetch_fs(corp, yy, rc)
        if not rows:
            continue
        d = {k: kr_pick(rows, k, q) for k in KR_IDS}
        if not d["rev"] or d["op"] is None:
            continue
        if d["gross"] is None and d["cogs"] is not None:
            d["gross"] = d["rev"] - d["cogs"]
        if d["cogs"] is None and d["gross"] is not None:
            d["cogs"] = d["rev"] - d["gross"]
        e = 1e8                                    # 원 → 억원
        out = {k: (round(v / e, 1) if v is not None else None) for k, v in d.items()}
        out.update({"y": yy, "q": q, "unit": "억원", "period": "'%s년 %s" % (str(yy)[2:], "연간" if q == 0 else "%d분기" % q)})
        return out
    return None


# ------------------------------------------------------------------ 미국
US_TAGS = {
    "rev": ["Revenues", "RevenueFromContractWithCustomerExcludingAssessedTax", "SalesRevenueNet", "RevenueFromContractWithCustomerIncludingAssessedTax"],
    "cogs": ["CostOfRevenue", "CostOfGoodsAndServicesSold", "CostOfGoodsSold", "CostOfServices"],
    "gross": ["GrossProfit"],
    "rnd": ["ResearchAndDevelopmentExpense", "ResearchAndDevelopmentExpenseExcludingAcquiredInProcessCost"],
    "sga": ["SellingGeneralAndAdministrativeExpense"],
    "sm": ["SellingAndMarketingExpense"],
    "ga": ["GeneralAndAdministrativeExpense"],
    "opex": ["OperatingExpenses", "CostsAndExpenses"],
    "op": ["OperatingIncomeLoss"],
    "pretax": ["IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest",
               "IncomeLossFromContinuingOperationsBeforeIncomeTaxesMinorityInterestAndIncomeLossFromEquityMethodInvestments"],
    "tax": ["IncomeTaxExpenseBenefit"],
    "ni": ["NetIncomeLoss", "ProfitLoss"],
}


US_SPAN = {}                                       # frame → (시작일, 끝일) — 카드 아래 기간을 실제 달로 적으려고


def us_frames(facts, tags):
    """태그들 중 3개월 값(frame CYyyyyQn)을 {frame: 값} 으로"""
    g = (facts.get("facts") or {}).get("us-gaap") or {}
    out = {}
    for t in tags:
        for u in ((g.get(t) or {}).get("units") or {}).get("USD", []):
            fr = u.get("frame") or ""
            if len(fr) == 8 and fr.startswith("CY") and fr[6] == "Q" and fr not in out:
                out[fr] = u.get("val")
                if u.get("start") and u.get("end"):
                    US_SPAN.setdefault(fr, (u["start"], u["end"]))
    return out


def us_one(t, cik):
    facts = U.get_json(U.SEC_FACTS % str(cik).zfill(10))
    if not facts:
        return None
    US_SPAN.clear()
    rv = us_frames(facts, US_TAGS["rev"])
    if not rv:
        return None
    fr = max(rv)
    d = {"rev": rv[fr]}
    span = US_SPAN.get(fr)
    for k, tags in US_TAGS.items():
        if k != "rev":
            d[k] = us_frames(facts, tags).get(fr)
    if d.get("gross") is None and d.get("cogs") is not None:
        d["gross"] = d["rev"] - d["cogs"]
    if d.get("cogs") is None and d.get("gross") is not None:
        d["cogs"] = d["rev"] - d["gross"]
    if d.get("op") is None or d.get("ni") is None:
        return None
    m = 1e6                                         # 달러 → 백만 달러
    out = {k: (round(v / m, 1) if isinstance(v, (int, float)) else None) for k, v in d.items()}
    out.update({"y": int(fr[2:6]), "q": int(fr[7]), "unit": "백만달러", "period": "'%s년 %s분기 (달력 기준)" % (fr[4:6], fr[7]), "frame": fr})
    if span:
        out.update({"start": span[0], "end": span[1]})      # 실제 기간 (회계연도가 다른 회사는 달력 분기와 어긋난다)
    return out


# ------------------------------------------------------------------ 공시 원본(XBRL): 3개월 손익 + 매출 종류
DOC_VER = 7                                        # 국내: 보고서 원문 대체(매출 구분·판관비 세부) — 세부가 없던 회사만 다시 · 3: 매출유형·품목 표(행 병합) · 4: 사업부문 매출 표(기간 칸 병합·단순합계) 새 읽기 · 5: '매출 및 수주상황' 아래 매출 실적 표
US_VER = 3                                         # 미국 읽는 법이 바뀌면 올림 — 세부·매출 구분이 없던(또는 달력 분기 대체값) 미국 회사만 다시
UL_VER = 7                                         # 비상장(감사보고서) 읽는 법이 바뀌면 올림 — 비상장만 다시
VER = 9                                            # 계산 방식이 바뀌면 올려서 다시 계산


def inst_ccy(text):
    """XBRL 원문 금액이 어느 통화인가 — 달러로 공시하는 국내 회사(두산밥캣·아남전자·엑세스바이오 등)"""
    units = dict((m.group(1), m.group(2).upper()) for m in re.finditer(r'<(?:\w+:)?unit\s+id="([^"]+)"\s*>\s*<(?:\w+:)?measure>\s*iso4217:(\w+)', text))
    cnt = {}
    for m in re.finditer(r'unitRef="([^"]+)"', text):
        c = units.get(m.group(1))
        if c:
            cnt[c] = cnt.get(c, 0) + 1
    return max(cnt, key=cnt.get) if cnt else "KRW"


def to_won(v, ccy, year):
    """달러 숫자를 원화로 — 실적 탭(collect.py)과 같은 그해 평균 환율"""
    if ccy == "KRW":
        return v
    if ccy != "USD":
        raise ValueError("지원하지 않는 공시 통화")
    r = C.fx_avg(year)
    for k, x in list(v.items()):
        if isinstance(x, (int, float)) and not isinstance(x, bool):
            v[k] = x * r
        elif k in ("segs", "items") and isinstance(x, list):
            v[k] = [[n, y * r] for n, y in x]
    v["ccy_note"] = "달러 공시 · %d년 평균 환율 %s원" % (year, format(round(r), ","))
    return v


def api_card(corp, r0, rc):
    """보고서 XBRL 파일이 아직 없을 때(DART '파일이 존재하지 않습니다') — 같은 보고서의 DART 재무제표 API 로 카드를 만든다.
    접수번호가 카드 보고서와 같은 것만 쓴다. 분기·반기는 그 3개월 칸(thstrm_amount), 누적(thstrm_add_amount)은 매출 구분 계산용."""
    m = re.search(r"\((\d{4})\.(\d{2})\)", r0["report_nm"])
    if not m:
        return None
    y, mo = int(m.group(1)), int(m.group(2))
    fs = None
    for yy in (y, y + 1, y - 1):
        r2 = C.fetch_fs(corp, yy, rc)
        if r2 and r2[0].get("rcept_no") == r0["rcept_no"]:
            fs = r2
            break
    if not fs:
        return None
    v = {k: kr_pick(fs, k, 0 if rc == "11011" else 3) for k in KR_IDS}
    if not v.get("rev") or v.get("op") is None or v.get("ni") is None:
        return None
    if v.get("gross") is None and v.get("cogs") is not None:
        v["gross"] = v["rev"] - v["cogs"]
    if v.get("cogs") is None and v.get("gross") is not None:
        v["cogs"] = v["rev"] - v["gross"]
    import calendar
    end = date(y, mo, calendar.monthrange(y, mo)[1])
    if rc == "11011":
        start = date(y - 1, mo % 12 + 1, 1) if mo != 12 else date(y, 1, 1)
    else:
        sm = mo - 2 if mo > 2 else mo + 10
        start = date(y if mo > 2 else y - 1, sm, 1)
    if rc in ("11012", "11014"):
        for r in fs:                                # 누적 매출 (1~9월 등) — 매출 구분 표가 누적일 때 앞 보고서를 빼려고
            if r.get("sj_div") in ("IS", "CIS") and (r.get("account_id") in KR_IDS["rev"] or (r.get("account_nm") or "").replace(" ", "") in KR_NM["rev"]):
                cv = num(r.get("thstrm_add_amount"))
                if cv:
                    v["cum_rev"] = cv
                    v["cum_lab"] = "%d~%d월" % ((mo - (9 if rc == "11014" else 6)) % 12 + 1, mo)
                break
    v = {k: x for k, x in v.items() if x is not None}
    v["start"], v["end"] = start.isoformat(), end.isoformat()
    v["period"] = FX.q_label(v["start"], v["end"])
    v["from_api"] = "DART 재무제표 API (XBRL 파일 없음)"
    return v


def xbrl_cum_diff(v, r0, rows):
    """이번 보고서 누적(1~9월) 부문 매출 − 앞 보고서 누적(1~6월) 부문 매출. 이름이 다 맞고 합이 이번 3개월 매출과 맞을 때만."""
    nm = r0["report_nm"]
    want = ".06" if ".09" in nm else ".03" if ".06" in nm else None
    yr = re.search(r"\((\d{4})\.", nm)
    if not want or not yr:
        return None
    pv = next((r for r in rows if r["rcept_dt"] < r0["rcept_dt"] and "(%s%s" % (yr.group(1), want) in r["report_nm"]), None)
    if not pv:
        return None
    rc = "11012" if want == ".06" else "11013"
    blob = C.api_get("fnlttXbrl.xml", {"rcept_no": pv["rcept_no"], "reprt_code": rc}, raw=True)
    if not blob or blob[:2] != b"PK":
        return None
    files = XD.unzip(blob)
    inst = [n for n in files if n.endswith(".xbrl")]
    lab = [n for n in files if "lab-ko" in n]
    if not inst:
        return None
    p = FX.from_instance(files[inst[0]], files[lab[0]] if lab else "", us=False)
    if not p:
        return None
    try:
        p = to_won(p, inst_ccy(files[inst[0]]), int(p["end"][:4]))
    except Exception:                               # noqa: BLE001
        return None
    geo = v.get("seg_kind") == "지역"
    cur = v.get("cum_segs_geo" if geo else "cum_segs") or []
    if want == ".03":                               # 1분기 보고서는 3개월이 곧 누적
        prev = p.get("segs") if not p.get("seg_note") else None
    else:
        prev = p.get("cum_segs_geo" if geo else "cum_segs")
    if not cur or not prev:
        return None
    pm = dict((n, x) for n, x in prev)
    if not all(n in pm for n, _ in cur):
        return None
    q = [[n, x - pm[n]] for n, x in cur]
    tol = abs(v["rev"]) * 0.005
    if any(x < -tol for _, x in q) or abs(sum(x for _, x in q) - v["rev"]) > max(tol, abs(v["rev"]) * 0.005):
        return None
    return [[n, x] for n, x in q if x > 0]


def converted_flow(v, currency, expected):
    """원문에서 확인한 당기 손익만 환산한다. 누적과 부문은 다른 기간과 섞지 않는다."""
    if currency != expected:
        raise ValueError("공시 통화 불일치")
    start, end = date.fromisoformat(v["start"]), date.fromisoformat(v["end"])
    months = (end.year - start.year) * 12 + end.month - start.month + 1
    if months not in (3, 12) or (start, end) != foreign_fx.bounds(end.year, end.month, months):
        raise ValueError("공시 기간 확인 필요")
    avg, _ = foreign_fx.rates(foreign_fx.daily(), currency, start, end)
    out = {k: v[k] for k in ("start", "end", "period") if k in v}
    out.update({k: v[k] * avg for k in KR_IDS if v.get(k) is not None})
    out["ccy_note"] = currency + " 공시 · ECB 기간 평균 환율"
    return out


def kr_xbrl(corp, old=None, foreign=None):
    res = C.api_get("list.json", {"corp_code": corp, "bgn_de": "%d0101" % (TODAY.year - 1), "pblntf_ty": "A", "page_count": 30})
    rows = [r for r in (res or {}).get("list", []) if re.search(r"(분기|반기|사업)보고서", r.get("report_nm", ""))]
    rows.sort(key=lambda r: r["rcept_dt"], reverse=True)
    if rows and old and old.get("src") == rows[0]["rcept_no"] and old.get("ver") == VER:
        return "SAME"                               # 새 보고서가 없으면 그대로
    for r0 in rows[:3]:
        nm = r0["report_nm"]
        rc = "11011" if "사업" in nm else "11012" if "반기" in nm else "11014" if ".09" in nm else "11013"
        if foreign:
            period = re.search(r"\((\d{4})\.(\d{2})\)", nm)
            if not period:
                continue
            month = int(period[2])
            rc = {0: "11011", 3: "11013", 6: "11012", 9: "11014"}.get((month - foreign[1]) % 12)
            if not rc:
                continue
        blob = C.api_get("fnlttXbrl.xml", {"rcept_no": r0["rcept_no"], "reprt_code": rc}, raw=True)
        if not blob or blob[:2] != b"PK":
            if foreign:
                return None  # 원통화가 불확실한 대체 경로로 내려가지 않는다.
            if r0 is rows[0]:                       # 가장 최근 보고서의 XBRL 이 아직 없으면 옛 보고서로 내려가지 말고 API 로 이번 보고서를
                v = api_card(corp, r0, rc)
                if v:
                    v["report"], v["src"] = nm, r0["rcept_no"]
                    try:
                        doc_fallback(v, r0, [], None, [], rows)
                    except Exception as e:          # noqa: BLE001
                        v["doc_err"] = str(e)[:120]
                    return v
            continue
        files = XD.unzip(blob)
        inst = [n for n in files if n.endswith(".xbrl")]
        lab = [n for n in files if "lab-ko" in n]
        cal = [n for n in files if n.endswith("_cal.xml") or "cal" in n.rsplit("/", 1)[-1]]
        if not inst:
            continue
        v = FX.from_instance(files[inst[0]], files[lab[0]] if lab else "", us=False, caltext=files[cal[0]] if cal else "")
        if v:
            try:
                if foreign:
                    actual = inst_ccy(files[inst[0]])
                    return dict(converted_flow(v, actual, foreign[0]), report=nm, src=r0["rcept_no"])
                v = to_won(v, inst_ccy(files[inst[0]]), int(v["end"][:4]))
            except Exception:                       # noqa: BLE001
                continue
            v["report"] = nm
            v["src"] = r0["rcept_no"]
            if "비중" in (v.get("seg_note") or "") and (v.get("cum_segs") or v.get("cum_segs_geo")):
                try:                                # 누적 부문 매출 − 앞 보고서 누적 부문 매출 = 이번 3개월 실제 값 (XBRL 끼리)
                    ex = xbrl_cum_diff(v, r0, rows)
                    if ex:
                        v["segs"], v["seg_from"] = ex, "누적 빼기"
                        v.pop("seg_note", None)
                except Exception as e:              # noqa: BLE001
                    v["seg_err"] = str(e)[:100]
            fa, ia = None, []
            if (not v.get("items") and v.get("sga")) or not v.get("segs"):
                for a in [r for r in rows if "사업보고서" in r["report_nm"]][:1]:     # 최근 사업보고서(연간) 한 번만 받는다
                    try:
                        fa = files if a is r0 else XD.unzip(C.api_get("fnlttXbrl.xml", {"rcept_no": a["rcept_no"], "reprt_code": "11011"}, raw=True) or b"")
                    except Exception:               # noqa: BLE001
                        fa = None
                    ia = [n for n in (fa or {}) if n.endswith(".xbrl")]
            if not v.get("segs") and ia:          # 분기 보고서에 매출 종류가 없으면 연간 보고서의 비중으로 나눈다
                try:
                    la = [n for n in fa if "lab-ko" in n]
                    av = FX.from_instance(fa[ia[0]], fa[la[0]] if la else "", us=False)
                    if av and av.get("segs"):
                        k = v["rev"] / sum(x for _, x in av["segs"])
                        v["segs"] = [[n, x * k] for n, x in av["segs"]]
                        v["seg_note"] = "매출 종류는 '%s년 연간 비중" % av["end"][2:4]
                        if av.get("seg_kind"):
                            v["seg_kind"] = av["seg_kind"]
                except Exception:                   # noqa: BLE001
                    pass
            if not v.get("items") and v.get("sga"):
                try:
                    mix = FX.kr_sga_mix(fa[ia[0]]) if ia else None
                    if mix and "mix" in mix:
                        v["items"] = FX.split_sga(v["sga"], mix)
                        v["items_from"] = mix["year"]
                    else:
                        v["mix_err"] = (mix or {}).get("err", "사업보고서 못 찾음")
                except Exception as e:              # noqa: BLE001
                    v["mix_err"] = str(e)[:120]
            weak_i = not v.get("items") or (v.get("items_from") and v.get("items_from") != "본문")   # 없거나, 다른 기간(연간) 비중으로 나눈 것 — 카드에 안 그려진다
            if weak_i or not v.get("segs") or "비중" in (v.get("seg_note") or ""):
                try:                                # XBRL 에 세부가 없는 작은 회사 — 보고서 원문(주석 표)에서 · 비중으로 어림한 매출 구분도 원문 표로 실제 값을 찾는다
                    doc_fallback(v, r0, [r for r in rows if "사업보고서" in r["report_nm"]][:1], fa, ia, rows)
                except Exception as e:              # noqa: BLE001
                    v["doc_err"] = str(e)[:120]
            return v
    return None


def prev_doc(r0, rows):
    """바로 앞 보고서(같은 해 누적 — 3분기면 반기, 반기면 1분기, 사업보고서면 3분기) 원문"""
    import probe_audit as P
    nm = r0["report_nm"]
    want = ".06" if ".09" in nm else ".03" if ".06" in nm else ".09" if ".12" in nm else None
    yr = re.search(r"\((\d{4})\.", nm)
    if not want or not yr:
        return None
    pv = next((r for r in rows if r["rcept_dt"] < r0["rcept_dt"] and "(%s%s" % (yr.group(1), want) in r["report_nm"]), None)
    return P.fetch_doc(pv["rcept_no"]) if pv else None


def prev_cum_segs(r0, rows, names):
    """이번 보고서 매출 표가 누적(1~9월)뿐일 때 — 바로 앞 보고서(1~6월 누적)의 같은 표를 찾아 빼면 이번 3개월 실제 값이 된다.
    → {이름: 앞 보고서 누적 금액} 또는 None"""
    import flow_audit as FA
    import probe_audit as P
    nm = r0["report_nm"]
    want = ".06" if ".09" in nm else ".03" if ".06" in nm else None
    if not want:
        return None
    yr = re.search(r"\((\d{4})\.", nm)
    pv = next((r for r in rows if r["rcept_dt"] < r0["rcept_dt"] and want in r["report_nm"] and yr and "(%s%s" % (yr.group(1), want) in r["report_nm"]), None)
    if not pv:
        return None
    rc = "11012" if want == ".06" else "11013"
    blob = C.api_get("fnlttXbrl.xml", {"rcept_no": pv["rcept_no"], "reprt_code": rc}, raw=True)
    if not blob or blob[:2] != b"PK":
        return None
    files = XD.unzip(blob)
    inst = [n for n in files if n.endswith(".xbrl")]
    lab = [n for n in files if "lab-ko" in n]
    if not inst:
        return None
    pvv = FX.from_instance(files[inst[0]], files[lab[0]] if lab else "", us=False)
    if not pvv:
        return None
    pcum = pvv.get("cum_rev") or pvv.get("rev")              # 1분기 보고서는 3개월이 곧 누적
    doc = P.fetch_doc(pv["rcept_no"])
    tabs = FA._tables(doc) if doc else []
    REV_H = re.compile(r"^(매출액|영업수익|수익|매출)(합계|계)?$")
    rv = FA._breakdown(tabs, pcum, REV_H, FA.REV_KEEP, FA.REV_DROP) if tabs and pcum else None
    sg = FA._segments([x for x in rv if not FA.REV_DROP.search(x[0])], pcum) if rv else []
    got = {n: x for n, x in sg}
    if not (got and set(names) <= set(got)) and tabs and pcum:     # 주석 매출 표·사업부문 표 읽기로도 (이번 보고서와 같은 읽기, 2026-12)
        got = {n: x for n, x in cum_seg_any(tabs, pcum)}
    return got if got and set(names) <= set(got) else None


def cum_seg_any(tabs, total):
    """누적 매출(원)과 합이 맞는 매출 구분 — 손익 주석 표 → 주석 매출 표(세 가지 읽기) → 사업부문 매출 표(연결조정이 거의 없을 때만)"""
    import flow_audit as FA
    REV_H = re.compile(r"^(매출액|영업수익|수익|매출)(합계|계)?$")
    rv = FA._breakdown(tabs, total, REV_H, FA.REV_KEEP, FA.REV_DROP)
    sg = FA._segments([x for x in rv if not FA.REV_DROP.search(x[0])], total) if rv else []
    if sg:
        return sg
    sg = FA.note_segs(tabs, total)
    if sg:
        return sg
    got = seg_pick(tabs, total)
    if got and seg_ok(got) and abs(got[1] or 0) <= abs(total) * 0.005:
        return [[n, x] for n, x in sorted(got[0].items(), key=lambda t: -t[1]) if x > 0]
    return []


SEGT_HEAD = re.compile(r"^(사업부문|부문|사업부|구분|사업구분|부문명|매출유형|품목|제품구분|제품)$")
SEGT_HEADSEG = re.compile(r"^(사업부문|부문|사업부|사업구분|부문명)$")
SEGT_NAME = re.compile(r"^(품목|제품명|품목명|주요제품)$")      # '매출유형 | 품목 | … | 매출액' 표는 품목 칸이 이름 (샘씨엔에스 NAND·DRAM STF)
SEGT_SUB = re.compile(r"^(소계|소합계)$")
SEGT_PER = re.compile(r"^(제\d+기|당기|당분기|당반기|\d{4}년)")
SEGT_AMT = re.compile(r"^(연결)?(매출액|매출|매출실적|영업수익)(\(.*\))?$")
SEGT_ELIM = re.compile(r"연결조정|내부거래|부문간|조정|제거|상계")
SEGT_TOT = re.compile(r"^(합계|계|총계|연결전체매출액|연결매출액|연결합계|총합계)$")


def seg_table(tabs, total):
    """'주요 제품 현황' 같은 사업부문별 매출 표 → ({부문: 원}, 연결조정 원). 합계 줄이 total(원)과 맞고
    부문 합 + 연결조정 = 합계일 때만 (어림하지 않는다). 못 찾으면 None"""
    import probe_audit as P
    best = None
    for rows, u, _ in tabs:
        if len(rows) < 4 or not rows[0]:
            continue
        h = [re.sub(r"\s+", "", c) for c in rows[0]]
        if not SEGT_HEAD.match(h[0]):
            continue
        ai = next((i for i, c in enumerate(h) if i and SEGT_AMT.match(c)), None)
        if ai is None:                                  # '사업부문 | 매출품목 | 제9기(2026년1~9월) | 제8기 …' — 맨 앞 기간 칸이 이번 기간 (효성중공업)
            ai = next((i for i, c in enumerate(h) if i and SEGT_PER.match(c)), None)
        if ai is None:
            continue
        ni0 = next((i for i, c in enumerate(h) if SEGT_NAME.match(c)), 0)
        # 맨 앞 칸이 '사업부문'이면 그 칸이 이름 (품목 칸은 설명 — SK스퀘어 '운송주선업및모빌리티사업등'), '매출유형 | 품목'이면 품목 칸 먼저, 설명 같으면 맨 앞 칸
        #   사업부문 칸으로 부문이 하나뿐이면(JYP '엔터테인먼트') 품목 칸으로
        order = [0] if not ni0 else [0, ni0] if SEGT_HEADSEG.match(h[0]) else [ni0, 0]
        for k, ni in enumerate(order):
            got = _seg_rows(rows, u, ai, ni, total)
            if not got or "" in got[0] or (ni and any(seg_desc(n) for n in got[0])):
                continue
            if k + 1 < len(order) and sum(1 for x in got[0].values() if x >= abs(total) * 0.01) < 2:
                best = best or got
                continue
            best = got
            break
        if best:
            break
    return best


def seg_desc(n):
    """부문 이름이 아니라 설명 글 같은지 — 쉼표 둘 이상, 너무 긺 ('식품,의류등상품,수수료및임대료수입등')"""
    n = re.sub(r"\s+", "", n)
    return n.count(",") + n.count("，") >= 2 or len(n) > 24


def _seg_rows(rows, u, ai, ni, total):
    """seg_table 의 한 표 읽기 — ni 칸을 이름으로"""
    import probe_audit as P
    if True:
        segs, elim, tot = {}, 0.0, None
        for r in rows[1:]:
            if not r:
                continue
            sh = len(rows[0]) - len(r)                  # 위 칸과 합친(행 병합) 줄은 앞 칸이 빠져 짧다 — 오른쪽 끝을 맞춰 읽는다
            n = re.sub(r"\s+", " ", r[ni] if sh == 0 else r[max(0, ni - sh)] if ni - sh >= 0 else r[0]).strip()
            if sh == 0 and ni and re.sub(r"\s+", "", r[0]) in ("기타", "기타매출"):
                n = "기타"                              # '기타 | 기타제품,상품,용역등 | …' 줄은 짧게 '기타'로 (인바디)
            nn = n.replace(" ", "")
            if SEGT_SUB.match(nn) or SEGT_SUB.match(re.sub(r"\s+", "", r[0])):
                continue
            nums = [P.num(re.sub(r"\(\s*[\d.,]+\s*%\s*\)$", "", c.strip())) for c in r[1:] if c not in ("", "-")]
            nums = [x for x in nums if x is not None]
            if SEGT_TOT.match(nn):
                if tot is None and nums:
                    tot = nums[0] * u
                continue
            if SEGT_ELIM.search(nn):
                if nums:
                    elim += nums[0] * u
                continue
            if sh and (ni == 0 or ai - sh < 1):
                continue                                # 셀 병합으로 짧아진 줄(회사 이름만 있는 줄) — 품목 칸이 따로 있는 표만 오른쪽 맞춤으로 읽는다
            c_ = re.sub(r"\(\s*[\d.,]+\s*%\s*\)$", "", r[ai - sh].strip())   # '97,168(37.3%)' — 괄호 속 비율은 뗀다 (한국컴퓨터)
            x = P.num(c_) if c_ not in ("", "-") else 0.0
            if x is None:
                continue
            segs[n] = segs.get(n, 0.0) + x * u
        if len(segs) < 2 or tot is None:
            return None
        unit_tol = max(u, 1) * (len(segs) + 2)
        if abs(tot - total) > max(unit_tol, abs(total) * 0.0002):
            return None
        if abs(sum(segs.values()) + elim - tot) > unit_tol:
            return None
        return (segs, elim)


SEG2_TOT = re.compile(r"^(합계|계|총계|총합계|매출합계|매출액합계|연결합계|연결매출액|연결매출|연결실적|합\s*계|총\s*계|매출총계|전체|합계\(연결\))$")
SEG2_HEADW = re.compile(r"구분|부문|사업|품목|제품|매출유형|회사|법인")
SEG2_SUM = re.compile(r"^(단순합계|단순합|합계\(단순\)|조정전합계|내부거래제거전합계|부문합계)$")     # 연결조정 전 합 — 부문으로 더하지 않는다
SEG2_JUNK = re.compile(r"고객과의계약|기타원천|한시점|기간에걸쳐|수익인식|이행시기|이전시기|이행의무|재화또는용역의유형|영업이익|자산총계|부채총계"
                       r"|^(토지|건물|구축물|기계장치|차량운반구|공기구비품|건설중인자산|매입채무|단기차입금|장기차입금|사채|유동성사채|리스부채|미지급금|소계)$")   # 수익 인식 방식 표 · 부문 손익 표는 매출 구조가 아니다
SEG2_SKIP = re.compile(r"^(매출액|매출|구성비|비중|비율|금액|수량|단가|%|\(%\)|매출형태|내수|수출|국내|해외|로컬|합계)$")


def seg_pick(tabs, total):
    """옛 읽기 → 안 맞거나 이름이 설명 글이면 새 읽기 (이마트: 앞 표 이름이 '식품,의류등상품,…' — 뒤 '구분' 표가 부문 이름)"""
    got = seg_table(tabs, total)
    if seg_ok(got) and not any(seg_desc(n) for n in got[0]):
        return got
    g2 = seg_table2(tabs, total)
    if g2 and (not seg_ok(got) or not any(seg_desc(n) for n in g2[0])):
        return g2
    return got if seg_ok(got) else None


def seg_ok(got):
    """읽은 부문 표가 매출 구조로 쓸 만한지 — 수익 인식 방식·자산·부채 표나 '소계' 같은 이름이 섞이면 버린다"""
    return bool(got) and not any(SEG2_JUNK.search(re.sub(r"\s+", "", n)) for n in got[0])


def seg_table2(tabs, total, debug=None):
    """seg_table 이 못 읽는 '사업부문 매출 표' — 머리줄 칸 수가 데이터와 달라도(기간 칸 병합) 읽는다 (2026-11)
    · 합계 줄에서 total 과 맞는 숫자의 '오른쪽부터 몇째 칸'을 찾아, 모든 줄을 오른쪽 끝에 맞춰 같은 칸을 읽는다
    · 소계 줄이 있으면 소계(=부문)만, 없으면 맨 앞 칸(부문)별로 묶어 더한다. 셀 병합으로 짧아진 줄은 위 부문에 붙인다
    · 부문 합 + 연결조정 = 합계일 때만 (어림하지 않는다) → ({부문: 원}, 연결조정 원) 또는 None"""
    import probe_audit as P
    def clean(c):
        return re.sub(r"\(\s*-?[\d.,]+\s*%\s*\)$", "", (c or "").strip())
    desc = None        # 이름이 설명 글인 표(이마트 '주요품목' 표: '식품,의류등상품,…')는 뒤에 같은 매출을 부문 이름으로 나눈 표가 있으면 그것을 쓴다
    for rows, u, ctx in tabs:
        if len(rows) < 4 or not rows[0]:
            continue
        h0 = re.sub(r"\s+", "", rows[0][0])
        if not SEG2_HEADW.search(h0) or len(h0) > 12:
            continue
        if re.search(r"연구개발|수주|생산|가동|원재료|가격|재고|설비|임원|주주|차입|사채|특허|유형자산|금융부채|담보|만기", re.sub(r"매출\s*및\s*수주\s*상황", "", ctx)[-160:]):   # 큰 제목 '매출 및 수주상황'의 수주는 빼고 본다 (이마트 '가. 매출 실적')
            continue
        width = max(len(r) for r in rows)
        # 합계 줄: 맨 앞(또는 병합으로 앞쪽) 칸이 합계 · 그 줄 숫자 중 total 과 맞는 것의 오른쪽부터 위치
        kpos = None
        for r in rows[1:]:
            if not r or not any(SEG2_TOT.match(re.sub(r"\s+", "", c)) for c in r[:3]):
                continue
            for j in range(len(r)):
                x = P.num(clean(r[j]))
                if x is not None and abs(x * u - total) <= max(abs(total) * 0.0003, u * 3):
                    kpos = len(r) - j
                    break
            if kpos:
                break
        if not kpos:
            continue
        has_sub = any(r and any(SEGT_SUB.match(re.sub(r"\s+", "", c)) for c in r[:3]) for r in rows[1:])
        segs, order, elim, grp = {}, [], 0.0, None
        for r in rows[1:]:
            if not r or len(r) < kpos:
                continue
            cells = [re.sub(r"\s+", " ", c).strip() for c in r]
            names = [c for c in cells[:len(r) - kpos] if c and P.num(clean(c)) is None and not re.fullmatch(r"[\d.,%()\s-]+", c)]
            full = len(r) >= width - 1 and names
            if full:
                grp = names[0]
            first = re.sub(r"\s+", "", names[0]) if names else ""
            if any(SEG2_TOT.match(re.sub(r"\s+", "", c)) or SEG2_SUM.match(re.sub(r"\s+", "", c)) for c in cells[:3]):
                continue
            xv = P.num(clean(r[len(r) - kpos])) if clean(r[len(r) - kpos]) not in ("", "-") else 0.0
            if xv is None:
                continue
            x = xv * u
            if any(SEGT_ELIM.search(re.sub(r"\s+", "", c)) for c in names[:2]):
                elim += x
                continue
            if has_sub:
                if any(SEGT_SUB.match(re.sub(r"\s+", "", c)) for c in cells[:3]) and grp:
                    nm = grp
                else:
                    continue
            else:
                nm = grp if grp else (names[0] if names else None)
            if not nm or SEG2_SKIP.match(re.sub(r"\s+", "", nm)):
                continue
            nm = re.sub(r"\s*\(\*\d*\)\s*|\s*[:：]\s*$", "", nm).strip() or nm    # '제품매출액(*1)' → '제품매출액'
            if nm not in segs:
                order.append(nm)
            segs[nm] = segs.get(nm, 0.0) + x
        if len(segs) < 2:
            if debug is not None:
                debug.append(("부문 1개 이하", ctx[-60:], list(segs)))
            continue
        if any(SEG2_JUNK.search(re.sub(r"\s+", "", n)) for n in segs):
            if debug is not None:
                debug.append(("매출 구조 아님", ctx[-60:], list(segs)[:6]))
            continue
        tol = max(u * (len(segs) + 3), abs(total) * 0.0005)
        if abs(elim) > abs(total) * 0.5 or sum(1 for x in segs.values() if x >= abs(total) * 0.01) < 2:
            if debug is not None:
                debug.append(("부문 너무 작음", ctx[-60:], list(segs)[:6]))
            continue
        if abs(sum(segs.values()) + elim - total) > tol:
            if debug is not None:
                debug.append(("합 안 맞음", ctx[-60:], round((sum(segs.values()) + elim) / 1e8), round(total / 1e8), list(segs)[:6]))
            continue
        if any(seg_desc(n) for n in segs):
            desc = desc or ({n: segs[n] for n in order}, elim)
            continue
        return ({n: segs[n] for n in order}, elim)
    return desc


def prev_seg_table(r0, rows, names=None):
    """바로 앞 정기보고서(1~6월 누적 또는 1분기)의 같은 사업부문 매출 표 → ({부문: 원}, 연결조정) 또는 None"""
    import flow_audit as FA
    import probe_audit as P
    nm = r0["report_nm"]
    want = ".06" if ".09" in nm else ".03" if ".06" in nm else None
    yr = re.search(r"\((\d{4})\.", nm)
    if not want or not yr:
        return None
    pv = next((r for r in rows if r["rcept_dt"] < r0["rcept_dt"] and "(%s%s" % (yr.group(1), want) in r["report_nm"]), None)
    if not pv:
        return None
    doc = P.fetch_doc(pv["rcept_no"])
    tabs = FA._tables(doc) if doc else []
    for rows_, u, c in tabs:                          # 앞 보고서 표는 자기 합계와만 맞으면 된다 (이번 분기 합 검산으로 다시 확인)
        if names and len(rows_) >= 4 and rows_[0]:   # 새 읽기(seg_table2): 이번 보고서와 같은 부문 이름이 다 나오는 표
            for r in rows_[1:]:
                if r and any(SEG2_TOT.match(re.sub(r"\s+", "", x)) for x in r[:3]):
                    for x in r[1:]:
                        t = P.num(re.sub(r"\(\s*-?[\d.,]+\s*%\s*\)$", "", x.strip()))
                        if t and t > 0:
                            got = seg_table2([(rows_, u, c)], t * u)
                            if got and set(got[0]) == set(names):
                                return got
        if len(rows_) >= 4 and rows_[0] and SEGT_HEAD.match(re.sub(r"\s+", "", rows_[0][0])):
            for r in rows_[1:]:
                if r and SEGT_TOT.match(re.sub(r"\s+", "", r[0])):
                    xs = [re.sub(r"\(\s*[\d.,]+\s*%\s*\)$", "", x.strip()) for x in r[1:]]   # '160,844(100%)' — 괄호 속 비율은 뗀다 (한국컴퓨터 반기)
                    t = next((P.num(x) for x in xs if x not in ("", "-") and P.num(x) is not None), None)
                    got = seg_table([(rows_, u, c)], t * u) if t else None
                    if got:
                        return got
    return None


def doc_fallback(v, r0, annual, fa, ia, rows=None):
    """보고서 원문의 주석 표 — 합계가 손익계산서 숫자와 맞는 표만 쓴다.
    1) 이번 분기 보고서 원문에서 이번 분기 숫자와 맞는 표 → 그대로
    2) 없으면 최근 사업보고서 원문에서 연간 숫자와 맞는 표 → 그 비중으로 이번 분기를 나눈다"""
    import flow_audit as FA
    import probe_audit as P
    SGA_H = re.compile(r"^(판매비와관리비|판매비와일반관리비|판매관리비)(합계|계)?$")
    REV_H = re.compile(r"^(매출액|영업수익|수익|매출)(합계|계)?$")
    # 현금흐름표 조정 표 같은 엉뚱한 표가 합만 우연히 맞는 일을 막는다 — 판관비 계정 같지 않은 줄은 빼고(그러면 합이 안 맞아 탈락)
    BAD = re.compile(r"조정|증\s*\(?감|증가|감소|평가|처분|채무|채권|자산(?!\S*상각)|부채|현금|손상차손|외화|이자|배당|법인세|지분|파생|환산|환차|투자|차입|매출액|매출원가")
    SGA_DROP = re.compile(FA.SGA_DROP.pattern + "|" + BAD.pattern)   # '사용권자산상각비'·'무형자산상각비'는 판관비 계정이라 남긴다 (삼양홀딩스, 2026-12)
    SGA_OK = re.compile(r"급여|상여|퇴직|복리|감가|상각|수수료|광고|판매촉진|운반|임차|세금|공과|여비|교통|통신|소모품|접대|교육|보험|연구|개발|대손|차량|수선|용역|수도|광열|전력|도서|회의|포장|보관|견본|판매|인건|사용권|임금|경상|물류|유지|가스|연료|임대|로열티")   # 물류비가 판관비 절반인 회사(모나리자) 도
    def sga_ok(det):
        s = sum(x for _, x in det)
        return det and sum(x for n, x in det if SGA_OK.search(n)) >= s * 0.6
    # 영업비용 세부의 기준: 판관비 → (매출원가만 있으면) 매출 − 원가 − 영업이익 → (한 줄 '영업비용' 회사) 매출 − 영업이익
    opx_only = v.get("cogs") is None and v.get("sga") is None
    sga_t = v.get("sga")
    if not sga_t and v.get("rev") and v.get("op") is not None:
        sga_t = (v["rev"] - v["cogs"] - v["op"]) if v.get("cogs") is not None else (v["rev"] - v["op"])
    OPX_H = re.compile(r"^(영업비용|비용|판매비와관리비|판매비와일반관리비)(합계|계)?$")   # 영업비용 한 줄 회사도 주석은 '판매비와관리비' 표 (웹젠)
    weak_i = not v.get("items") or (v.get("items_from") and v.get("items_from") != "본문")
    want_i, want_s = weak_i and sga_t and sga_t > 0, not v.get("segs") or "비중" in (v.get("seg_note") or "")
    doc = P.fetch_doc(r0["rcept_no"])
    tabs = FA._tables(doc) if doc else []
    if tabs and v.get("src") == r0["rcept_no"] and v.get("end") and not v.get("ccy_note"):
        order = flow_extras.orders(tabs, v["end"])
        if order:
            v["orders"] = order
    if want_s and tabs:                           # 사업부문별 매출 표 ('주요 제품 현황' 등) — 이번 분기 그대로이거나, 누적이면 앞 보고서 누적을 뺀다
        tol = lambda a, b: abs(a - b) <= max(abs(b) * 0.0005, 5e6)      # noqa: E731
        got = seg_pick(tabs, v["rev"])
        if got:
            v["segs"] = [[n, x] for n, x in sorted(got[0].items(), key=lambda t: -t[1]) if x > 0]
            v.pop("seg_note", None); v["seg_from"] = "부문 표"; want_s = False
        elif v.get("cum_rev"):
            got = seg_pick(tabs, v["cum_rev"])
            if got and sum(1 for x in got[0].values() if x >= abs(v["cum_rev"]) * 0.01) >= 2:   # 누적 표 그대로 — 돈의 흐름 '누적' 보기 (합이 누적 매출과 맞은 표)
                v["cum_segs"] = [[n, x] for n, x in sorted(got[0].items(), key=lambda t: -t[1]) if x > 0]
            pv = prev_seg_table(r0, rows or [], set(got[0])) if got else None
            if got and pv and set(got[0]) == set(pv[0]):
                q = {n: got[0][n] - pv[0][n] for n in got[0]}
                if all(x >= 0 for x in q.values()) and tol(sum(q.values()) + (got[1] - pv[1]), v["rev"]) \
                        and sum(1 for x in q.values() if x >= abs(v["rev"]) * 0.01) >= 2:
                    v["segs"] = [[n, x] for n, x in sorted(q.items(), key=lambda t: -t[1]) if x > 0]
                    v.pop("seg_note", None); v["seg_from"] = "부문 표 누적 빼기"; want_s = False
                else:
                    v["seg_err"] = "부문 표 누적 빼기 검산 안 맞음"
    if want_s and tabs and v.get("rev"):          # 주석의 매출(수익) 구분 표 — 비상장 감사보고서와 같은 읽기 (합이 이번 분기 매출과 맞을 때만, 2026-12)
        sg = FA.note_segs(tabs, v["rev"])
        if sg:
            v["segs"] = sg
            v.pop("seg_note", None); v["seg_from"] = "주석 매출 표"; want_s = False
    if want_i and tabs:                           # 금액 칸을 여럿 본다 (분기보고서 주석: 3개월 · 누적 …) — 합계가 이번 기간 숫자와 맞는 칸만
        det = FA._breakdown(tabs, sga_t, OPX_H if opx_only else SGA_H, FA.SGA_KEEP, SGA_DROP, min_rows=4, cols=(0, 1, 2, 3))
        it = FA._group(det, sga_t, "기타 영업비용" if opx_only else "기타 판관비") if sga_ok(det) else []
        if it:
            v["items"], v["items_from"], want_i = it, "본문", False
    if want_i and tabs and rows:                  # 주석 표가 누적(1~9월)뿐이면 — 앞 보고서 누적 표를 빼서 이번 3개월 실제 값 (합이 이번 숫자와 맞을 때만)
        try:
            pdoc = prev_doc(r0, rows)
            if pdoc:
                hx = OPX_H if opx_only else SGA_H
                cur = FA._cands(tabs, hx, FA.SGA_KEEP, SGA_DROP)
                prv = FA._cands(FA._tables(pdoc), hx, FA.SGA_KEEP, SGA_DROP)
                det = FA._cum_diff(cur, prv, sga_t)
                it = FA._group(det, sga_t, "기타 영업비용" if opx_only else "기타 판관비") if det and sga_ok(det) else []
                if it:
                    v["items"], v["items_from"], want_i = it, "본문", False
                    v["items_how"] = "누적 빼기"
        except Exception as e:                      # noqa: BLE001
            v["items_err"] = str(e)[:100]
    if want_s and tabs:
        rv = FA._breakdown(tabs, v["rev"], REV_H, FA.REV_KEEP, FA.REV_DROP)
        sg = FA._segments([x for x in rv if not FA.REV_DROP.search(x[0])], v["rev"]) if rv else []
        if sg:
            v["segs"], want_s = sg, False
    if want_s and tabs and v.get("cum_rev"):      # 분기보고서 '매출 현황' 표는 대개 누적(1~9월) — 누적 매출과 합이 맞는 표의 비중으로 이번 분기를 나눈다
        sg = cum_seg_any(tabs, v["cum_rev"])        # 손익 주석 → 주석 매출 표 → 사업부문 표 (누적 표만 있는 회사 439곳, 2026-12)
        if sg and not v.get("cum_segs"):
            v["cum_segs"] = [[n, x] for n, x in sg]     # 누적 매출과 합이 맞는 누적 표 — 누적 보기에서는 실제 값
        if sg:
            exact = None
            try:                                    # 앞 보고서 누적을 빼서 이번 3개월 실제 값 (어림하지 않는다)
                pc = prev_cum_segs(r0, rows or [], [n for n, _ in sg])
                if pc:
                    q = [[n, x - pc[n]] for n, x in sg]
                    if all(x >= -abs(v["rev"]) * 0.002 for _, x in q) and abs(sum(x for _, x in q) - v["rev"]) <= abs(v["rev"]) * 0.005:
                        exact = [[n, max(0.0, x)] for n, x in q if x > 0]
            except Exception as e:                  # noqa: BLE001
                v["seg_err"] = str(e)[:100]
            if exact:
                v["segs"], want_s = exact, False
                v["seg_from"] = "누적 빼기"
                v.pop("seg_note", None)                 # 실제 값이니 '비중' 표시를 지운다 (두산·일동홀딩스: 남아 있어 카드에서 숨던 것)
            else:
                k = v["rev"] / v["cum_rev"]
                v["segs"], v["seg_note"], want_s = [[n, x * k] for n, x in sg], "매출 종류는 %s 누적 비중" % v.get("cum_lab", ""), False
    if not (want_i or want_s) or not annual:
        return
    a = annual[0]
    if a["rcept_no"] == r0["rcept_no"]:
        return
    av = None
    if ia:
        la = [n for n in fa if "lab-ko" in n]
        av = FX.from_instance(fa[ia[0]], fa[la[0]] if la else "", us=False)
    if not av:
        return
    doc = P.fetch_doc(a["rcept_no"])
    tabs = FA._tables(doc) if doc else []
    if not tabs:
        return
    if want_i and av.get("sga"):
        det = FA._breakdown(tabs, av["sga"], SGA_H, FA.SGA_KEEP, SGA_DROP, min_rows=4)
        it = FA._group(det, av["sga"], "기타 판관비") if sga_ok(det) else []
        if it:
            k = v["sga"] / av["sga"]
            v["items"], v["items_from"] = [[n, x * k] for n, x in it], "'%s년 연간 비중" % av["end"][2:4]
    if want_s and av.get("rev"):
        rv = FA._breakdown(tabs, av["rev"], REV_H, FA.REV_KEEP, FA.REV_DROP)
        sg = FA._segments([x for x in rv if not FA.REV_DROP.search(x[0])], av["rev"]) if rv else []
        if sg:
            k = v["rev"] / av["rev"]
            v["segs"], v["seg_note"] = [[n, x * k] for n, x in sg], "매출 종류는 '%s년 연간 비중" % av["end"][2:4]


def _us_files(cik, acc):
    base = U.SEC_ARCH % (int(cik), acc.replace("-", ""))
    idx = U.get_json(base + "index.json")
    names = [x.get("name", "") for x in ((idx or {}).get("directory", {}).get("item", []))]
    pick = lambda suf: next((n for n in names if n.endswith(suf)), None)      # noqa: E731
    inst, lab, cal = pick("_htm.xml"), pick("_lab.xml"), pick("_cal.xml")
    if not inst:
        return None
    raw = U.get(base + inst)
    if not raw:
        return None
    dec = lambda n: (U.get(base + n) or b"").decode("utf-8", "replace") if n else ""      # noqa: E731
    return raw.decode("utf-8", "replace"), dec(lab), dec(cal)


# ------------------------------------------------------------------ 미국: 실적 발표(8-K 2.02) 손익표 — 10-Q 가 나오기 전 며칠 동안
_MON = {m: i + 1 for i, m in enumerate(["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"])}
# 줄 이름 → 항목 (앞에 있을수록 먼저 고른다)
PR_ROWS = [("rev", [r"^total (net )?revenues?$", r"^total net sales and revenues?$", r"^(net )?revenues?$", r"^total net sales$", r"^net sales$", r"^sales$"]),
           ("cogs", [r"^(total )?cost of (net )?(revenues?|sales|goods sold|products sold|products and services|goods and services)( \(exclusive of .*\))?$", r"^cost of sales(, including .*)?$"]),
           ("gross", [r"^gross (profit|margin)$"]),
           ("rnd", [r"^research and development( expenses?)?$", r"^research, development and (related|engineering)( expenses?)?$"]),
           ("sga", [r"^(operating, )?(sales|selling), general,? and administrative( expenses?)?$"]),
           ("sm", [r"^(sales|selling) and marketing( expenses?)?$", r"^marketing and (sales|selling)( expenses?)?$"]),
           ("ga", [r"^general and administrative( expenses?)?$"]),
           ("opex", [r"^total operating expenses$"]),
           ("tce", [r"^total costs and expenses$"]),
           ("op", [r"^(total )?operating income( \(loss\))?$", r"^(income|earnings)( \(loss\))? from operations$", r"^operating (profit|earnings)$"]),
           ("pretax", [r"^(income|earnings)( \(loss\))? before (provision for )?income tax(es)?( expense)?$", r"^pre-?tax (income|earnings)$", r"^(income|earnings) (from continuing operations )?before (income )?taxes( on earnings)?$"]),
           ("tax", [r"^(provision for|\(?benefit from\)?) income tax(es)?$", r"^provision for \(benefit from\) income taxes$", r"^income tax (expense|provision)( \(benefit\))?$", r"^income taxes$", r"^provision for (income )?taxes( on earnings)?$"]),
           ("cni", [r"^consolidated net (income|earnings)$"]),
           ("nic", [r"^net (income|earnings) from continuing operations(, net of (income )?taxes)?$"]),
           ("ni", [r"^(consolidated )?net (income|earnings)( \(loss\))? attributable to (?!non).*$", r"^net (income|earnings)( \(loss\))?$"])]


def _cells(tr):
    out = []
    for td in re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", tr, re.S | re.I):
        t = re.sub(r"<[^>]+>", " ", td)
        t = re.sub(r"&nbsp;|&#160;|&#xa0;", " ", t, flags=re.I).replace("&amp;", "&").replace("&#8217;", "'").replace("&#8212;", "—")
        t = re.sub(r"\s+", " ", t).strip()
        if t and t not in ("$", ")", "%"):
            out.append(t)
    return out


def _num(t):
    m = re.fullmatch(r"\(?\$?\s*([\d,]+(?:\.\d+)?)\s*\)?", t)
    if not m:
        return None
    v = float(m.group(1).replace(",", ""))
    return -v if t.startswith("(") else v


def _txt(h):
    return re.sub(r"\s+", " ", re.sub(r"&nbsp;|&#160;|&#xa0;", " ", re.sub(r"<[^>]+>", " ", h), flags=re.I))


def pr_income(html):
    """실적 발표 자료의 손익계산서 표 → 이번 3개월 값. 서로 맞아떨어질 때만 돌려준다."""
    for tm in re.finditer(r"<table\b.*?</table>", html, re.S | re.I):
        before = _txt(html[max(0, tm.start() - 2500):tm.start()]).lower()
        first = _txt(tm.group(0)[:3000]).lower()                 # 표 첫 줄에 제목을 넣은 회사도 있다
        if not re.search(r"statements? of (consolidated )?(income|operations|earnings|current (and retained )?earnings)", before[-1200:] + " " + first[:600]):
            continue
        v = _pr_table(tm.group(0), before)
        if v:
            return v
    return None


PR_WHY = []


def _pr_table(tab, before):
    v = _pr_table1(tab, before)
    return v


def _pr_table1(tab, before):
    rows = [r for r in (_cells(tr) for tr in re.findall(r"<tr[^>]*>(.*?)</tr>", tab, re.S | re.I)) if r]   # 빈 줄은 뺀다
    W = PR_WHY.append
    head = " ".join(" ".join(r) for r in rows[:9]) + " " + before[-600:]
    if not re.search(r"three months|quarter ended|thirteen weeks|13 weeks|fourth quarter|third quarter|second quarter|first quarter", head, re.I):
        W(1); return None
    ht = " ".join(" ".join(r) for r in rows[:9])
    dm = re.search(r"(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{1,2})\b", ht, re.I)
    ym = re.search(r"\b(20\d\d)\b", ht[dm.end():]) if dm else None       # 'October 25, | October 26,' 다음 줄에 '2026 | 2025' 로 나뉜 표도 있다
    if not dm or not ym:
        W(2); return None
    end = date(int(ym.group(1)), _MON[dm.group(1).lower()], int(dm.group(2)))
    hb = head + " " + before[-1500:]
    unit = 1e6 if re.search(r"\bmillions\b", hb, re.I) else 1e3 if re.search(r"\bthousands\b|\$\s?000\b|\(000", hb, re.I) else None
    if not unit:
        W(3); return None
    cand = {}
    for c in rows:
        if len(c) < 2:
            continue
        lab = re.sub(r"\s*\(\d\)$|[:*]+$", "", c[0]).strip().lower()
        n = next((_num(x) for x in c[1:] if _num(x) is not None), None)
        if n is None:
            continue
        for key, rxs in PR_ROWS:
            for pri, rx in enumerate(rxs):
                if re.match(rx, lab) and (key not in cand or pri < cand[key][0]):
                    cand[key] = (pri, n * unit)
    v = {k: x[1] for k, x in cand.items()}
    if "sga" not in v and ("sm" in v or "ga" in v):
        v["sga"] = v.get("sm", 0) + v.get("ga", 0)
    if "ni" not in v and "cni" in v:
        v["ni"] = v["cni"]
    if any(x not in v for x in ("rev", "cogs", "op", "tax", "ni", "pretax")):
        W((4, sorted(v), unit)); return None
    tol = lambda a, b: abs(a - b) <= max(1.5 * unit, abs(b) * 0.002)      # noqa: E731
    gross = v.get("gross", v["rev"] - v["cogs"])
    if not tol(v["rev"] - v["cogs"], gross):
        W(5); return None                                             # 매출 − 원가 ≠ 매출총이익
    opex = v.get("opex", gross - v["op"])
    if "opex" in v and not tol(gross - opex, v["op"]):
        W(6); return None                                             # 총이익 − 영업비용 ≠ 영업이익
    if "tce" in v and not tol(v["rev"] - v["tce"], v["op"]):
        W(7); return None                                             # 매출 − 총비용 ≠ 영업이익
    if not (tol(v["pretax"] - v["tax"], v["ni"]) or any(k in v and tol(v["pretax"] - v["tax"], v[k]) for k in ("cni", "nic"))):
        W(8); return None                                             # 세전이익 − 법인세 ≠ 순이익
    if opex < 0 or v["rev"] <= 0:
        W(9); return None
    items = [["연구개발비", v["rnd"]]] if v.get("rnd") else []
    if v.get("sga"):
        items.append(["판매·관리비", v["sga"]])
    rest = opex - sum(x for _, x in items)
    if rest > max(abs(opex) * 0.01, 1.5 * unit):
        items.append(["기타 영업비용", rest])
    elif rest < -1.5 * unit:
        if -rest > abs(opex) * 0.03:
            W(10); return None                                         # 세부 합이 영업비용보다 크게 넘친다 — 표를 잘못 읽었다
        items = []                                              # 구조조정 환입 등 마이너스 항목이 있으면 세부 없이 영업비용 하나로
    return {"rev": v["rev"], "cogs": v["cogs"], "gross": gross, "rnd": v.get("rnd") or 0, "sga": v.get("sga") or 0,
            "op": v["op"], "tax": v["tax"], "ni": v["ni"], "items": items, "segs": [], "end": end.isoformat()}


_MON3 = r"(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?"


def pr_segs(html, rev, end):
    """실적 발표 자료의 부문·제품·지역별 매출 표 → 이번 3개월 값. 합이 손익표 매출과 딱 맞을 때만 (지어내지 않는다).
    rev 는 달러. 첫 숫자 칸이 이번 분기여야 한다 — 머리줄의 첫 날짜가 분기 끝날이거나, 첫 기간 말이 3개월·분기일 것.
    십억 달러로 반올림한 표는 쓰지 않는다 (백만·천 달러 표만)."""
    best = None
    for tm in re.finditer(r"<table\b.*?</table>", html, re.S | re.I):
        tab = tm.group(0)
        before = _txt(html[max(0, tm.start() - 1500):tm.start()]).lower()
        rows = [r for r in (_cells(tr) for tr in re.findall(r"<tr[^>]*>(.*?)</tr>", tab, re.S | re.I)) if r]
        if len(rows) < 3:
            continue
        ht = " ".join(" ".join(r) for r in rows[:6])
        if not re.search(r"revenue|net sales|sales", ht + " " + before[-500:], re.I):
            continue
        if re.search(r"statements? of (consolidated )?(income|operations|earnings)|balance sheets?|cash flows?", before[-400:] + " " + ht[:300], re.I):
            continue
        per = re.search(r"three months|thirteen weeks|13 weeks|quarter|six months|nine months|twelve months|twenty-six weeks|thirty-nine weeks|52 weeks|year ended|\bq[1-4]\b|\bfy\s?20\d\d\b", ht, re.I)
        if not per or re.match(r"six|nine|twelve|twenty|thirty|52|year|fy", per.group(0), re.I):
            continue                                   # 첫 칸이 누적·연간이면 안 된다
        dm = re.search(r"\b" + _MON3 + r"\s+(\d{1,2})\b", ht, re.I)
        ym = re.search(r"\b(20\d\d)\b", ht[dm.end():]) if dm else None
        if dm and ym:
            try:
                d0 = date(int(ym.group(1)), _MON[next(m for m in _MON if m.startswith(dm.group(1).lower()[:3]))], int(dm.group(2)))
            except (ValueError, StopIteration):
                continue
            if abs((d0 - date.fromisoformat(end)).days) > 3:
                continue                               # 첫 날짜가 이번 분기 끝날이 아니다
        hb = ht + " " + before[-800:]
        if re.search(r"\bbillions\b", ht, re.I):
            continue
        unit = 1e6 if re.search(r"\bmillions\b", hb, re.I) else 1e3 if re.search(r"\bthousands\b|\$\s?000\b|\(000", hb, re.I) else None
        if not unit:
            continue
        lines = []
        for c in rows:
            if len(c) < 2 or _num(c[0]) is not None or re.search(r"%|percent|growth|change", c[0], re.I):
                continue
            n = next((_num(x) for x in c[1:] if _num(x) is not None), None)
            if n is None:
                continue
            lines.append((re.sub(r"\s*\([a-z0-9]\)$|\s+\d$|[:*]+$", "", c[0]).strip(), n * unit))
        tol = max(1.5 * unit, abs(rev) * 0.0002)
        for i in range(len(lines)):                    # 연속한 줄 묶음 중 합이 매출과 맞고, 바로 아래 합계 줄도 매출과 같은 것
            acc, grp = 0.0, []
            for j in range(i, len(lines)):
                nm, x = lines[j]
                if re.match(r"^(total|net)( net)? (revenues?|sales)|^total$|^revenues?$|^net sales$", nm, re.I):
                    break
                acc += x; grp.append([nm, x])
                if len(grp) >= 2 and abs(acc - rev) <= tol and all(v > 0 for _, v in grp):
                    nxt = lines[j + 1] if j + 1 < len(lines) else None
                    if nxt and abs(nxt[1] - rev) <= tol and (best is None or _seg_score(grp) > _seg_score(best)):
                        best = list(grp)
    return best


_GEO = r"united states|u\.s\.|americas?|europe|emea|asia|china|japan|taiwan|korea|international|domestic|foreign|other countries|rest of (the )?world|canada|mexico|india|singapore|germany|united kingdom|apac|latin"


def _seg_score(g):
    geo = sum(1 for n, _ in g if re.search(_GEO, n, re.I)) >= max(1, len(g) // 2)
    return (0 if geo else 1, len(g))


SEG_VER = "6"                                   # 6: 옛 읽기 이름이 설명 글이면 새 읽기, 매출 실적 표 살림 · 5: 이름 칸 — 사업부문 칸 우선, 품목 칸이 설명 글이면 맨 앞 칸 · 3: 매출유형·품목 칸이 있는 표(행 병합)도 읽는다 · 2: 누적 매출 표 → 앞 보고서 누적을 빼서 3개월 실제 값 · 4: 새 읽기(seg_table2)
PR_VER = "5"                                    # 실적 발표 표 읽는 방식 — 바꾸면 그 카드를 다시 읽는다


def us_pr(cik, rc, old):
    """10-Q·10-K 보다 새로운 실적 발표(8-K 2.02)가 있으면 그 손익표로 카드를 만든다 — 10-Q 가 나오면 그걸로 바뀐다"""
    last_q = next((rc["filingDate"][i] for i, f in enumerate(rc["form"]) if f in ("10-Q", "10-K")), "")
    for i, f in enumerate(rc["form"]):
        if rc["filingDate"][i] <= last_q:
            return None
        if f != "8-K" or "2.02" not in (rc.get("items") or [""] * len(rc["form"]))[i]:
            continue
        acc = rc["accessionNumber"][i]
        if old and old.get("src") == acc and old.get("ver") == VER and old.get("prv") == PR_VER:
            return "SAME"
        base = U.SEC_ARCH % (int(cik), acc.replace("-", ""))
        idx = U.get_json(base + "index.json")
        names = [x.get("name", "") for x in ((idx or {}).get("directory", {}).get("item", []))]
        prim = rc["primaryDocument"][i]
        docs = [n for n in names if n.lower().endswith((".htm", ".html")) and n != prim and "index" not in n.lower()]
        docs.sort(key=lambda n: (0 if re.search(r"ex-?99|pr|press|earn", n, re.I) else 1, n))
        htmls = {}
        for n in docs[:3]:
            raw = U.get(base + n)
            htmls[n] = (raw or b"").decode("utf-8", "replace")
            v = pr_income(htmls[n])
            if not v:
                continue
            best = None
            for n2 in docs[:5]:                         # 부문·제품별 매출 — 손익표가 든 자료나 함께 낸 설명·보충 자료에서 (사업 구분 > 지역)
                if n2 not in htmls:
                    htmls[n2] = (U.get(base + n2) or b"").decode("utf-8", "replace")
                sg = pr_segs(htmls[n2], v["rev"], v["end"])
                if sg and (best is None or _seg_score(sg) > _seg_score(best)):
                    best = sg
            if best:
                v["segs"] = best
                v["seg_from"] = "실적발표"
                if _seg_score(best)[0] == 0:
                    v["seg_kind"] = "지역"
            end = date.fromisoformat(v["end"])
            try:
                oe = date.fromisoformat(old["end"]) if old else None
            except Exception:                       # noqa: BLE001
                oe = None
            st = oe + timedelta(days=1) if oe and 80 <= (end - oe).days <= 100 else end - timedelta(days=90)
            v["start"] = st.isoformat()
            v["period"] = FX.q_label(v["start"], v["end"])
            v["report"] = "실적발표 " + v["end"]
            v["src"] = acc
            v["prv"] = PR_VER
            v["pr"] = "8-K"                         # 실적 발표 기준 — 매출 구분은 10-Q 가 나오면 채운다
            return v
        FX.WHY = "실적 발표 손익표를 못 읽음 %s" % acc
        return None
    return None


def us_xbrl(cik, old=None):
    sub = U.get_json(U.SEC_SUBMIT % str(cik).zfill(10))
    if not sub:
        return None
    rc = sub["filings"]["recent"]
    try:
        p = us_pr(cik, rc, old)
    except Exception as e:                          # noqa: BLE001
        p, FX.WHY = None, "실적 발표 읽기 오류 %r" % e
    if p:
        return p
    for i, f in enumerate(rc["form"]):
        if f not in ("10-Q", "10-K"):
            continue
        acc = rc["accessionNumber"][i]
        if old and old.get("src") == acc and old.get("ver") == VER:
            return "SAME"
        got = _us_files(cik, acc)
        if not got:
            FX.WHY = "공시에 XBRL 파일 없음 %s" % acc
            return None
        v = FX.from_instance(got[0], got[1], us=True, caltext=got[2])
        if v:
            v["report"] = f + " " + rc["reportDate"][i]
            v["src"] = acc
            if not v.get("segs"):                     # 분기 보고서에 매출 종류가 없으면 최근 10-K 의 비중으로
                for k in range(i + (0 if f == "10-K" else 1), len(rc["form"])):
                    if rc["form"][k] != "10-K":
                        continue
                    try:
                        ga = got if k == i else _us_files(cik, rc["accessionNumber"][k])
                        av = FX.from_instance(ga[0], ga[1], us=True) if ga else None
                        if av and av.get("segs"):
                            r = v["rev"] / sum(x for _, x in av["segs"])
                            v["segs"] = [[n, x * r] for n, x in av["segs"]]
                            v["seg_note"] = "매출 종류는 연간(%s) 비중" % rc["reportDate"][k]
                            if av.get("seg_kind"):
                                v["seg_kind"] = av["seg_kind"]
                    except Exception:               # noqa: BLE001
                        pass
                    break
        return v
    return None


def kr_cum(rows, d, rc):
    """같은 보고서의 누적 칸(thstrm_add_amount — 1~9월 등)으로 누적 카드 숫자. 분기·반기 보고서만.
    매출·영업이익·순이익이 다 있고, 누적 매출 ≥ 이번 3개월 매출일 때만 (어림하지 않는다)."""
    if not rows or not d.get("end") or not d.get("start"):
        return None
    if (date.fromisoformat(d["end"]) - date.fromisoformat(d["start"])).days > 100:
        return None                                 # 연간 카드는 누적이 곧 그 카드
    rows = [r for r in rows if r.get("sj_div") in ("IS", "CIS")]

    def pick(k):
        for aid in KR_IDS[k]:
            for r in rows:
                if r.get("account_id") == aid:
                    v = num(r.get("thstrm_add_amount"))
                    if v is not None:
                        return v
        for nm in KR_NM[k]:
            for r in rows:
                if (r.get("account_nm") or "").replace(" ", "") == nm.replace(" ", ""):
                    v = num(r.get("thstrm_add_amount"))
                    if v is not None:
                        return v
        return None
    c = {k: pick(k) for k in KR_IDS}
    if not c.get("rev") or c.get("op") is None or c.get("ni") is None:
        return None
    u = 1e8 if abs(d["rev"]) < 1e9 else 1          # 카드는 억원
    c = {k: (round(v / 1e8, 1) if u == 1e8 else v) for k, v in c.items() if v is not None}
    if c["rev"] < d["rev"] * 0.999:
        return None
    if c.get("gross") is None and c.get("cogs") is not None:
        c["gross"] = round(c["rev"] - c["cogs"], 1)
    if c.get("cogs") is None and c.get("gross") is not None:
        c["cogs"] = round(c["rev"] - c["gross"], 1)
    end = date.fromisoformat(d["end"])
    n = {"11012": 6, "11014": 9}.get(rc)            # 반기보고서 6개월 · 3분기보고서 9개월 (회계연도가 4월에 시작하는 회사도 보고서 종류로)
    if not n:
        return None
    sm = (end.month - n) % 12 + 1
    sy = end.year if sm <= end.month else end.year - 1
    c["start"] = date(sy, sm, 1).isoformat()
    c["end"] = d["end"]
    c["lab"] = "%d~%d월" % (sm, end.month)
    if d.get("segs") and d.get("seg_note") and "누적 비중" in d["seg_note"]:
        pass                                        # 비중으로 나눈 매출 구분은 그리지 않는다 (화면도 같은 규칙)
    elif d.get("cum_segs"):
        c["segs"] = d["cum_segs"]
    return c


def xcheck_kr(code, corp, d):
    """DART 재무제표 API(fnlttSinglAcntAll) 로 같은 기간 매출·영업이익 — XBRL 원문과 다른 길이라 서로 검증이 된다"""
    if not d.get("end"):
        return {"err": "기간 없음"}
    end = date.fromisoformat(d["end"])
    days = (end - date.fromisoformat(d["start"])).days
    q = 0 if days > 100 else (end.month + 2) // 3
    rc = {1: "11013", 2: "11012", 3: "11014", 0: "11011", 4: "11011"}[q]
    rows = C.fetch_fs(corp, end.year, rc)
    src = d.get("src") or ""
    if src and (not rows or rows[0].get("rcept_no") != src):
        # 회계연도가 1~12월이 아닌 회사(6월·9월 결산 등)는 사업연도·보고서 번호가 달력과 달라 — 카드와 같은 보고서(접수번호)를 찾아 그걸로 맞춘다
        for yy in (end.year + 1, end.year, end.year - 1):
            hit = None
            for rc2 in ("11013", "11012", "11014", "11011"):
                r2 = C.fetch_fs(corp, yy, rc2)
                if r2 and r2[0].get("rcept_no") == src:
                    hit = (r2, rc2)
                    break
            if hit:
                rows, rc = hit
                q = 0 if rc == "11011" else q
                break
    if not rows:                                    # 전체 재무제표 API 가 비면 주요계정 API(fnlttSinglAcnt)로
        res = C.api_get("fnlttSinglAcnt.json", {"corp_code": corp, "bsns_year": str(end.year), "reprt_code": rc}) or {}
        al = res.get("list") or []
        rows = [r for r in al if r.get("fs_div") == "CFS"] or [r for r in al if r.get("fs_div") == "OFS"]
        if rows and any((r.get("currency") or "").upper() == "USD" for r in rows):
            try:
                C.to_krw(rows, end.year)
            except ValueError:
                return {"err": "환율 확인 필요"}
    if not rows:
        return {"err": "API 자료 없음"}
    o = {k: kr_pick(rows, k, q) for k in ("rev", "op", "ni")}
    if not o["rev"] or o["op"] is None:
        return {"err": "API 매출 없음"}
    try:
        if q in (2, 3) and d.get("src") and rows[0].get("rcept_no") == d.get("src"):
            cm = kr_cum(rows, d, rc)                      # 같은 보고서의 누적 칸 — 돈의 흐름 '누적' 보기
            if cm:
                d["cum"] = cm
    except Exception:                                   # noqa: BLE001
        pass
    return {"src": "DART API", "rev": round(o["rev"] / 1e8, 1), "op": round(o["op"] / 1e8, 1), "ni": None if o["ni"] is None else round(o["ni"] / 1e8, 1)}


def _same(a, b):
    """두 출처 숫자가 같은가 — 매출 0.5%, 영업이익 3%(또는 매출의 0.5%) 안"""
    if not b.get("rev"):
        return False
    if abs(a["rev"] - b["rev"]) > abs(b["rev"]) * 0.005 + 0.15:
        return False
    if b.get("op") is not None and abs(a["op"] - b["op"]) > max(abs(b["op"]) * 0.03, abs(b["rev"]) * 0.005) + 0.15:
        return False
    if b.get("ni") is not None and a.get("ni") is not None and abs(a["ni"] - b["ni"]) > max(abs(b["ni"]) * 0.03, abs(b["rev"]) * 0.005) + 0.15:
        return False                                # 순이익도 맞아야 한다 (지배주주 몫만 적은 경우 등)
    return True


def ext_check(code, d, m, days):
    """다른 탭 실적 자료(따로 수집한 것)와 같은 기간 숫자 비교 → ('ok'|'diff'|'none', 설명)"""
    p = {"US": os.path.join("data", "us", code + ".json"), "KR": os.path.join("data", code + ".json"),
         "UL": os.path.join("data", "unlisted", code + ".json")}[m]
    src = jl(p, {}) or {}
    rows = (src.get("annual") if days > 100 else src.get("quarterly")) or []
    if not rows:
        return "none", "비교할 실적 자료 없음"
    if m == "US":                                   # 미국은 회계 분기 번호가 달라 숫자로 찾는다
        return ("ok", "미국 실적 자료와 일치") if any(_same(d, r) for r in rows[-8:]) else ("diff", "미국 실적 자료와 다름")
    end = date.fromisoformat(d["end"])
    if days > 100:
        same = [r for r in rows if (r.get("y") or r.get("p")) == end.year]
    else:
        same = [r for r in rows if r.get("y") == end.year and r.get("q") == (end.month + 2) // 3]
    if not same or not same[0].get("rev"):
        return "none", "같은 기간 실적 자료 없음"
    return ("ok", "실적 자료와 일치") if _same(d, same[0]) else ("diff", "실적 자료와 다름 (매출 %s vs %s)" % (d["rev"], same[0]["rev"]))


SEC_REV = ["Revenues", "RevenueFromContractWithCustomerExcludingAssessedTax", "RevenueFromContractWithCustomerIncludingAssessedTax",
           "SalesRevenueNet", "RevenuesNetOfInterestExpense", "SalesRevenueGoodsNet", "RegulatedAndUnregulatedOperatingRevenue",
           "ElectricUtilityRevenue", "RevenuesExcludingInterestAndDividends", "OperatingLeasesIncomeStatementLeaseRevenue"]
SEC_NI = ["NetIncomeLoss", "ProfitLoss", "NetIncomeLossAvailableToCommonStockholdersBasic"]


def sec_check(code, d):
    """미국: SEC 가 정리한 XBRL 사실표(companyfacts)에서 같은 기간(시작·끝 날짜)의 매출·영업이익·순이익을 찾아 카드와 맞춰 본다.
    실적 탭은 순이익을 '전체(소수주주 몫 포함)'로, 카드는 '지배주주 몫'으로 적는 등 고르는 줄이 달라 어긋나는 회사가 있어서."""
    cik = (jl(os.path.join("data", "us", code + ".json"), {}) or {}).get("cik")
    cik = cik[0] if isinstance(cik, list) else cik
    if not cik or not d.get("start") or not d.get("end"):
        return False
    f = U.get_json(U.SEC_FACTS % str(int(cik)).zfill(10))
    g = ((f or {}).get("facts") or {}).get("us-gaap") or {}

    def vals(tags):
        out = []
        for t in tags:
            for u in ((g.get(t) or {}).get("units") or {}).get("USD", []):
                if u.get("start") == d["start"] and u.get("end") == d["end"]:
                    out.append(u["val"] / 1e6)
        return out
    near = lambda a, b, tol: abs(a - b) <= max(abs(b) * tol, 0.6)      # noqa: E731
    rv = vals(SEC_REV)
    if not rv or not any(near(d["rev"], x, 0.005) for x in rv):
        return False
    ov = vals(["OperatingIncomeLoss"])
    if ov and not any(near(d["op"], x, 0.01) for x in ov):
        return False
    nv = vals(SEC_NI)
    return bool(nv) and any(near(d["ni"], x, 0.01) for x in nv)


def verify(code, d, m, days):
    """올리기 전 검증 — 서로 다른 두 출처가 같은 숫자를 말할 때만 통과. → (통과?, 까닭)"""
    s, why = ext_check(code, d, m, days)
    xc = d.get("xcheck") or {}
    if s == "ok":
        return True, why
    if m == "US" and d.get("ni_all") is not None and abs(d["ni_all"] - d["ni"]) > 0.05:
        rows = ((jl(os.path.join("data", "us", code + ".json"), {}) or {}).get("quarterly") or [])[-8:]
        if any(_same(dict(d, ni=d["ni_all"]), r) for r in rows):
            return True, "매출·영업이익·순이익(소수주주 포함) 실적 탭과 일치 — 카드 순이익은 같은 공시의 지배주주 몫"
    if m == "US" and not d.get("pr"):
        try:
            if sec_check(code, d):
                return True, "SEC 사실표(companyfacts)와 같은 기간 매출·영업이익·순이익 일치"
        except Exception:                           # noqa: BLE001
            pass
    if m == "US" and d.get("pr"):                   # 10-Q 전 실적 발표 — 공시 손익표가 매출−원가=총이익, 총이익−영업비용=영업이익, 세전−법인세=순이익으로 맞아떨어진 것만 여기 온다
        return True, "실적 발표 손익표 검산 일치 (10-Q 나오면 다시 대조)"
    if xc.get("rev") and _same(d, xc):              # 실적 탭 자료가 아직 없거나 다르면 DART API(공식 재무제표)와 맞는지
        if s == "none":
            return True, "DART API 와 일치"
        r = ext_ratio(code, d, days)
        if r and 1 / 3 <= r <= 3:                   # 공시 원문·DART API 가 서로 맞고 실적 탭만 다르면 카드를 믿는다 (실적 탭 쪽 확인 대상)
            XTAB[code] = {"name": d.get("name"), "card_rev": d["rev"], "tab_ratio": round(r, 3)}
            return True, "DART API 와 일치 (실적 탭과는 다름)"
        return False, why + " · DART API 와는 일치하지만 실적 탭과 3배 넘게 달라(통화·단위) 보류"
    return False, why + ("" if not xc else " · DART API " + (xc.get("err") or "와 다름"))


HOLD = {}
PREV_HOLD = None


def tab_suspect(code, old):
    """카드와 실적 탭 같은 분기 숫자가 수백 배 다르면(달러 공시를 원화로 안 바꾼 옛 카드 등) 다시 받는다"""
    if not old or not old.get("end") or old.get("rev") is None:
        return False
    try:
        e = date.fromisoformat(old["end"])
    except Exception:                               # noqa: BLE001
        return False
    rows = (jl(os.path.join("data", code + ".json"), {}) or {}).get("quarterly") or []
    r = next((x for x in rows if x.get("y") == e.year and x.get("q") == (e.month + 2) // 3), None)
    if not r:
        return False
    for k in ("rev", "op"):
        a, b = old.get(k), r.get(k)
        if a is not None and b is not None and abs(b) >= 1 and abs(a) * 300 < abs(b):
            return True
    return False


def retry_allowed(failures, code, today):
    """같은 검증 실패로 매 실행마다 원문을 반복해서 받지 않는다."""
    prior = failures.get(code) or {}
    return not (prior.get("held") and prior.get("d") == today.isoformat())


def retry_held(code, pr, old):
    """지난번 검증을 못 넘어 보류된 회사는 매번 다시 받아 (고친 방식으로) 다시 검증한다"""
    global PREV_HOLD
    if PREV_HOLD is None:
        PREV_HOLD = set(((jl(os.path.join("data", "flow", "_hold.json"), {}) or {}).get("items") or {}).keys())
    if code in PREV_HOLD:
        return (1 if pr is None else pr), (dict(old, src=None) if old else old)
    return pr, old
XTAB = {}                                               # 카드·DART API 는 맞는데 실적 탭만 다른 회사 (실적 탭 점검용)


def ext_ratio(code, d, days):
    """카드 매출 ÷ 실적 탭 같은 기간 매출"""
    src = jl(os.path.join("data", code + ".json"), {}) or {}
    rows = (src.get("annual") if days > 100 else src.get("quarterly")) or []
    end = date.fromisoformat(d["end"])
    same = [r for r in rows if r.get("y") == end.year and (days > 100 or r.get("q") == (end.month + 2) // 3)]
    return d["rev"] / same[0]["rev"] if same and same[0].get("rev") else None


def usable(code):
    p = os.path.join(OUT, code + ".json")
    if not os.path.exists(p):
        return False
    d = json.load(open(p, encoding="utf-8"))
    rev, op = d.get("rev"), d.get("op")
    if not rev or rev <= 0 or op is None or op >= rev or d.get("ni") is None:      # 순이익이 없으면 그림이 끊긴다
        return False
    if not d.get("start") and d.get("y") and d.get("q"):          # 예전 방식(분기 번호만 있는 자료)
        d["start"], d["end"] = "%d-%02d-01" % (d["y"], d["q"] * 3 - 2), "%d-%02d-28" % (d["y"], d["q"] * 3)
    if not d.get("start") or not d.get("end"):
        return False
    cogs0 = d.get("cogs")
    if cogs0 is not None and cogs0 > rev and d.get("sga") is None and abs(rev - cogs0 - op) <= rev * 0.01:
        d = dict(d, cogs=None, gross=None)                         # '영업비용' 한 줄 공시 — 화면도 매출 → 영업비용 + 영업손실로 그린다
    if (d.get("cogs") or 0) > rev and d.get("gross") is not None and d.get("sga") is not None and abs(d["gross"] - d["sga"] - op) <= rev * 0.01:
        d = dict(d, __total=True)                                  # 원가가 매출보다 큰 적자 회사(채비) — 화면은 '총비용' 한 기둥으로 그린다
    g1, g2 = d.get("gross"), rev - (d.get("cogs") or 0)      # 카드(화면)와 같은 규칙으로 매출총이익을 고른다
    gross = g1 if g1 is not None else g2
    if g1 is not None and d.get("cogs") is not None and abs(g1 - g2) > rev * 0.01:
        gross = g1 if d.get("sga") is not None and abs(g1 - d["sga"] - op) <= rev * 0.01 else g2
    if not d.get("__total") and (gross - op < 0 or gross < 0 or gross > rev * 1.0001):      # 매출원가가 음수(환입)라 매출총이익이 매출보다 큰 건 그리지 않는다
        return False
    days = (date.fromisoformat(d["end"]) - date.fromisoformat(d["start"])).days
    if not (80 <= days <= 100 or 350 <= days <= 380):
        return False
    lim = 520 if (len(code) == 8 and code.isdigit()) else 200          # 비상장(감사보고서·연간)은 1년 넘게 기다린다
    if (TODAY - date.fromisoformat(d["end"])).days >= lim:              # 분기 끝 + 제출 기한(45~90일)보다 오래되면 뺌
        return False
    m = "UL" if (len(code) == 8 and code.isdigit()) else ("KR" if (len(code) == 6 and code[:1].isdigit()) else "US")
    ok, why = verify(code, d, m, days)
    if not ok:
        HOLD[code] = {"name": d.get("name"), "market": m, "why": why, "period": d.get("period")}
    return ok


def cross_ok(code, d, days):
    """국내 상장사 — 국내 실적 탭 자료(data/<코드>.json)의 같은 분기 매출과 크게 다르면(달러로 공시한 회사·단위 실수) 뺀다"""
    p = os.path.join("data", code + ".json")
    if not (len(code) == 6 and os.path.exists(p)) or days > 100:
        return True
    try:
        end = date.fromisoformat(d["end"])
        q = [x for x in (json.load(open(p, encoding="utf-8")).get("quarterly") or []) if x.get("y") == end.year and x.get("q") == (end.month + 2) // 3]
        if not q or not q[0].get("rev"):
            return True
        r = d["rev"] / q[0]["rev"]
        return 0.8 <= r <= 1.25
    except Exception:                                   # noqa: BLE001
        return True


def scaled(v, k):
    out = {}
    for a, b in v.items():
        if isinstance(b, (int, float)):
            out[a] = round(b / k, 1)
        elif a in ("segs", "items", "cum_segs", "regions"):
            out[a] = [[n, round(x / k, 1)] for n, x in b]
        else:
            out[a] = b
    return out


T0 = time.time()
MINUTES = float(os.environ.get("FLOW_MINUTES", "75"))      # 한 번 돌 때 쓸 시간 — 남은 회사는 다음 번에
DART_MAX = int(os.environ.get("FLOW_DART_MAX", "7000"))     # DART 하루 한도(2만)를 다른 수집기와 나눠 쓴다
# 정기 실행 한도는 collect_flow.yml에서 전달한다.
FLOW_DAY = int(os.environ.get("FLOW_DART_DAY", "2500"))
USAGE = os.path.join("data", "flow", "_dart_usage.json")


def kst_now():
    return datetime.utcnow() + timedelta(hours=9)


def used_today():
    with open(USAGE, encoding="utf-8") as f:
        used = json.load(f).get(kst_now().strftime("%Y-%m-%d"), 0)
    if type(used) is not int or used < 0:
        raise ValueError("돈의 흐름 DART 사용 기록 확인 필요")
    return used


def add_usage(n):
    day = kst_now().strftime("%Y-%m-%d")
    with open(USAGE, encoding="utf-8") as f:
        u = json.load(f)
    u = {k: v for k, v in u.items() if k >= (kst_now() - timedelta(days=7)).strftime("%Y-%m-%d")}
    u[day] = int(u.get(day, 0)) + int(n)
    with open(USAGE, "w", encoding="utf-8") as f:
        json.dump(u, f)
FAILP = os.path.join(OUT, "_fail.json")                     # 못 읽은 회사 — 1주일 뒤에 다시


def time_left():
    return time.time() - T0 < MINUTES * 60


def recent_kr(days=12):
    """최근 정기보고서(분기·반기·사업)를 낸 회사 corp_code → 가장 최근 접수번호 — 이 회사들만 새로 읽는다"""
    out = {}
    for p in range(1, 60):
        res = C.api_get("list.json", {"bgn_de": (TODAY - timedelta(days=days)).strftime("%Y%m%d"), "end_de": TODAY.strftime("%Y%m%d"),
                                      "pblntf_ty": "A", "page_no": p, "page_count": 100})
        if not res or res.get("status") != "000":
            break
        for r in res.get("list", []):
            cc, rn = r.get("corp_code"), r.get("rcept_no") or ""
            if rn > out.get(cc, ""):
                out[cc] = rn
        if p >= int(res.get("total_page") or 1):
            break
    for p in range(1, 30):                                   # 감사보고서(비상장)
        res = C.api_get("list.json", {"bgn_de": (TODAY - timedelta(days=days)).strftime("%Y%m%d"), "end_de": TODAY.strftime("%Y%m%d"),
                                      "pblntf_ty": "F", "page_no": p, "page_count": 100})
        if not res or res.get("status") != "000":
            break
        for r in res.get("list", []):
            cc, rn = r.get("corp_code"), r.get("rcept_no") or ""
            if rn > out.get(cc, ""):
                out[cc] = rn
        if p >= int(res.get("total_page") or 1):
            break
    return out


def recent_us(days=12):
    """최근 10-Q·10-K 를 낸 회사 CIK — SEC 날짜별 목록(form.YYYYMMDD.idx)"""
    out = set()
    for k in range(days + 1):
        d = TODAY - timedelta(days=k)
        if d.weekday() >= 5:
            continue
        try:                                        # 없는 날짜(휴일·아직 안 올라온 오늘)는 SEC 가 403 을 준다 — collect_us.get 은 403 이면 멈추므로 막는다
            raw = U.get("https://www.sec.gov/Archives/edgar/daily-index/%d/QTR%d/form.%s.idx" % (d.year, (d.month - 1) // 3 + 1, d.strftime("%Y%m%d")), tries=1)
        except SystemExit:
            raw = None
        if not raw:
            continue
        for line in raw.decode("latin-1").splitlines():
            if line.startswith(("10-Q ", "10-K ", "10-Q/A", "10-K/A", "8-K ")):
                m = re.search(r"\s(\d{3,10})\s+\d{4}-?\d{2}-?\d{2}\s", line)
                if m:
                    out.add(int(m.group(1)))
    return out


def jl(p, d=None):
    try:
        return json.load(open(p, encoding="utf-8"))
    except Exception:                               # noqa: BLE001
        return d


def items_off(d):
    """영업비용 세부 합이 영업비용(매출총이익 - 영업이익)과 1% 넘게 다르면 True"""
    try:
        g = d.get("gross") if d.get("gross") is not None else d["rev"] - (d.get("cogs") or 0)
        opex = g - d["op"]
        s = sum(v for _, v in d.get("items") or [])
        return opex > 0 and abs(s - opex) > opex * 0.01
    except Exception:                                   # noqa: BLE001
        return False


def save(code, d, market, name):
    d.update({"code": code, "name": name, "market": market, "updated": TODAY.isoformat(), "ver": VER})
    json.dump(d, open(os.path.join(OUT, code + ".json"), "w", encoding="utf-8"), ensure_ascii=False)


def work_kr(job):
    result = _work_kr(job)
    # 한도 때문에 미완료인 회사를 자료 없음으로 기록하면 일주일간 재시도하지 못한다.
    return result, C.ABORT


def _work_kr(job):
    """국내·비상장 한 곳 (다른 프로세스에서 돈다) → (job, d|None|'SAME', 까닭, 호출 수, 걸린 초)"""
    pr, _, mk, code, corp, old, name = job
    t0, c0 = time.time(), C._call_count
    try:
        ulmeta = (jl(os.path.join("data", "unlisted", code + ".json"), {}) or {}) if mk == "UL" else {}
        x = None
        if mk == "UL" and ulmeta.get("source") == "audit":
            # 감사보고서만 받던 비상장도 분기·반기·사업보고서를 내기 시작하면(한수원·빗썸·당근마켓 등) 그쪽이 더 새 기간이다 (2026-11)
            FX.WHY = ""
            x = kr_xbrl(corp, old if old and not str(old.get("report", "")).startswith("감사") else None)
            why = FX.WHY
            if isinstance(x, dict) and old and str(old.get("end", "")) > str(x.get("end", "")):
                x = None                                 # 정기보고서가 감사보고서보다 옛 기간이면 감사보고서로
            if not x:
                import flow_audit as FA
                x = FA.flow(code)
                why = FA.WHY
                if x and old and old.get("src") == x.get("src") and old.get("ver") == VER and old.get("uver") == UL_VER:
                    x = "SAME"
        else:
            FX.WHY = ""
            x = kr_xbrl(corp, old, foreign_fx.ISSUERS.get(code) if mk == "KR" else None)
            why = FX.WHY
            if not x and mk == "UL":
                # 사업보고서를 내는 비상장(두나무)인데 XBRL 에서 매출 기간을 못 찾으면 보고서 본문의 손익계산서로 (2026-12)
                import flow_audit as FA
                x = FA.flow(code)
                why = FA.WHY or why
        if x == "SAME":
            return job, "SAME", "", C._call_count - c0, time.time() - t0
        d = scaled(x, 1e8) if x else None
        if mk == "KR" and code in foreign_fx.ISSUERS:
            # 독립적으로 환산한 XBRL과 실적 탭의 같은 공시가 일치해야 갱신한다.
            src = jl(os.path.join("data", code + ".json"), {}) or {}
            quarter = d and (date.fromisoformat(d["end"]) - date.fromisoformat(d["start"])).days < 100
            rows = src.get("quarterly" if quarter else "annual") or []
            if (not d or not rows or rows[-1].get("receipt") != d.get("src")
                    or any(d.get(k) is None or d[k] != rows[-1].get(k) for k in foreign_fx.INCOME)
                    or old and old.get("end", "") > d["end"]):
                return job, None, "외화 공시 기간·금액 대조 필요", C._call_count - c0, time.time() - t0
            ytd = rows[-1].get("ytd")
            if ytd and ytd["src"] == d["src"]:
                d["cum"] = dict({k: ytd[k] for k in foreign_fx.INCOME},
                                start=d["end"][:4] + "-01-01", end=d["end"],
                                lab="1~%d월" % int(d["end"][5:7]))
                d["cum"].update(ytd.get("costs", {}))
        elif not d and mk == "KR":
            d = kr_one(code, corp)
        elif d and mk in ("KR", "UL") and x:          # 다른 길(DART 재무제표 API)로 같은 분기 매출·영업이익을 한 번 더 받아 맞춰 본다 (분기보고서를 내는 비상장도)
            try:
                d["xcheck"] = xcheck_kr(code, corp, d)
            except Exception as e:                  # noqa: BLE001
                d["xcheck"] = {"err": str(e)[:80]}
        if d:
            d["unit"] = "억원"
            d["docv"] = DOC_VER
            d["segv"] = SEG_VER
            if mk == "UL":
                d["uver"] = UL_VER
        return job, d, why, C._call_count - c0, time.time() - t0
    except Exception as e:                          # noqa: BLE001
        return job, None, "오류 %s" % e, C._call_count - c0, time.time() - t0


def work_us(job):
    pr, _, t, cik, old = job
    t0 = time.time()
    FX.WHY = ""
    try:
        x = us_xbrl(cik, old)
    except (Exception, SystemExit) as e:            # noqa: BLE001  (SEC 403 이면 collect_us.get 이 멈추려 한다 — 이 회사만 건너뛴다)
        x, FX.WHY = None, "오류 %r" % e
    if x == "SAME":
        return job, "SAME", "", time.time() - t0
    d = scaled(x, 1e6) if x else None
    if not d:
        try:
            d = us_one(t, cik)
        except (Exception, SystemExit):             # noqa: BLE001
            d = None
        if d:
            d["xbrl_err"] = FX.WHY or "까닭 모름"
    if d:
        d["unit"] = "백만달러"
        d["usver"] = US_VER
    return job, d, FX.WHY, time.time() - t0


def run_pool(fn, jobs, workers, on_done, budget_ok, budget=None):
    """여러 프로세스로 나눠 돌린다 — 시간이 다 되면 새 일은 넣지 않는다"""
    from concurrent.futures import ProcessPoolExecutor, wait, FIRST_COMPLETED
    it, live, n = iter(jobs), set(), 0
    init = dict(initializer=budget.install) if budget else {}
    with ProcessPoolExecutor(max_workers=workers, **init) as ex:
        while True:
            while len(live) < workers * 2 and budget_ok():
                j = next(it, None)
                if j is None:
                    break
                live.add(ex.submit(fn, j))
            if not live:
                break
            done, live = wait(live, return_when=FIRST_COMPLETED)
            for f in done:
                n += 1
                on_done(f.result())
    return n


def build_index():
    idx = {}
    HOLD.clear()
    XTAB.clear()
    for fn in os.listdir(OUT):
        if not fn.endswith(".json") or fn.startswith(("_", "index")):
            continue
        code = fn[:-5]
        if usable(code):
            d = jl(os.path.join(OUT, fn), {})
            m = d.get("market") or ("UL" if (len(code) == 8 and code.isdigit()) else "KR" if (len(code) == 6 and code[:1].isdigit()) else "US")
            idx[code] = {"n": d.get("name") or code, "m": m, "p": d.get("period")}
            g = (d.get("cum_segs") or d.get("segs")) if d.get("seg_kind") == "지역" else None
            if m == "KR" and g:                     # 지역별 매출 — 인포그래픽 '해외에서 버는 회사' (누적이 있으면 누적)
                idx[code]["g"] = [[x[0], round(x[1], 1)] for x in g if isinstance(x, list) and len(x) == 2 and x[1]]
                idx[code]["gl"] = d.get("cum_lab") if d.get("cum_segs") else d.get("period")
    json.dump({"updated": TODAY.isoformat(), "items": idx}, open(os.path.join(OUT, "index.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    json.dump({"updated": TODAY.isoformat(), "note": "카드·DART API 는 맞는데 국내 실적 탭 숫자가 다른 회사 — 실적 탭 점검 대상", "items": XTAB},
              open(os.path.join(OUT, "_tabdiff.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    json.dump({"updated": TODAY.isoformat(), "note": "두 출처가 같은 숫자를 말하지 않아 카드에 올리지 않은 회사", "items": HOLD},
              open(os.path.join(OUT, "_hold.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    return idx


class DartBudget:
    """작업 하나의 모든 프로세스가 요청 전에 같은 잔여 횟수를 확인한다."""
    def __init__(self, limit):
        self.left = multiprocessing.Value("i", limit)
        self.stopped = multiprocessing.Event()

    def take(self):
        with self.left.get_lock():
            if self.left.value <= 0 or self.stopped.is_set():
                return False
            self.left.value -= 1
            return True

    def install(self):
        C.reserve_call = self.take


def pass_budget(left):
    # 같은 Actions 작업에서 뒤따르는 국내 누적 단계에만 전달한다.
    if os.environ.get("GITHUB_ENV"):
        with open(os.environ["GITHUB_ENV"], "a", encoding="utf-8") as f:
            print("FLOW_DART_LEFT=%d" % max(0, left), file=f)


def run_dart(fn, limit, *, shared=True, step_max=None):
    """정기 흐름의 일일 잔여량과 개별 누적 단계의 상한을 따로 적용한다."""
    allowed = min(limit, step_max) if step_max is not None else limit
    if allowed <= 0:
        print("국내·비상장 DART 수집 보류 — 가용 예산 없음 또는 실적 수집 시간대. 기존 자료 유지")
        pass_budget(0)
        return
    budget = DartBudget(allowed)
    previous = C.reserve_call
    budget.install()
    try:
        try:
            fn(budget)
        except C.DartLimit:
            pass
        if C.ABORT:
            if not C.limited():
                raise RuntimeError(C.ABORT)
            print("::warning::DART 수집 보류 —", C.ABORT, "· 미완료 종목은 다음 실행에서 확인")
    finally:
        C.reserve_call = previous
        spent = allowed - budget.left.value
        if shared and spent:
            add_usage(spent)
        if shared or (C.limited() and C.ABORT != C.BUDGET_STOP):
            pass_budget(0 if C.ABORT and C.ABORT != C.BUDGET_STOP else limit - spent)


def main():
    if "--index-only" in sys.argv or "--us-only" in sys.argv:
        return collect_cards()
    workers = int(os.environ.get("FLOW_WORKERS", "6"))
    force = set(filter(None, re.split(r"[,\s]+", os.environ.get("FLOW_CODES", ""))))
    used = used_today()
    available = min(DART_MAX, FLOW_DAY - used)
    if force:
        # 기존 지정 수집의 예비 몫은 유지한다. DART 자체 제한은 항상 우선한다.
        count = len(force)
        available = max(available, min(300, 40 * count) + min(workers, count) * 12 + 1)
    elif kst_now().hour < 7 or available <= workers * 12:
        available = 0
    print("DART 오늘 쓴 %d · 이번에 쓸 수 있는 %d" % (used, available), flush=True)
    run_dart(collect_cards, available)
    if "--kr-only" not in sys.argv:
        collect_cards()


def collect_cards(budget=None):
    os.makedirs(OUT, exist_ok=True)
    if "--index-only" in sys.argv:
        print("카드 %d곳" % len(build_index()))
        return
    mc = json.load(open("data/mcap.json", encoding="utf-8"))["stocks"]
    mu = json.load(open("data/mcap_us.json", encoding="utf-8"))["stocks"]
    ul = (jl("data/unlisted/index.json", {}) or {}).get("companies", [])
    # 대상: 국내 상장 보통주 전부 · 미국 전부 · 비상장 탭 회사 전부 (시총 큰 순서로)
    kr = [c for c in sorted(mc, key=lambda c: -(mc[c].get("c") or 0)) if c.endswith("0") and mc[c].get("c")]
    us = sorted([t for t in mu if mu[t].get("c")], key=lambda t: -mu[t]["c"])
    try:                                                   # 시총 목록(나스닥 화면)에 빠진 미국 실적 회사도 (고프로·아이맥스·C3.ai 등 — 2026-12)
        for c in json.load(open("data/us/index.json", encoding="utf-8"))["companies"]:
            if c["code"] not in mu:
                us.append(c["code"])
    except Exception:                                      # noqa: BLE001
        pass
    if "--top" in sys.argv:
        n = int(sys.argv[sys.argv.index("--top") + 1]); kr, us, ul = kr[:n], us[:n], ul[:n]
    FORCE = set(x for x in re.split(r"[,\s]+", os.environ.get("FLOW_CODES", "")) if x)   # 손으로 몇 곳만 다시 (예: FLOW_CODES=053610)
    if FORCE:
        kr, us, ul = [c for c in kr if c in FORCE], [t for t in us if t in FORCE], [c for c in ul if c.get("code") in FORCE]
    failp = FAILP.replace(".json", "_us.json") if budget is None else FAILP
    fail = jl(failp, {}) or {}
    W = int(os.environ.get("FLOW_WORKERS", "6"))

    def skip_fail(k):
        f = fail.get(k)
        return f and (TODAY - date.fromisoformat(f["d"])).days < 7

    def stale(old):
        """다음 분기 보고서가 나왔어야 할 때가 지났는데 카드는 아직 예전 분기 (최근 12일 목록에서 빠진 회사도 놓치지 않게)"""
        try:
            end = date.fromisoformat(old["end"])
        except Exception:                           # noqa: BLE001
            return False
        if (old.get("chk") or "") >= (TODAY - timedelta(days=7)).isoformat():
            return False                            # 일주일 안에 확인했는데 새 보고서가 없었다
        return end + timedelta(days=92 + 50) < TODAY

    def need(key, old, recent_hit, latest=None):
        """0: 새 보고서 · 1: 아직 없음 · 2: 계산 방식이 바뀜 · None: 그대로"""
        if (fail.get(key) or {}).get("held"):
            return 1
        if old and old.get("ver") == VER and recent_hit and latest and old.get("src") == latest:
            return None                             # 최근 보고서를 이미 카드에 담았다 — 매일 다시 읽지 않는다
        if old and old.get("ver") == VER and recent_hit and TODAY.isoformat() in (old.get("updated"), old.get("chk")):
            return None                             # 오늘 이미 다시 읽었다 — 최근 공시가 카드에 못 들어가는 회사(정정·다른 기간)가 4시간마다 같은 일을 반복하지 않게 (2026-11)
        if old and old.get("ver") == VER and not recent_hit:
            return 1 if stale(old) else None       # 새 보고서 다음 차례
        if old and old.get("ver") == VER:
            return 0
        if not old:
            return None if skip_fail(key) else 1
        return 2 if not recent_hit else 0

    done = {"kr": 0, "us": 0, "ul": 0, "same": 0, "fail": 0, "sec": 0.0, "calls": 0}

    def finish(code, d, mk, name, why, old):
        if d == "SAME":
            fail.pop(code, None)
            if old:
                old["ver"] = VER
                old["chk"] = TODAY.isoformat()
                save(code, old, mk, old.get("name") or name)
            done["same"] += 1
        elif d:
            try:                                    # 새 숫자가 검증을 못 넘고 예전 카드는 검증된 것이면 예전 카드를 그대로 둔다
                days = (date.fromisoformat(d["end"]) - date.fromisoformat(d["start"])).days if d.get("end") and d.get("start") else 90
                held = not verify(code, d, mk, days)[0] and usable(code)
            except Exception:
                held = True
            if held:
                fail[code] = {"d": TODAY.isoformat(), "held": True, "why": "새 숫자 검증 보류"}
                done["fail"] += 1
                print("::warning::%s 새 숫자 검증 보류 · 기존 자료 유지" % code)
                return
            save(code, d, mk, name)
            fail.pop(code, None)
            done[{"KR": "kr", "UL": "ul", "US": "us"}[mk]] += 1
            print("  ok %s %s %s 매출 %s 영업 %s 순 %s 부문 %d 비용 %d %s" % (mk, code, name, d.get("rev"), d.get("op"), d.get("ni"),
                  len(d.get("segs") or []), len(d.get("items") or []), d.get("xbrl_err", "")), flush=True)
        else:
            if (fail.get(code) or {}).get("held"):
                fail[code]["d"] = TODAY.isoformat()
            else:
                fail[code] = {"d": TODAY.isoformat(), "why": why or "자료 없음"}
            done["fail"] += 1

    if budget is not None:
        C.API_KEY = C.get_key()
        cmap = C.load_corp_map()
        if C.ABORT:
            return
        rk = recent_kr()
        if C.ABORT:
            return
        print("최근 정기·감사보고서 낸 국내 회사 %d곳" % len(rk), flush=True)
        jobs = []
        for i, code in enumerate(kr):
            info = cmap.get(code)
            if not info:
                continue
            old = jl(os.path.join(OUT, code + ".json"))
            pr = need(code, old, info["corp_code"] in rk, rk.get(info["corp_code"]))
            pr, old = retry_held(code, pr, old)
            if FORCE:
                pr, old = 0, (dict(old, src=None) if old else None)   # 손으로 고른 회사는 무조건 다시
            if pr is None and tab_suspect(code, old):
                pr, old = 0, dict(old, src=None)
            if old and old.get("docv") != DOC_VER and (len(old.get("items") or []) < 2 or len(old.get("segs") or []) < 2):
                pr, old = 2, None                       # 매출 구분·판관비 세부가 없던 회사 — 보고서 원문에서 다시
            elif old and "비중" in (old.get("seg_note") or "") and old.get("docv") != DOC_VER and pr is None:
                pr, old = 2, dict(old, src=None)             # 다른 기간 비중으로 나눠 카드에 안 보이던 매출 구분 — 원문 주석 매출 표(DOC_VER 6)로 이번 기간 실제 값을 다시 찾는다 (더본코리아, 2026-12)
            elif old and "비중" in (old.get("seg_note") or "") and old.get("segv") != SEG_VER and pr is None:
                pr, old = 2, dict(old, src=None)             # 누적 비중으로 어림했던 매출 구분 — 앞 보고서 누적을 빼서 실제 값으로 다시
            elif old and old.get("segs") and re.search(r"표|누적", old.get("seg_from") or "") and old.get("segv") != SEG_VER and pr is None:
                pr, old = 2, dict(old, src=None)             # 원문 표로 읽은 매출 구분 — 이름 칸을 잘못 골랐을 수 있어 다시 (5: 품목 설명 대신 사업부문 이름)
            elif old and "xcheck" not in old and not usable(code):
                pr, old = (2 if pr is None else pr), None   # 아직 검증 못 한 카드 — DART API 로 맞춰 보려고 다시 (그대로 건너뛰지 않게)
            if FORCE:
                pr, old = 0, (dict(old, src=None) if old else None)   # 손으로 고른 곳은 무조건 다시 읽는다
            if pr is not None and (FORCE or retry_allowed(fail, code, TODAY)):
                jobs.append((pr, i, "KR", code, info["corp_code"], old, mc[code].get("n")))
        for i, c in enumerate(ul):
            old = jl(os.path.join(OUT, c["code"] + ".json"))
            pr = need(c["code"], old, c["code"] in rk, rk.get(c["code"]))
            pr, old = retry_held(c["code"], pr, old)
            if old and old.get("uver") != UL_VER:
                pr, old = -1, None                       # 비상장은 탭 회사 수가 적어 먼저 다시 읽는다
            if FORCE:
                pr, old = 0, (dict(old, src=None) if old else None)   # 손으로 고른 곳은 무조건 다시 읽는다 (예전 실패도)
            if pr is not None and (FORCE or retry_allowed(fail, c['code'], TODAY)):
                jobs.append((pr, i, "UL", c["code"], c["code"], old, c.get("name")))
        jobs.sort(key=lambda j: (j[0], j[1]))
        print("국내·비상장 할 일 %d곳 · 동시에 %d개" % (len(jobs), W), flush=True)

        def on_kr(r):
            result, abort = r
            job, d, why, calls, sec = result
            done["calls"] += calls; done["sec"] += sec
            if abort:
                budget.stopped.set()
                if not C.ABORT or (C.limited() and abort != C.BUDGET_STOP):
                    C.ABORT = abort
                return
            finish(job[3], d, job[2], job[6], why, job[5])
        if FORCE:
            W = max(1, min(W, len(jobs)))
        n = run_pool(work_kr, jobs, W, on_kr,
                     lambda: time_left() and not C.ABORT and budget.left.value > W * 12, budget)
        print("  국내 %d/%d곳 처리 · 한 곳 평균 %.1f초 · DART 호출 %d" % (n, len(jobs), done["sec"] / max(1, n), done["calls"]), flush=True)
    if budget is None and time_left():
        ru = recent_us()
        print("최근 10-Q·10-K 낸 미국 회사 %d곳" % len(ru), flush=True)
        jobs = []
        for i, t in enumerate(us):
            cik = (jl(os.path.join("data", "us", t + ".json"), {}) or {}).get("cik")
            if isinstance(cik, (list, tuple)):          # 여러 CIK 를 적어 둔 회사 — 첫 번째(본사)
                cik = cik[0] if cik else None
            try:
                cik = int(cik) if cik else None
            except (TypeError, ValueError):
                cik = None
            if not cik:
                continue
            old = jl(os.path.join(OUT, t + ".json"))
            pr = need(t, old, cik in ru)
            pr, old = retry_held(t, pr, old)
            if old and old.get("usver") != US_VER and (len(old.get("items") or []) < 2 or items_off(old) or old.get("frame") or not old.get("segs")):
                pr, old = 2, None                       # 영업비용 세부가 없던 회사 — 새 방식으로 다시
            if pr is not None and retry_allowed(fail, t, TODAY):
                jobs.append((pr, i, t, cik, old))
        jobs.sort(key=lambda j: (j[0], j[1]))
        print("미국 할 일 %d곳 · 동시에 %d개" % (len(jobs), min(W, 4)), flush=True)
        t_us = [0.0]

        def on_us(r):
            job, d, why, sec = r
            t_us[0] += sec
            finish(job[2], d, "US", (mu.get(job[2]) or {}).get("n") or job[2], why, job[4])
        n = run_pool(work_us, jobs, min(W, 4), on_us, time_left)      # SEC 는 초당 10번까지 — 4개면 넉넉
        print("  미국 %d/%d곳 처리 · 한 곳 평균 %.1f초" % (n, len(jobs), t_us[0] / max(1, n)), flush=True)
    json.dump(fail, open(failp, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    idx = build_index()
    print("끝: 국내 %(kr)d · 미국 %(us)d · 비상장 %(ul)d 새로 · 그대로 %(same)d · 실패 %(fail)d" % done, "· 카드 %d곳" % len(idx), flush=True)

if __name__ == "__main__":
    main()
