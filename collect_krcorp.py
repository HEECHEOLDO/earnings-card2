#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""국내 상장사가 직접 들고 있는 다른 상장사 주식 → data/krcorp.json  (포트폴리오 탭 '국내 기업', 2026-12)

  python3 collect_krcorp.py                 목록(krcorp_list.txt) 전부 — 새 정기보고서가 나온 회사만 다시
  python3 collect_krcorp.py 004700 035890   몇 곳만 (목록에 없어도 된다 · 결과를 화면에 찍는다)
  python3 collect_krcorp.py --force         이미 받은 보고서여도 다시

출처: 금융감독원 DART 오픈API otrCprInvstmntSttus (정기보고서 '타법인 출자 현황')
  · 출자한 법인 이름을 국내 상장사 이름과 맞춰, 상장사만 고른다 (비상장 자회사·조합 등은 뺀다)
  · 금액 = 보고서 기말 주식 수 × 보고서 기준일(또는 그 전 마지막 거래일) 종가 (data/krx)
    장부가(지분법 등)는 회사마다 매기는 법이 달라, 미국 13F 처럼 시가로 맞춘다
  · 비중 = 이 상장 종목들끼리 나눈 값
보고서에 기말 주식 수가 없거나 이름이 상장사와 안 맞는 줄은 쓰지 않는다 (어림하지 않는다).
키: DART_API_KEY 또는 key.txt (collect.py 와 같다)
"""
import glob
import json
import os
import re
import time
import sys
from datetime import date

import collect as C
import collect_holders as H

LIST = "krcorp_list.txt"
OUT = os.path.join("data", "krcorp.json")
KRX = os.path.join("data", "krx")


def load_list():
    out = []
    for line in open(LIST, encoding="utf-8"):
        line = line.split("#")[0].strip()
        if not line:
            continue
        p = [x.strip() for x in line.split("|")]
        if re.fullmatch(r"\d{6}", p[0]):
            out.append((p[0], p[1] if len(p) > 1 and p[1] else None))
    return out


# 보고서에 한글로 풀어 쓴 영문 회사 이름 (케이티 = KT · 네이버 = NAVER · 엘에스일렉트릭 = LS ELECTRIC)
KO_SPELL = [("에스케이", "SK"), ("엘지", "LG"), ("케이티앤지", "KT&G"), ("케이티", "KT"), ("지에스", "GS"), ("씨제이", "CJ"), ("엘에스", "LS"),
            ("케이비", "KB"), ("디비", "DB"), ("에이치디", "HD"), ("에이치엘", "HL"), ("비엔케이", "BNK"), ("제이비", "JB"), ("엔에이치", "NH"),
            ("에스원", "에스원"), ("네이버", "NAVER"), ("포스코홀딩스", "POSCO홀딩스"), ("케이씨씨", "KCC"), ("오씨아이", "OCI")]
ALIAS = {"신한금융지주": "신한지주", "신한금융지주회사": "신한지주", "한국전력공사": "한국전력", "한국단자공업": "한국단자", "케이티앤지": "KT&G", "에스케이텔레콤": "SK텔레콤",
         "삼성화재": "삼성화재해상보험", "기업은행": "기업은행", "중소기업은행": "기업은행", "현대자동차": "현대차", "기아자동차": "기아",
         "LS일렉트릭": "LSELECTRIC", "엘에스일렉트릭": "LSELECTRIC", "한진칼": "한진칼", "대한항공": "대한항공", "NAVER": "NAVER"}
SHARE_TAG = re.compile(r"\(?\s*(상장|보통주|우선주|전환우선주|상환전환우선주|RCPS|CPS|CB|BW|구주|신주|주\s*\d[\d,\s]*\)?|\*\s*\d*)\s*\)?|\(\s*現[^)]*\)|\(\s*구[,\s][^)]*\)", re.I)


JUNK_TAG = re.compile(r"\(\s*기타법인\s*\)|\(\s*단순투자\s*\)|\s*투자의\s*건$|\s*의\s*건$|(?<=[가-힣])\s*\d+$")


def norm(s):
    s = (s or "").replace("㈜", "").replace("(주)", "").replace("주식회사", "").replace("(株)", "")
    s = SHARE_TAG.sub("", s)
    s = JUNK_TAG.sub("", s.strip())
    s = re.sub(r"\s+|\*|\(주\d*\)|주\d\)|\(\s*\)", "", s)
    s = ALIAS.get(s, s)
    for a, b in KO_SPELL:
        if s.startswith(a):
            s = b + s[len(a):]
            break
    s = ALIAS.get(s, s)
    return s.lower()


def listed_names():
    """상장사 이름 → 종목코드 (보통주만 · 회사명 그대로와 흔한 다른 표기)"""
    mc = json.load(open(os.path.join("data", "mcap.json"), encoding="utf-8"))["stocks"]
    m = {}
    for code, v in mc.items():
        if not code.endswith("0"):
            continue
        nm = norm(v.get("n"))
        if nm:
            m.setdefault(nm, code)
    return m, mc


def close_on(asof):
    """asof(yyyy-mm-dd) 또는 그 전 마지막 거래일 종가 표"""
    want = asof.replace("-", "")
    days = sorted(os.path.basename(f)[:8] for f in glob.glob(os.path.join(KRX, "2*.json")))
    days = [d for d in days if d <= want]
    for d in reversed(days[-10:]):
        try:
            c = json.load(open(os.path.join(KRX, d + ".json"), encoding="utf-8")).get("c") or {}
        except Exception:                          # noqa: BLE001
            continue
        if c:
            return d, c
    return None, {}


def one(code, cm, names, today):
    corp = cm[code]["corp_code"]
    rows, rep = None, None                         # 3분기 보고서는 '-' 만 적는 회사가 많다 → 그 전 보고서 (나왔을 수 있는 최근 3개까지만)
    newest = H.newest_possible(today)
    first = None                                   # 가장 새 보고서 (표를 '기재하지 않음'으로 비운 것)
    for y, rc, nm_, asof_ in [c for c in H.candidates(today) if c[3] <= newest][:3]:
        rr = H.rows_of(C.api_get("otrCprInvstmntSttus.json", {"corp_code": corp, "bsns_year": y, "reprt_code": rc}))
        if rr and has_rows(rr):
            rows, rep = rr, (y, rc, nm_, asof_)
            break
        if rr and first is None and rr[0].get("rcept_no"):
            first = (rr[0]["rcept_no"], (y, rc, nm_, asof_))
    if first and rows:
        # 3분기보고서 '타법인출자 현황'은 '분기보고서에 기재하지 않습니다'가 많다 → 같은 보고서 재무제표 주석의
        # '기타포괄손익-공정가치측정금융자산 · 당기손익-공정가치측정금융자산 내역'(회사명 · 당분기말 장부가액)으로 더 새 값
        try:
            nr = note_rows(first[0])
        except Exception:                          # noqa: BLE001
            nr = []
        # 주석 표가 정말 '종목' 표인지: 이름 대부분(60%)이 상장사·반기 보고서의 출자 회사·미국 상장사와 맞아야 쓴다
        # (현대모비스 '매입채무및기타채무' · 삼성물산 '기말금액' 같은 계정·증감 표를 막는다)
        known = set(norm(r.get("inv_prm")) for r in rows)
        hit = [g for g in nr if norm(g["inv_prm"]) in known or names.get(norm(g["inv_prm"])) or foreign(g["inv_prm"], "투자", None) or g["inv_prm"] == "기타"]
        if len(nr) >= 3 and len(hit) >= max(3, 0.6 * len(nr)):
            rows, rep = nr, first[1]
    if not rows:
        return None, "타법인 출자 현황 없음"
    y, rc, rname, asof = rep
    if os.environ.get("KRCORP_DEBUG"):
        for r in rows:
            print("   raw", rep[2], r.get("inv_prm"), r.get("invstmnt_purps"), r.get("trmend_blce_qy"), r.get("trmend_blce_qota_rt"), r.get("trmend_blce_acntbk_amount"))
    day, close = close_on(asof)
    if not close:
        return None, "기준일 종가 없음 (%s)" % asof
    hold, skipped = {}, []
    for r in rows:
        nm = (r.get("inv_prm") or "").strip()
        if not nm or nm in ("합계", "계", "-"):
            continue
        tcode = names.get(norm(nm))
        sh = H.n(r.get("trmend_blce_qy"))
        purp, pct0 = (r.get("invstmnt_purps") or ""), H.n(r.get("trmend_blce_qota_rt"))
        if CTRL.search(purp) or (pct0 is not None and pct0 >= 20):
            continue                               # 경영참여·계열사 지분은 '주식 투자'가 아니다 (지주회사가 자회사를 든 것) — 뺀다
        if not tcode and ko_ticker(nm):          # 해외 상장사를 한글로 적은 줄 ('엔비디아') — 미국 13F 탭의 한글 이름과 맞춘다
            kt = ko_ticker(nm)
            bv = H.n(r.get("trmend_blce_acntbk_amount"))
            if bv and bv > 0 and not CTRL.search(purp):
                h = hold.setdefault("us:" + kt, {"code": None, "name": nm.strip(), "logo": kt, "raw": nm, "shares": 0, "pct": None, "value": 0})
                h["shares"] += int(sh or 0); h["value"] += bv
            continue
        if not tcode:
            fx = foreign(nm, r.get("invstmnt_purps") or "", H.n(r.get("trmend_blce_qota_rt")))   # 해외 주식·ETF (Apple · Berkshire · Vanguard S&P 500) — 장부가 = 기말 공정가치
            bv = H.n(r.get("trmend_blce_acntbk_amount"))
            if fx and bv and bv > 0 and ((sh and sh > 0) or r.get("_fv")):
                h = hold.setdefault("us:" + nm, {"code": None, "name": fx[0], "logo": fx[1], "raw": nm, "shares": 0, "pct": None, "value": 0})
                h["shares"] += int(sh or 0); h["value"] += bv
            elif bv and bv > 0 and not FUNDLIKE.search(nm.upper()) and not NOT_STOCK.search(nm) and not re.search(r"\(\s*nasdaq|nyse", nm, re.I):
                # 비상장 회사 지분 (SK텔레콤 → Anthropic) — 장부가(공정가치). 조합·펀드·공제조합 출자는 주식이 아니라 뺀다
                cn = clean_ul(nm)
                if same_group(cm[code]["name"], cn):
                    continue                       # 같은 그룹 비상장 계열사 (SK → SK스페셜티)
                h = hold.setdefault("ul:" + cn, {"code": None, "name": PRIVATE_NAME.get(cn.lower(), cn), "logo": PRIVATE_LOGO.get(re.sub(r"\s+", " ", PRIVATE_NAME.get(cn.lower(), cn)).lower()) or PRIVATE_LOGO.get(cn.lower()), "raw": nm,
                                                 "shares": 0, "pct": None, "value": 0, "ul": True})
                h["shares"] += int(sh or 0); h["value"] += bv
            continue
        if tcode == code:
            continue                               # 자기 회사 (자기주식을 적은 회사)
        if r.get("_fv"):                           # 주석 표: 주식 수 없이 당분기말 장부가(공정가치 = 그날 시가)
            if same_group(cm[code]["name"], names_back(tcode)):
                continue
            bv = H.n(r.get("trmend_blce_acntbk_amount"))
            if bv and bv > 0:
                h = hold.setdefault(tcode, {"code": tcode, "shares": 0, "pct": None, "value": 0, "fv": True})
                h["value"] += bv
            continue
        if not sh or sh <= 0:
            skipped.append(nm + " (기말 주식 수 없음)")
            continue
        px = close.get(tcode)
        if not px:
            skipped.append(nm + " (종가 없음)")
            continue
        if same_group(cm[code]["name"], names_back(tcode)):
            continue                               # 같은 그룹 회사 (한화시스템→한화오션 · HLB생명과학→HLB) — 투자가 아니라 계열 지분
        bv = H.n(r.get("trmend_blce_acntbk_amount"))
        if bv and bv > 0 and not (0.2 <= sh * px / bv <= 5):
            skipped.append(nm + " (주식 수 × 종가 %.0f억 ≠ 장부가 %.0f억)" % (sh * px / 1e8, bv / 1e8))
            continue                               # 주식 수 칸에 금액을 적는 등 단위가 다른 보고서 (휴메딕스 3,800조 원) — 어림하지 않고 뺀다
        h = hold.setdefault(tcode, {"code": tcode, "shares": 0, "pct": None})
        h["shares"] += int(sh)
        pct = H.n(r.get("trmend_blce_qota_rt"))
        if pct is not None:
            h["pct"] = round((h["pct"] or 0) + pct, 2)
        h["price"] = px
    if not hold:
        return None, "상장사 출자 없음"
    tot = 0
    for h in hold.values():
        if h.get("code") and not h.get("fv"):
            h["value"] = h["shares"] * h["price"]  # 국내 상장: 기준일 종가 × 주식 수
        tot += h["value"]
    out = []
    for h in sorted(hold.values(), key=lambda x: -x["value"]):
        o = {"name": h.get("name") or names_back(h["code"]), "code": h.get("code"), "weight": round(h["value"] / tot * 100, 2),
             "value": int(h["value"]), "shares": h["shares"], "pct": h["pct"],
             "logo": ("kr/" + h["code"]) if h.get("code") else (("us/" + h["logo"]) if h.get("logo") else None)}
        if h.get("raw"):
            o["raw"], o["basis"] = h["raw"], "장부가"
        if h.get("ul"):
            o["ul"] = True
            o["logo"] = h.get("logo")
        out.append(o)
    return {"title": cm[code]["name"], "entity": cm[code]["name"], "code": code, "kind": "krcorp",
            "period": asof, "price_day": day, "report": "%s %s" % (y, rname), "from_note": bool(rows and rows[0].get("_fv")),
            "rcept_no": rows[0].get("rcept_no") or "", "count": len(out), "total_value": int(tot),
            "holdings": out, "skipped": skipped[:10]}, "새로"


_BACK = {}
# 회사 주식이라기보다 사업용 출자 (부동산 리츠 · 도로·철도 민자 · 발전 · 거래소·증권금융 같은 금융 기반 기관)
NOT_STOCK = re.compile(r"회사채|국공채|채권형|부동산투자|위탁관리|리츠|피에프브이|PFV|프로젝트금융|고속도로|도시철도|철도|터널|환승|풍력|태양광|발전|스마트시티|뉴스테이|"
                       r"제\s*\d+\s*호|\d+\s*호|한국거래소|힌국거래소|증권금융|예탁결제|코스콤|진흥|공사$|협동|공제|대부|캐피탈|자산운용|에셋$|"
                       r"VCC|DLI|CREDIT|TOPCO|HOLDCO|SPV|"
                       r"수익증권|개발사업|사업에쿼티|데이터센터|IDC$|블록버스터|인프라포트폴리오|인프라스트럭처투융자", re.I)   # 2026-12: 사업·사모 투자 (회사 주식이 아니다)
FUNDLIKE = re.compile(r"\b(FUND|PARTNERS?|CAPITAL|VENTURES?|L\.?P\.?|PRIVATE|EQUITY|MEZZANINE|REAL ESTATE|INFRASTRUCTURE|OPPORTUNIT|SPC)\b"
                      r"|조합|펀드|공제|협회|협동|사모|리츠|신탁|PEF|재단|기금|출자|LLC.*FUND"
                      r"|(?<![A-Z])FUNDS?(?![A-Z])|CO-INVESTMENT|OFFSHORE|\bSOSV\b|\bTRANSLINK\b|\bVIF-|CAPITALPARTN|TOP PICKS|EXEMPTED LIMITED"
                      r"|바이아웃|넥스트빅씽|-플럭스|킴코-유안타|창업벤처전문|신성장동력|\bELB\b|전환사채|아주 좋은|문화산업전문|디지털트랜스포|제[일이삼사오육칠팔구십]+호")   # FUNDⅠ·Ⅱ (로마 숫자가 붙어 \b 로는 안 잡히던 것) · 벤처펀드 이름
PRIVATE_NAME = {"anthropic": "앤트로픽", "맥쿼리한국인프라투융자회사": "맥쿼리인프라", "맥쿼리인프라(맥쿼리한국인프라투융자회사)": "맥쿼리인프라"}     # 카드에 한글로 적을 비상장 회사


def _private_logo():
    """비상장·해외 회사 로고 (find_private_logos.py 가 private_logos.json 에 이름 → 번호, 그림은 logo/unlisted/번호.png)"""
    out = {}
    try:
        mp = json.load(open("private_logos.json", encoding="utf-8"))
    except Exception:                              # noqa: BLE001
        mp = {"anthropic": "99000001", "앤트로픽": "99000001"}
    for k, v in mp.items():
        if not k.startswith("_") and os.path.exists(os.path.join("logo", "unlisted", v + ".png")):
            out[k] = "unlisted/" + v
    return out


PRIVATE_LOGO = _private_logo()
for _k, _v in {"맥쿼리인프라": "kr/088980", "tsmc": "us/TSM", "verizon communications": "us/VZ", "팔란티어테크놀로지": "us/PLTR"}.items():   # 해외 상장사인데 보고서 이름이 달라 못 맞춘 곳
    if os.path.exists(os.path.join("logo", _v + ".png")):
        PRIVATE_LOGO.setdefault(_k, _v)


def clean_ul(nm):
    """비상장 회사 이름 다듬기 — (주)·주식회사·(*1)·보통주·전환우선주 같은 꼬리표를 뗀다"""
    nm = JUNK_TAG.sub("", SHARE_TAG.sub("", nm).strip())
    nm = foot_ul(nm)
    s = re.sub(r"\(\s*\*\s*\d*\s*\)|\(\s*주\s*\)|㈜|주식회사|\(유\)|유한회사", "", nm)
    s = re.sub(r",?\s*(Inc|Corp|Corporation|Co|Ltd|Limited|PBC|LLC)\.?$", "", s.strip(), flags=re.I)
    s = re.sub(r"\([^)]*(우선주|전환|상환|사채|신주인수권|보통주)[^)]*\)?", "", s)   # (전환상환우선주) 같은 증권 종류 꼬리
    s = re.sub(r"\s+", " ", s).strip()
    s = tidy_ul(s)[:22]
    return re.sub(r"\s*\([^)]*$", "", s).strip() or s                    # 잘려서 닫히지 않은 괄호


def foot_ul(s):
    """보고서 각주·사업자번호 꼬리 ('비투엔,5)' · '아이오케이이엔엠 스테이지원엔터),4)' · '템퍼스AI\\n (주1)' · '더다봄(205-81-43826)')"""
    s = re.sub(r"\s*\n.*$", "", s, flags=re.S)
    s = re.sub(r"\s+\S+\),\s*\d+\)$", "", s)
    s = re.sub(r",\s*\d+\)$", "", s)
    return re.sub(r"\s*\(\d{3}-\d{2}-\d{5}\)", "", s).strip()


def tidy_ul(s):
    """이름 뒤에 붙은 옛 이름·주식 종류·각주를 뗀다 (2026-12 — 카드에 '에스유앤피(구. 주)엠벤처…' · '에어스메디컬우' 로 나오던 것)"""
    t = re.sub(r"\s*\(\s*구[.,\s].*$|\s+구[,.]\s.*$", "", s)                # 옛 이름: 에스유앤피(구. 엠벤처투자) · 한소 구, 리드제넥스
    t = re.sub(r"\s*\((코스닥|코스피|유가증권|코넥스)\)", "", t)
    t = re.sub(r"\s*\(?\s*제?\s*\d\s*종.*$", "", t)                        # 제1종 전환우선주식 · (제2종 종류주) · 제5종
    t = re.sub(r"\s*\d+\s*우$", "", t)                                     # 메가존클라우드15우 (15회차 우선주)
    t = re.sub(r"(주식)?유한(회사|공사)$|주식$", "", t)                     # 안청재산보험주식유한회사
    t = re.sub(r"(?<=[A-Za-z])Co\.?$|,?\s*Co\.?,?\s*Ltd\.?$", "", t)       # XEXYMIXJAPANCo.,Ltd.
    if len(t) >= 6 and t.endswith("우") and not re.search(r"(대|로|보|노|플로)우$", t):
        t = t[:-1]                                                       # 에어스메디컬우 · 엔에이치엔페이코우 (우선주)
    t = re.sub(r"[\s,·\-]+$", "", t).strip()
    return t or s
# 보고서에 적힌 ETF 이름 → (카드 이름, 티커) — 운용사 이름만으로는 무슨 ETF 인지 모르니 '무엇에 투자하는 ETF' 로 적는다
ETF_ALIAS = {"ROUNDHILL MEMORY": ("메모리 ETF(DRAM)", "DRAM"), "ISHARES SEMICONDUCTOR": ("반도체 ETF(SOXX)", "SOXX"),
             "VANGUARD S&P 500": ("S&P500 ETF(VOO)", "VOO"), "VANGUARD S P 500": ("S&P500 ETF(VOO)", "VOO")}
CTRL = re.compile(r"경영|사업|지배|종속|계열|관계")
ETF_W = re.compile(r"\b(ETF|S&P|Vanguard|iShares|SPDR|Invesco|QQQ)\b", re.I)


NOTE_CTX = re.compile(r"공정가치\s*측정\s*(금융자산|지분상품)|공정가치측정금융자산|매도가능금융자산|지분상품.{0,20}내역")
ACCT = re.compile(r"금융자산|금융부채|채무|차입|현금|기초|기말|취득|처분|평가|분기말|반기말|장부|범주|증권|사채|채권|원재료|제품|상품|부채|자산|손익|금액|잔액|측정|"
                  r"합계|MMF|저축성보험|보험상품|상해보험|대여|유동|법인세|자본|이자|파생|공정가치|접근법|모형|시장성|기타포괄|^CP|DLS|어음|예금|선급|미수|미지급|매입|발행|증가|감소|대체|"
                  r"^등$|^\(?주\d|^None$|조기상환|상환권|청구권|투자선급|자기주식|비주식|소계")
NOTE_SKIP = re.compile(r"^(합계|소계|계|총계|상장|비상장|상장주식|비상장주식|시장성|비시장성|지분상품|채무상품|국내|해외|주식|출자금|기타|구분|회사명|종목|종목명|법인명|합 계|소 계)$")


def note_rows(rcept_no):
    """분기보고서 원문 주석에서 공정가치 금융자산 종목 표 → otrCprInvstmntSttus 와 같은 모양의 줄 (_fv 표시)
    회사명 | (구분) | 당분기말 취득원가 | 당분기말 장부가액 | 전기말 … 처럼 '당기'가 먼저인 표만. 연결·별도 두 번 나오면 앞(연결)만."""
    import probe_audit as P
    doc = P.fetch_doc(rcept_no) or ""
    out, seen = [], set()
    for m in re.finditer(r"<TABLE[^>]*>(.*?)</TABLE>", doc, re.S | re.I):
        ctx = re.sub(r"<[^>]+>", " ", doc[max(0, m.start() - 600):m.start()])
        if not NOTE_CTX.search(ctx):
            continue
        rows = P.rows_of(m.group(1))
        if len(rows) < 3:
            continue
        if os.environ.get("KRCORP_DEBUG"):
            print("주석표", rcept_no, ctx[-120:].strip()[-80:], flush=True)
            for r in rows[:40]:
                print("   |", " | ".join(c.strip() for c in r)[:200], flush=True)
        unit = 1000 if re.search(r"단위\s*[:：]?\s*천\s*원", ctx[-200:]) else 1e6 if re.search(r"단위\s*[:：]?\s*백만\s*원", ctx[-200:]) else 1 if re.search(r"단위\s*[:：]?\s*원", ctx[-200:]) else None
        if not unit:
            continue
        head = " ".join(" ".join(r) for r in rows[:3])
        if not re.search(r"당\s*(분|반)?기\s*말?|당기", head) or not re.search(r"장부|공정가치|평가", head):
            continue
        hr = [r for r in rows[:3] if any(re.search(r"취득(?!목적)|장부|공정가치", c) for c in r)]   # '취득목적' 칸은 금액 머리가 아니다
        idx = 0
        if hr:
            labs = [c for c in hr[-1] if re.search(r"취득(?!목적)|장부|공정가치|평가|원가", c)]
            idx = next((i for i, c in enumerate(labs) if re.search(r"장부|공정가치", c)), 0)
        move = bool(re.search(r"기초", head) and re.search(r"기말", head))   # 변동표(기초→기말) — 마지막 칸(기말)
        pct = bool(re.search(r"지분율|비율", head))                          # 지분율 칸은 금액이 아니다
        got = []
        for r in rows:
            cells = [c.strip() for c in r]
            nums = [P.num(c) for c in cells]
            txt = [c for c, v in zip(cells, nums) if v is None and c and c != "-"]
            vals = [v for v in nums if v is not None]
            if not txt or not vals:
                continue
            name = txt[1] if len(txt) > 1 and NOTE_SKIP.match(re.sub(r"\s+", "", txt[0])) and not re.match(r"^기타", txt[0]) else txt[0]
            if re.match(r"^(기타|그외)((상장|비상장)?(주식|지분상품|지분증권|종목))?$", re.sub(r"\s+", "", name)):
                name = "기타"                      # 주석 표의 '기타' 줄 — 빼면 나머지 비중이 부풀어 '기타'로 둔다
            name = re.sub(r"\([^)]*$", "", name).strip() or name   # 닫히지 않은 괄호 꼬리 (예: 디엑솜(전환상환)
            if ACCT.search(re.sub(r"\s+", "", name)):
                continue                           # 계정·증감·분류 이름 (기초 · 기말 · 취득 · 매입채무 · 금융자산의범주 …)
            if (name != "기타" and NOTE_SKIP.match(re.sub(r"\s+", "", name))) or re.search(r"합계|소계|채무상품|수익증권|펀드|채권|조합|기금", name):
                continue
            if pct:
                vals = [v for c, v in zip(cells, nums) if v is not None and not (abs(v) <= 100)]
            if move and vals:
                vals = vals[-1:]
                idx_ = 0
            else:
                idx_ = idx
            if idx_ >= len(vals):
                continue
            got.append({"inv_prm": name, "invstmnt_purps": "투자", "trmend_blce_qy": "-", "trmend_blce_qota_rt": "-",
                        "trmend_blce_acntbk_amount": str(int(vals[idx_] * unit)), "rcept_no": rcept_no, "_fv": True})
        new = [g for g in got if g["inv_prm"] not in seen]
        if len(new) >= 2:
            out += new
            seen.update(g["inv_prm"] for g in new)
    return out


def has_rows(rows):
    return any((r.get("inv_prm") or "").strip() not in ("", "-", "합계", "계") for r in rows)


_KO_LOGO = None


def ko_by_logo():
    global _KO_LOGO
    if _KO_LOGO is None:
        _KO_LOGO = {}
        try:
            for f in (json.load(open(os.path.join("data", "13f.json"), encoding="utf-8")).get("funds") or {}).values():
                for h in f.get("holdings") or []:
                    if h.get("logo") and re.search(r"[가-힣]", h.get("name") or ""):
                        _KO_LOGO.setdefault(h["logo"], h["name"])
        except Exception:                          # noqa: BLE001
            pass
    return _KO_LOGO


def ko_ticker(nm):
    k = re.sub(r"\s+|\(.*?\)", "", nm)
    for lg, ko in ko_by_logo().items():
        if ko == k and os.path.exists(os.path.join("logo", "us", lg + ".png")):
            return lg
    return None


def foreign(nm, purpose="", pct=None):
    """해외 주식으로 보이면 (카드 이름, 로고 티커) — 아니면 None
    · 영어 이름 · 투자 목적이 경영참여·사업목적이 아니고 · 지분율이 없거나 5% 미만 (해외 자회사·현지법인은 뺀다)
    · 이름이 미국 상장사 목록(SEC)과 정확히 맞으면 그 한글 이름·로고, 아니면 영어 이름 그대로 (일본 등 다른 나라 상장사)"""
    if re.search(r"[가-힣]", nm) or not re.search(r"[A-Za-z]{3,}", nm):
        return None
    if FUNDLIKE.search(nm.upper()) and not ETF_W.search(nm):
        return None                                # 사모펀드·벤처펀드 출자 (주식이 아니다)
    if CTRL.search(purpose) or (pct is not None and pct >= 5):
        return None
    import collect_13f as F
    up0 = re.sub(r"\s+", " ", re.sub(r"\b(ETF|FUND|TRUST)\b", "", nm.upper())).strip()
    for k, (kn, kt) in ETF_ALIAS.items():
        if up0 == k or up0.startswith(k + " "):
            return kn, kt if os.path.exists(os.path.join("logo", "us", kt + ".png")) else None
    tk = F.load_tickers()
    n = F.norm_name(nm)
    t = next((x for name, x in tk if name == n), None)              # 정확히 같은 이름 (Toyota Tsusho ≠ Toyota Motor)
    sp = re.sub(r"(?<=[a-z])(?=[A-Z][a-z])", " ", nm)                # 붙여 쓴 이름 'CredoTechnology' · 'MetaPlatforms' (SanDisk 처럼 그대로 맞는 이름은 그대로)
    if not t and sp != nm and not any(k == F.norm_name(nm) for k in F.KO_KEYS):
        nm, n = sp, F.norm_name(sp)
        t = next((x for name, x in tk if name == n), None)
    if not t and re.fullmatch(r"[A-Z]{2,5}", nm.strip()):            # 'AMD' · 'IONQ' 처럼 티커로 적은 줄
        t = next((x for _, x in tk if x == nm.strip()), None)
    if not t:                                                         # 줄여 적은 이름 ('Vertiv Holdg' · 'Rocket Lab USA') — 첫 낱말이 같고 하나뿐일 때만
        w = n.split()
        if w and len(w[0]) >= 5:
            def like(name):                         # 낱말마다 앞부분이 같다 (TECHNOLOGY ~ TECHNOLOGIES · HOLDG ~ HOLDINGS)
                v = name.split()
                if not v or v[0] != w[0]:
                    return False
                extra = w[len(v):]                   # 보고서 이름에만 더 붙은 낱말은 나라 이름 정도만 ('Rocket Lab USA')
                if any(x not in ("USA", "US", "INC", "CORP", "HOLDG", "HOLDGS", "HLDG", "HLDGS", "HOLDING", "TECH", "GROUP") for x in extra):
                    return False                     # 'Blackstone Real Estate Partners'(펀드) ≠ 'Blackstone'(BX)
                return all(b.startswith(a) or a.startswith(b) or b.startswith(a[:-1]) and len(a) >= 5 for a, b in zip(w, v))
            c = sorted(set(x for name, x in tk if like(name)))
            t = c[0] if len(c) == 1 else None
    if not t and not ETF_W.search(nm):
        return None                                # 미국 상장사 목록에 없는 해외 회사는 대개 비상장 (Anthropic · 사모펀드 · 현지법인) — 뺀다
    name = F.clean_name(nm)
    up = re.sub(r"\s+", " ", nm.upper().replace(".", " ").replace(",", " ").replace("-", " ")).strip()
    hit = next((k for k in F.KO_KEYS if up == k or up.startswith(k + " ")), None)
    if hit and F.norm_name(hit) != n:            # 한글 이름은 회사 이름 전체가 맞을 때만 (Toyota Tsusho 를 '도요타'로 적지 않게)
        name = " ".join(x.capitalize() for x in n.split())[:22]
    lg = t.replace(".", "-").upper() if t else None
    if lg and not re.search(r"[가-힣]", name) and ko_by_logo().get(lg):
        name = ko_by_logo()[lg]                    # 미국 13F 탭에서 쓰는 이름과 같게 (마이크론 · 버티브 …)
    return name, lg if lg and os.path.exists(os.path.join("logo", "us", lg + ".png")) else None


GROUPS = ("삼성", "현대", "SK", "LG", "한화", "롯데", "GS", "HD", "CJ", "HLB", "KT", "효성", "포스코", "POSCO", "두산", "한진",
          "DB", "LS", "HL", "동원", "오리온", "이지", "영풍", "코오롱", "하림", "셀트리온", "카카오", "네이버", "NAVER", "신세계", "OCI",
          "태광", "대림", "DL", "금호", "아모레", "농심", "삼양", "한솔", "세아", "동국", "KCC", "넥센", "한일", "BGF", "SPC", "휴온스", "종근당",
          "한미", "녹십자", "GC", "유한", "대웅", "보령", "일동", "동아", "에코프로", "포스코퓨처엠", "엘앤에프", "HS", "DN", "SM")


def same_group(a, b):
    a, b = (a or "").upper(), (b or "").upper()
    return any(a.startswith(g.upper()) and b.startswith(g.upper()) for g in GROUPS)


def names_back(code):
    return _BACK.get(code) or code


SCAN = os.path.join("data", "krcorp_scan.json")
AUTO_MIN_N, AUTO_MIN_V = 3, 1e9       # 저절로 넣는 기준: 투자 목적 상장 주식 3종목 이상 · 합계 10억 원 이상


NOTE_VER = 6                          # 3분기보고서 주석(공정가치 금융자산 종목 표) 읽기
SCAN_VER = 4                          # 2: 해외는 미국 상장사만 · 같은 그룹 지분 뺌 · 주식 수×종가가 장부가와 너무 다르면 뺌
_MC = {}


def qualifies(f):
    """투자 목적 상장 주식 3종목 이상 · 합계 10억 원 이상 · 한 종목이 80% 넘지 않음(한 회사 지분이면 투자 포트폴리오가 아니다)
    · 합계가 그 회사 시가총액의 3배를 넘지 않음 (단위가 틀린 보고서를 거른다)"""
    if not f or f["count"] < AUTO_MIN_N or f["total_value"] < AUTO_MIN_V:
        return False
    if f["holdings"] and f["holdings"][0]["weight"] > 80:
        return False
    mc = (_MC.get(f.get("code")) or {}).get("c")             # 억 원
    return not (mc and f["total_value"] > mc * 1e8 * 3)


def relogo():
    """받아 둔 자료(data/krcorp.json)의 로고만 다시 붙인다 — 비상장·해외 로고를 새로 찾은 뒤 (DART 안 부름)
    · 우선주('삼성전자우' · '유한양행(우)')는 보통주 회사 로고"""
    names, mc = listed_names()
    d = json.load(open(OUT, encoding="utf-8"))
    n = 0
    for f in d["funds"].values():
        for h in f["holdings"]:
            if h.get("logo") and os.path.exists(os.path.join("logo", h["logo"] + ".png")):
                continue
            h["logo"] = None                       # 지운 그림(틀린 로고)을 가리키던 것
            k = re.sub(r"\s+", " ", h["name"].strip()).lower()
            lg = PRIVATE_LOGO.get(k)
            if not lg:
                base = re.sub(r"\(?\s*우\s*\d?\s*\)?$", "", h["name"]).strip()
                t = names.get(norm(base)) if base != h["name"] else None
                lg = ("kr/" + t) if t and os.path.exists(os.path.join("logo", "kr", t + ".png")) else None
            if lg:
                h["logo"] = lg
                n += 1
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False, separators=(",", ":"))
    print("로고 붙임", n)


def main():
    """목록(krcorp_list.txt) 회사는 늘 싣는다. --scan 이면 국내 상장사 전부를 조금씩 훑어(하루 KRCORP_BUDGET 회)
    투자 목적 상장 주식을 3종목·10억 원 이상 든 회사를 저절로 싣는다. 훑은 기록은 data/krcorp_scan.json"""
    if "--relogo" in sys.argv:
        relogo()
        return
    args = [a for a in sys.argv[1:] if re.fullmatch(r"\d{6}", a)]
    force = "--force" in sys.argv
    scan = "--scan" in sys.argv and not args
    budget = int(os.environ.get("KRCORP_BUDGET", "1500"))
    names, mc = listed_names()
    for c, v in mc.items():
        _BACK[c] = v.get("n")
    _MC.update(mc)
    old = {}
    if os.path.exists(OUT):
        old = (json.load(open(OUT, encoding="utf-8")).get("funds") or {})
    seen = {}
    if os.path.exists(SCAN):
        seen = json.load(open(SCAN, encoding="utf-8")).get("items") or {}
    listed = load_list()
    labels = dict(listed)
    lst = [(a, None) for a in args] if args else list(listed)
    C.API_KEY = C.get_key()
    cm = C.load_corp_map()
    today = date.today()
    newest = H.newest_possible(today)
    if scan:                                       # 목록 다음에 국내 상장 보통주 전부 (시총 큰 순서)
        have = set(c for c, _ in lst)
        for c in sorted(mc, key=lambda c: -(mc[c].get("c") or 0)):
            if c.endswith("0") and c not in have and c in cm:
                lst.append((c, None))
    funds = dict(old)
    cnt = {}
    import faulthandler
    T0 = time.time()
    for code, label in lst:
        if time.time() - T0 > 100 * 60:            # 작업 제한(120분) 전에 멈추고 저장
            cnt["시간"] = cnt.get("시간", 0) + 1
            continue
        if code not in cm:
            cnt["코드 없음"] = cnt.get("코드 없음", 0) + 1
            continue
        sv = seen.get(code) or {}
        # 나올 수 있는 가장 새 보고서를 이미 봤으면(또는 30일 안에 봤는데 그 뒤 새 보고서 철이 아니면) 건너뛴다
        if sv.get("nv") != NOTE_VER and ((sv.get("n") and sv.get("period") and sv["period"] < newest) or (old.get(code) or {}).get("from_note")):
            sv = {}                                # 앞 보고서로 실린 회사 — 3분기 주석 표로 한 번 더 (NOTE_VER)
        if not force and not args and sv.get("ver") == SCAN_VER and sv.get("np") == newest and (sv.get("period") == newest or (today - date.fromisoformat(sv["chk"])).days < 30):
            cnt["그대로"] = cnt.get("그대로", 0) + 1
            continue
        if C._call_count >= budget:
            cnt["다음에"] = cnt.get("다음에", 0) + 1
            continue
        t1 = time.time()
        faulthandler.dump_traceback_later(300, exit=False)   # 한 회사가 5분 넘게 걸리면 어디서 멈췄는지 찍는다
        got, why = one(code, cm, names, today)
        faulthandler.cancel_dump_traceback_later()
        if time.time() - t1 > 30:
            print("느림", code, round(time.time() - t1), "초", why, "호출", C._call_count, flush=True)
        cnt[why] = cnt.get(why, 0) + 1
        seen[code] = {"chk": today.isoformat(), "np": newest, "ver": SCAN_VER, "nv": NOTE_VER, "period": got["period"] if got else None,
                      "n": got["count"] if got else 0, "v": got["total_value"] if got else 0}
        if got and (code in labels or qualifies(got)):
            if labels.get(code):
                got["title"] = labels[code]
            got["auto"] = code not in labels
            funds[code] = got
        elif not args:
            funds.pop(code, None)                  # 기준 아래로 내려간 회사 · 투자 종목이 없어진 회사
        if args:
            print(code, why, json.dumps(got, ensure_ascii=False)[:2500] if got else "")
        if C.ABORT:
            print("!! 중단:", C.ABORT)
            break
    funds = {k: v for k, v in funds.items() if k in labels or (v.get("auto") and qualifies(v))}
    refresh_ul(funds)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump({"updated": today.isoformat(), "source": "DART 정기보고서 타법인 출자 현황 · 한국거래소 종가",
                   "funds": funds}, f, ensure_ascii=False, separators=(",", ":"))
    with open(SCAN, "w", encoding="utf-8") as f:
        json.dump({"updated": today.isoformat(), "items": seen}, f, ensure_ascii=False, separators=(",", ":"))
    print("끝:", cnt, "· 싣는 회사", len(funds), "(저절로", sum(1 for v in funds.values() if v.get("auto")), ") · DART 호출", C._call_count)


def refresh_ul(funds):
    """비상장 지분 로고를 private_logos.json 으로 다시 붙인다 — 건너뛴(그대로) 회사도 새로 들어온 로고가 보이게"""
    n = 0
    for f in funds.values():
        for h in f.get("holdings") or []:
            if h.get("ul") and h.get("name") and h["name"] != "기타":
                h["name"] = tidy_ul(h["name"])            # 이름 다듬기 규칙이 바뀌면 건너뛴(그대로) 회사도 새 이름으로
            if not h.get("ul") or h.get("logo"):
                continue
            cn = clean_ul(h.get("raw") or h.get("name") or "")
            lg = PRIVATE_LOGO.get(re.sub(r"\s+", " ", h.get("name") or "").lower()) or PRIVATE_LOGO.get(cn.lower()) or PRIVATE_LOGO.get((h.get("raw") or "").strip().lower())
            if lg:
                h["logo"] = lg
                n += 1
        hs, by = [], {}
        for h in f.get("holdings") or []:                  # 이름을 다듬고 나니 같은 회사(보통주 + 우선주)가 두 줄이면 합친다
            k = h.get("name") if h.get("ul") and h.get("name") != "기타" else None
            if k and k in by:
                g = by[k]
                g["value"] = (g.get("value") or 0) + (h.get("value") or 0)
                g["shares"] = (g.get("shares") or 0) + (h.get("shares") or 0)
                g["weight"] = round((g.get("weight") or 0) + (h.get("weight") or 0), 2)
                g["logo"] = g.get("logo") or h.get("logo")
                continue
            if k:
                by[k] = h
            hs.append(h)
        if len(hs) != len(f.get("holdings") or []):
            f["holdings"] = sorted(hs, key=lambda h: (h.get("name") == "기타", -(h.get("value") or 0)))
    print("로고 새로 붙임", n)
    return n


if __name__ == "__main__":
    main()
