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


def norm(s):
    s = (s or "").replace("㈜", "").replace("(주)", "").replace("주식회사", "").replace("(株)", "")
    s = re.sub(r"\s+|\*|\(주\d*\)|주\d\)", "", s)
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
    rows, rep = H.latest(corp, "otrCprInvstmntSttus.json", today, has_rows)   # 3분기 보고서는 '-' 만 적는 회사가 많다 → 그 전 보고서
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
        if not tcode:
            fx = foreign(nm, r.get("invstmnt_purps") or "", H.n(r.get("trmend_blce_qota_rt")))   # 해외 주식·ETF (Apple · Berkshire · Vanguard S&P 500) — 장부가 = 기말 공정가치
            bv = H.n(r.get("trmend_blce_acntbk_amount"))
            if fx and bv and bv > 0 and sh and sh > 0:
                h = hold.setdefault("us:" + nm, {"code": None, "name": fx[0], "logo": fx[1], "raw": nm, "shares": 0, "pct": None, "value": 0})
                h["shares"] += int(sh); h["value"] += bv
            continue                               # 비상장 (또는 이름이 다른 상장사 — 대부분 비상장이라 남기지 않는다)
        if tcode == code:
            continue                               # 자기 회사 (자기주식을 적은 회사)
        if not sh or sh <= 0:
            skipped.append(nm + " (기말 주식 수 없음)")
            continue
        px = close.get(tcode)
        if not px:
            skipped.append(nm + " (종가 없음)")
            continue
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
        if h.get("code"):
            h["value"] = h["shares"] * h["price"]  # 국내 상장: 기준일 종가 × 주식 수
        tot += h["value"]
    out = []
    for h in sorted(hold.values(), key=lambda x: -x["value"]):
        o = {"name": h.get("name") or names_back(h["code"]), "code": h.get("code"), "weight": round(h["value"] / tot * 100, 2),
             "value": int(h["value"]), "shares": h["shares"], "pct": h["pct"],
             "logo": ("kr/" + h["code"]) if h.get("code") else (("us/" + h["logo"]) if h.get("logo") else None)}
        if h.get("raw"):
            o["raw"], o["basis"] = h["raw"], "장부가"
        out.append(o)
    return {"title": cm[code]["name"], "entity": cm[code]["name"], "code": code, "kind": "krcorp",
            "period": asof, "price_day": day, "report": "%s %s" % (y, rname),
            "rcept_no": rows[0].get("rcept_no") or "", "count": len(out), "total_value": int(tot),
            "holdings": out, "skipped": skipped[:10]}, "새로"


_BACK = {}
ETF_W = re.compile(r"\b(ETF|S&P|Vanguard|iShares|SPDR|Invesco|Nasdaq|QQQ|Index)\b", re.I)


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


def foreign(nm, purpose="", pct=None):
    """해외 주식으로 보이면 (카드 이름, 로고 티커) — 아니면 None
    · 영어 이름 · 투자 목적이 경영참여·사업목적이 아니고 · 지분율이 없거나 5% 미만 (해외 자회사·현지법인은 뺀다)
    · 이름이 미국 상장사 목록(SEC)과 정확히 맞으면 그 한글 이름·로고, 아니면 영어 이름 그대로 (일본 등 다른 나라 상장사)"""
    if re.search(r"[가-힣]", nm) or not re.search(r"[A-Za-z]{3,}", nm):
        return None
    if re.search(r"경영|사업|지배|종속", purpose) or (pct is not None and pct >= 5):
        return None
    import collect_13f as F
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
                return all(b.startswith(a) or a.startswith(b) or b.startswith(a[:-1]) and len(a) >= 5 for a, b in zip(w, v))
            c = sorted(set(x for name, x in tk if like(name)))
            t = c[0] if len(c) == 1 else None
    name = F.clean_name(nm)
    up = re.sub(r"\s+", " ", nm.upper().replace(".", " ").replace(",", " ").replace("-", " ")).strip()
    hit = next((k for k in F.KO_KEYS if up == k or up.startswith(k + " ")), None)
    if hit and F.norm_name(hit) != n:            # 한글 이름은 회사 이름 전체가 맞을 때만 (Toyota Tsusho 를 '도요타'로 적지 않게)
        name = " ".join(x.capitalize() for x in n.split())[:22]
    lg = t.replace(".", "-").upper() if t else None
    if lg and not re.search(r"[가-힣]", name) and ko_by_logo().get(lg):
        name = ko_by_logo()[lg]                    # 미국 13F 탭에서 쓰는 이름과 같게 (마이크론 · 버티브 …)
    return name, lg if lg and os.path.exists(os.path.join("logo", "us", lg + ".png")) else None


def names_back(code):
    return _BACK.get(code) or code


def main():
    args = [a for a in sys.argv[1:] if re.fullmatch(r"\d{6}", a)]
    force = "--force" in sys.argv
    names, mc = listed_names()
    for c, v in mc.items():
        _BACK[c] = v.get("n")
    old = {}
    if os.path.exists(OUT):
        old = (json.load(open(OUT, encoding="utf-8")).get("funds") or {})
    lst = [(a, None) for a in args] if args else load_list()
    C.API_KEY = C.get_key()
    cm = C.load_corp_map()
    today = date.today()
    funds = dict(old)
    keep = set(c for c, _ in load_list())
    cnt = {}
    for code, label in lst:
        if code not in cm:
            cnt["코드 없음"] = cnt.get("코드 없음", 0) + 1
            continue
        o = old.get(code)
        if o and not force and not args and o.get("period") == H.newest_possible(today):
            cnt["그대로"] = cnt.get("그대로", 0) + 1
            continue
        got, why = one(code, cm, names, today)
        cnt[why] = cnt.get(why, 0) + 1
        if got:
            if label:
                got["title"] = label
            funds[code] = got
        if args:
            print(code, why, json.dumps(got, ensure_ascii=False)[:2500] if got else "")
        if C.ABORT:
            print("!! 중단:", C.ABORT)
            break
    funds = {k: v for k, v in funds.items() if k in keep}      # 목록에서 뺀 회사는 지운다 (몇 곳만 시험한 것도 목록에 있어야 남는다)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump({"updated": today.isoformat(), "source": "DART 정기보고서 타법인 출자 현황 · 한국거래소 종가",
                   "funds": funds}, f, ensure_ascii=False, separators=(",", ":"))
    print("끝:", cnt, "· 회사", len(funds), "· DART 호출", C._call_count)


if __name__ == "__main__":
    main()
