"""
국내 상장사 현금 보유액 · 순현금 — 인포그래픽 '현금 부자' · '시총 대비 순현금' · '회사 곳간'.

순현금 (정홍식 연구원 스몰캡 스터디 기준)
  = (현금및현금성자산 + 단기금융자산) - 이자 내는 빚(장·단기 차입금, 장·단기 사채 등)
  · 단기금융자산 = 유동자산 칸의 단기금융상품 · 단기투자자산 · 단기매매증권 · 유동 당기손익/상각후원가/기타포괄손익 금융자산
    (파생상품자산 · 기타금융자산(대부분 미수금·보증금) · 대여금은 빼고)
  · 이자 내는 빚 = 단기차입금 + 유동성장기차입금·유동성사채 + 사채 + 장기차입금 + 전환·교환·신주인수권부사채
    (리스부채는 넣지 않는다)
  · stfi 는 그중 '단기금융상품' 한 줄만 따로 (좁은 기준으로도 볼 수 있게)

자료: DART 단일회사 전체 재무제표 (fnlttSinglAcntAll) — 가장 최근 정기보고서, 연결 우선 · 없으면 별도.
같은 응답의 '전기말' 칸으로 작년 말 값도 같이 담는다.

검산 (하나라도 어긋나면 싣지 않는다):
  · 현금 보유액 ≤ 자산총계, 차입금 ≤ 부채총계, 모두 0 이상
  · '차입금' 합계 줄과 단기·장기 세부 줄이 함께 있으면 합계 줄은 뺀다 (두 번 세지 않게)

결과: data/cash.json  {"asof", "items": {종목코드: {n, p, end, fs, cash, stfi, debt, assets, liab, prev: {...}}}}  (단위 억 원)
실행: python3 -u collect_cash.py            (최근 보고서가 바뀐 회사만, 호출 상한 CASH_BUDGET)
      python3 -u collect_cash.py --all      (전부 다시)
"""
import json
import os
import re
import sys
import time
from datetime import datetime, timedelta, timezone

import collect as C
from market_integrity import save_json_files

OUT = os.path.join("data", "cash.json")
BUDGET = int(os.environ.get("CASH_BUDGET", "3000"))
LIMIT = float(os.environ.get("CASH_MIN", "80")) * 60
KST = timezone(timedelta(hours=9))
DUMP = [c for c in os.environ.get("CASH_DUMP", "").split(",") if c]   # 이 회사들 재무상태표 줄만 찍고 끝 (진단)
REP = [("11014", "3Q", "0930"), ("11012", "2Q", "0630"), ("11013", "1Q", "0331"), ("11011", "4Q", "1231")]

N = lambda s: re.sub(r"[\s()·ㆍ,]", "", s or "")
CASH_ID = {"ifrs-full_CashAndCashEquivalents"}
STFI_ID = {"dart_ShortTermDepositsNotClassifiedAsCashEquivalents", "ifrs-full_ShorttermDepositsNotClassifiedAsCashEquivalents"}
DEBT_RX = re.compile(r"차입금|차입부채|사채$|^(유동성)?장기부채$|^사채")
DEBT_NO = re.compile(r"할인|할증|이자|미지급|리스|충당|파생|전환권|상환권|부채성|보증|예수|계약|기타")
DEBT_ID = {"ifrs-full_ShorttermBorrowings", "ifrs-full_CurrentPortionOfLongtermBorrowings", "ifrs-full_LongtermBorrowings", "dart_BondsIssued",
           "ifrs-full_Borrowings", "ifrs-full_CurrentBorrowingsAndCurrentPortionOfNoncurrentBorrowings", "ifrs-full_NoncurrentPortionOfNoncurrentBorrowings",
           "dart_ShortTermBorrowings", "dart_LongTermBorrowingsGross", "dart_CurrentPortionOfBonds", "dart_CurrentPortionOfLongTermBorrowings",
           "ifrs-full_CurrentLoansReceivedAndCurrentPortionOfNoncurrentLoansReceived", "ifrs-full_NoncurrentPortionOfNoncurrentLoansReceived"}
DEBT_TOTAL = {"차입금", "차입금및사채", "사채및차입금", "차입부채"}
RULE = 5                                   # 검산 규칙이 바뀌면 올린다 — 옛 규칙 값은 다시 모은다
VAGUE = re.compile(r"^(단기|장기|유동|비유동)?금융부채$")
MIXED = re.compile(r"차입.*리스|리스.*차입")          # 성우하이텍: '리스부채를 포함한 차입금' — 빚과 리스를 나눌 수 없다
OTHER_FL = re.compile(r"기타.*금융부채")                # 한전·HD현대·LF: 차입금이 '기타 금융부채' 안에 있다
STFA_RX = re.compile(r"금융상품|금융자산|투자자산|매매증권")
STFA_NO = re.compile(r"파생|기타|대여|매출|미수|보증|장기|비유동|리스|사용권|관계|종속|공동")


FIN_BS = re.compile(r"보험계약부채|보험계약자산|예수부채|고객예탁금|투자계약부채|대출채권|예금부채|책임준비금|재보험계약")


def fin_like(rows):
    """증권·은행·보험 (또는 그런 자회사를 연결한 지주: 한화 → 한화생명, 다우기술 → 키움증권)
    재무상태표에 고객 돈 계정이 있거나 유동·비유동 구분이 없으면 현금·빚 뜻이 달라 뺀다"""
    bs = [N(r.get("account_nm")) for r in rows if (r.get("sj_div") or "") == "BS"]
    return bool(bs) and ("유동자산" not in bs or any(FIN_BS.search(n) for n in bs))


def amt(v):
    v = C.to_num(v)
    return None if v is None else v / 1e8


def parse(rows):
    """재무상태표 줄에서 이번·전기말 값. 못 맞추면 None"""
    bs = [r for r in rows if (r.get("sj_div") or "") == "BS"]
    if not bs:
        return None
    nms = [N(r.get("account_nm")) for r in bs]
    i0 = nms.index("유동자산") if "유동자산" in nms else -1
    i1 = nms.index("비유동자산") if "비유동자산" in nms else -1
    cur = set(range(i0 + 1, i1)) if 0 <= i0 < i1 else set()      # 유동자산 칸 (순서로 판단)
    out = {}
    for col, key in (("thstrm_amount", "now"), ("frmtrm_amount", "prev")):
        cash = stfi = assets = liab = None
        fa = []
        debt, names = 0.0, {}
        for i, r in enumerate(bs):
            nm, aid, v = N(r.get("account_nm")), r.get("account_id") or "", amt(r.get(col))
            if v is None:
                continue
            if aid in CASH_ID or nm == "현금및현금성자산":
                cash = v if cash is None else cash
            elif aid in STFI_ID or nm == "단기금융상품":
                stfi = (stfi or 0) + v
                fa.append((nm, v))
            elif STFA_RX.search(nm) and not STFA_NO.search(nm) and "noncurrent" not in aid.lower() and (i in cur or nm.startswith("단기") or ("Current" in aid and "Noncurrent" not in aid)):
                fa.append((nm, v))
            elif aid == "ifrs-full_Assets" or nm == "자산총계":
                assets = v
            elif aid == "ifrs-full_Liabilities" or nm == "부채총계":
                liab = v
            elif aid in DEBT_ID or (DEBT_RX.search(nm) and not DEBT_NO.search(nm)):
                names[nm] = names.get(nm, 0) + v
        for j, (n0, v0) in enumerate(fa):         # 에스제이엠홀딩스: '유동금융자산' = 아래 세부 줄 합 — 합계 줄만 남긴다
            rest = [x for k, x in enumerate(fa) if k != j]
            if rest and v0 and abs(sum(x[1] for x in rest) - v0) <= 0.01 * v0:
                fa = [(n0, v0)]
                break
        stfa, fa_names = sum(x[1] for x in fa), [x[0] for x in fa]
        tot = sum(v for k, v in names.items() if k in DEBT_TOTAL)
        det = sum(v for k, v in names.items() if k not in DEBT_TOTAL)
        if tot and det and abs(det - tot) <= 0.02 * tot:
            for k in DEBT_TOTAL:
                names.pop(k, None)              # 합계 줄 = 세부 줄 합이면 합계는 빼고 (DL처럼 '차입금및사채'가 비유동 한 줄이면 둘 다 센다)
        if not names and any(VAGUE.match(n) for n in nms):
            return None if key == "now" else out   # 차입금이 '금융부채' 한 줄에 섞여 있으면 빚을 확인 못 함 — 싣지 않는다
        if any(MIXED.search(n) for n in nms):
            return None if key == "now" else out
        other = sum(amt(r.get(col)) or 0 for r in bs if OTHER_FL.search(N(r.get("account_nm"))))
        if not names and liab and other > 0.05 * liab:
            return None if key == "now" else out   # 빚 줄이 없는데 '기타 금융부채'가 크면 그 안에 차입금이 있을 수 있다 — 싣지 않는다
        debt = sum(names.values())
        if cash is None or assets is None or liab is None:
            return None if key == "now" else out
        if cash < 0 or stfa < 0 or debt < 0 or cash + stfa > assets * 1.0001 or debt > liab * 1.0001:
            return None if key == "now" else out
        out[key] = {"cash": round(cash, 1), "stfi": round(stfi or 0, 1), "stfa": round(stfa, 1), "fa_items": fa_names, "debt": round(debt, 1), "assets": round(assets, 1), "liab": round(liab, 1),
                    "debt_items": sorted(names)}
    return out


class Deferred(Exception):
    """정상적인 자료 없음과 구별한다. 다음 실행에서 다시 확인할 수 있게 한다."""


def latest(corp, year):
    """최근 보고서부터 조회한다. OpenDART의 정상 미조회(013)만 다른 구분·기간으로 넘어간다."""
    for y, (rc, tag, md) in [(year, r) for r in REP[:3]] + [(year - 1, REP[3])]:
        for fs in ("CFS", "OFS"):
            remaining = BUDGET - C._call_count
            if remaining <= 0 or C.ABORT:
                raise Deferred
            params = {"corp_code": corp, "bsns_year": str(y), "reprt_code": rc, "fs_div": fs}
            res = C.api_get("fnlttSinglAcntAll.json", params, tries=min(3, remaining))
            if not isinstance(res, dict) or C.ABORT:
                raise Deferred
            if res.get("status") == "013":
                continue
            rows = res.get("list")
            if (res.get("status") != "000" or not isinstance(rows, list) or not rows
                    or not all(isinstance(r, dict) for r in rows)):
                raise Deferred
            if any(str(r[k]) != v for r in rows for k, v in params.items() if k in r):
                raise Deferred
            if any((r.get("currency") or "").upper() == "USD" for r in rows):
                try:
                    C.to_krw(rows, y)
                except ValueError as error:
                    raise Deferred from error
            return y, tag, md, fs, rows
    return None


def main():
    C.API_KEY = C.get_key()
    cm = C.load_corp_map()
    with open(os.path.join("data", "index.json"), encoding="utf-8") as stream:
        idx = json.load(stream)
    codes = [c["code"] for c in idx.get("companies", []) if c.get("code") in cm]
    items = {}
    if os.path.exists(OUT):
        with open(OUT, encoding="utf-8") as stream:
            items = json.load(stream)["items"]
    now = datetime.now(KST)
    year = now.year
    t0 = time.time()
    n = {"넣음": 0, "그대로": 0, "자료 없음": 0, "검산 어긋남": 0}
    allm = "--all" in sys.argv
    # 최근 보고서가 바뀌었을 수 있는 회사부터: 저장된 보고서가 오래된 순
    codes.sort(key=lambda c: (items.get(c, {}).get("r") == RULE, items.get(c, {}).get("end", "0"), c))   # 새 기준으로 안 본 회사부터
    if DUMP:
        codes = [c for c in DUMP if c in cm]
    for code in codes:
        if C._call_count >= BUDGET or C.ABORT or time.time() - t0 > LIMIT:
            break
        it = items.get(code)
        if it and it.get("r") == RULE and not allm and not DUMP and it.get("checked", "") >= (now - timedelta(days=6)).strftime("%Y%m%d"):
            n["그대로"] += 1
            continue
        try:
            got = latest(cm[code]["corp_code"], year)
        except Deferred:
            n["조회 보류"] = n.get("조회 보류", 0) + 1
            continue
        if not got:
            n["자료 없음"] += 1
            if it:
                it["checked"] = now.strftime("%Y%m%d")
            continue
        y, tag, md, fs, rows = got
        if DUMP:
            print("==", code, cm[code]["name"], y, tag, fs)
            for r in rows:
                if (r.get("sj_div") or "") == "BS":
                    print("  ", r.get("account_id"), "|", r.get("account_nm"), "|", r.get("thstrm_amount"))
            continue
        # 이전 보고서나 같은 기간 별도 자료만 응답한 경우 기존 연결 실적을 유지한다.
        end = "%d%s" % (y, md)
        if it and (end < it.get("end", "") or
                   (end == it.get("end") and it.get("fs") == "CFS" and fs == "OFS")):
            n["기간·연결 보류"] = n.get("기간·연결 보류", 0) + 1
            continue
        if C.is_financial(rows) or fin_like(rows):                    # 증권·은행·보험은 고객 돈이 섞여 '현금·빚'이 다른 뜻 — 빼기
            n["금융사 뺌"] = n.get("금융사 뺌", 0) + 1
            items.pop(code, None)
            continue
        v = parse(rows)
        if not v or "now" not in v:
            n["검산 어긋남"] += 1
            print("  어긋남", code, cm[code]["name"], y, tag, flush=True)
            continue
        rec = dict(v["now"], n=cm[code]["name"], p="%d.%s" % (y, tag), end=end, fs=fs, checked=now.strftime("%Y%m%d"), r=RULE)
        if "prev" in v:
            rec["prev"] = dict(v["prev"], end="%d1231" % (y - 1))
        items[code] = rec
        n["넣음"] += 1
    if DUMP:
        return
    held = n.get("조회 보류", 0) + n.get("기간·연결 보류", 0) + n["검산 어긋남"]
    if held:
        print("::warning::현금 수집 보류 %d곳 · 기존 값과 확인일 보존" % held)
        if not (n["넣음"] or n["자료 없음"] or n.get("금융사 뺌")):
            return
    items = {k: v for k, v in items.items() if v.get("r") == RULE}   # 예전 기준으로 모은 값은 싣지 않는다 (금융 자회사·빚 줄 고친 뒤)
    save_json_files({OUT: {"v": 2, "asof": now.strftime("%Y%m%d"), "rule": "순현금=(현금및현금성자산+단기금융자산)-이자 내는 빚(장·단기 차입금·사채, 리스부채 빼고) · 정홍식 스몰캡 스터디 기준 · 억 원",
                           "items": items}})
    print("현금 끝:", n, "· 모두", len(items), "곳 · DART 호출", C._call_count, "·", int(time.time() - t0), "초")


if __name__ == "__main__":
    main()
