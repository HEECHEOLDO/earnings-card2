"""정치인 재산공개 원문(data/assets/raw) → 포트폴리오 탭 자료(data/pol.json).

- 신고서 '증권 > 상장주식' 줄만 쓴다 (본인·배우자·직계 모두 합친 가구 기준).
- 신고서에는 줄마다 '종목 주식수' 목록과 줄 합계(천원)만 있다.
  종목별 금액 = 주식 수 × 신고 기준일 종가 (국내: KRX 종가 data/krx, 해외: data/chart/us × 그날 환율).
- 줄 합계와 종목별 금액 합을 맞춰 본다. 값을 못 찾은 종목은 '기타'로 (줄 합계 - 찾은 금액).
- 이름을 못 찾거나 맞춰 본 합이 3% 넘게 어긋나면 로그에 남긴다 (어림값으로 메우지 않는다).
"""
import glob, json, os, re

RAW = os.path.join("data", "assets", "raw")
OUT = os.path.join("data", "pol.json")

# 신고서에 적힌 이름 → 미국 티커 (한글 이름표 us_ko.js 로 못 찾는 것만)
US_ALIAS = {
    "마이크로스트래티지": "MSTR", "MicroStrategy": "MSTR", "스트래티지": "MSTR",
    "팔란티어테크": "PLTR", "팔란티어": "PLTR",
    "알파벳A": "GOOGL", "알파벳ClassA": "GOOGL", "알파벳C": "GOOG",
    "비트마인이머션테크놀로지스": "BMNR", "BITMNEIMRSNORD": "BMNR",
    "리게티컴퓨팅": "RGTI", "버티브홀딩스": "VRT", "불리쉬": "BLSH", "서클인터넷그룹": "CRCL",
    "아이온큐": "IONQ", "코인베이스글로벌": "COIN", "크리스퍼테라퓨틱스": "CRSP",
    "SESAI": "SES", "뉴스케일파워": "SMR", "버텍스파머슈티컬": "VRTX", "빅베어AI홀딩스": "BBAI",
    "사운드하운드AI": "SOUN", "에이알엠홀딩스": "ARM", "오클로": "OKLO", "오라클": "ORCL",
    "로켓랩": "RKLB", "루멘텀홀딩스": "LITE", "마이크론테크놀로지": "MU", "브로드컴": "AVGO",
    "셀레스티카": "CLS", "앱플로빈": "APP", "테라울프": "WULF", "토스트": "TOST", "고대디": "GDDY",
    "델테크놀로지스": "DELL", "아처대니얼스미들랜드": "ADM", "인튜이티브서지컬": "ISRG",
    "TSMC": "TSM", "애플": "AAPL", "테슬라": "TSLA", "엔비디아": "NVDA",
    "마이크로소프트": "MSFT",
}
# 신고서 이름 → 국내 종목코드 (옛 이름 등)
KR_ALIAS = {"현대중공업": "329180", "엔씨소프트": "036570", "POSCO": "005490", "에스케이바이오사이언스": "302440", "CJENM": "035760",
            "삼성전자우": "005935", "LG전자우": "066575"}


def log(*a):
    print(*a, flush=True)


def num(s):
    try:
        return float(str(s).replace(",", ""))
    except Exception:                             # noqa: BLE001
        return None


KO_NAME = {}


def load_maps():
    kr = {}
    with open(os.path.join("data", "mcap.json"), encoding="utf-8") as f:
        for c, v in json.load(f)["stocks"].items():
            kr[norm(v["n"])] = c
            KO_NAME["kr/" + c] = v["n"]
    for k, c in KR_ALIAS.items():
        kr[norm(k)] = c
    us = {}
    with open("us_ko.js", encoding="utf-8") as f:
        for t, n in re.findall(r"'?([A-Z][A-Z.\-]*)'?\s*:\s*'([^']+)'", f.read()):
            us.setdefault(norm(n), t)
            KO_NAME.setdefault("us/" + t, n)
    with open(os.path.join("data", "mcap_us.json"), encoding="utf-8") as f:
        for t, v in json.load(f)["stocks"].items():
            us.setdefault(norm(v.get("n") or ""), t)
    for k, t in US_ALIAS.items():
        us[norm(k)] = t
    return kr, us


def norm(n):
    n = re.sub(r"\(ADR\)|보통주|\s|㈜|\(주\)|주식회사", "", str(n))
    return n.upper()


def krx_close(code, basis):
    """기준일 이전 마지막 KRX 종가 (data/krx/YYYYMMDD.json)."""
    key = basis.replace("-", "")
    fs = sorted(f for f in glob.glob(os.path.join("data", "krx", "*.json")) if os.path.basename(f)[:8] <= key)
    for f in reversed(fs[-8:]):
        with open(f, encoding="utf-8") as h:
            c = json.load(h).get("c", {}).get(code)
        if c:
            return c, os.path.basename(f)[:8]
    p = os.path.join("data", "chart", "kr", code + ".json")       # KRX 파일이 없는 옛 날짜 — 일별 종가 차트로
    if os.path.exists(p):
        with open(p, encoding="utf-8") as h:
            rows = [r for r in json.load(h)["d"] if r[0] <= int(key)]
        if rows:
            return rows[-1][1], str(rows[-1][0])
    return None, None


_fx = None


def usd_krw(basis):
    global _fx
    if _fx is None:
        with open(os.path.join("data", "fx_usdkrw.json"), encoding="utf-8") as f:
            _fx = json.load(f)["rates"]
    ks = [k for k in _fx if k <= basis]
    return _fx[max(ks)] if ks else None


def us_close(t, basis):
    p = os.path.join("data", "chart", "us", t + ".json")
    if not os.path.exists(p):
        return None, None
    with open(p, encoding="utf-8") as f:
        d = json.load(f)["d"]
    key = int(basis.replace("-", ""))
    rows = [r for r in d if r[0] <= key]
    return (rows[-1][1], str(rows[-1][0])) if rows else (None, None)


ITEM = re.compile(r"\s*(.+?)\s+([\d,]+(?:\.\d+)?)주(?:\([^)]*\))?\s*(?:,|$)")


def build():
    kr, us = load_maps()
    funds, misses = {}, []
    for fp in sorted(glob.glob(os.path.join(RAW, "*.json"))):
        with open(fp, encoding="utf-8") as f:
            d = json.load(f)
        basis = d.get("basis") or ""
        hold, total, other, used_days = {}, 0.0, 0.0, set()
        for r in d["rows"]:
            if r.get("prptItmCd") != "034006" or r.get("prptKdNm") != "상장주식":
                continue
            rep = (num(r.get("prc")) or 0) * 1000          # 신고 합계(천원 → 원)
            if rep <= 0:
                continue
            total += rep
            got, miss = 0.0, 0
            items = ITEM.findall(r.get("rghDtlsCts") or "")
            for nm, sh in items:
                sh = num(sh)
                if not sh:
                    continue
                key = norm(re.sub(r"^\[\d+\]", "", nm))
                val = code = None
                if key in kr:
                    code = kr[key]
                    px, day = krx_close(code, basis)
                    if px:
                        val = sh * px; used_days.add(day)
                    logo, label = "kr/" + code, None
                elif key in us:
                    code = us[key]
                    px, day = us_close(code, basis)
                    fx = usd_krw(basis)
                    if px and fx:
                        val = sh * px * fx; used_days.add(day)
                    logo = code
                if val is None:
                    miss += 1
                    misses.append("%s %s %s주 (%s)" % (d["name"], nm, sh, code or "이름 못 찾음"))
                    continue
                got += val
                lk = ("kr/" if key in kr else "us/") + code
                show = KO_NAME.get(lk) or re.sub(r"\(ADR\)|보통주", "", nm).strip()
                if code in ("005935", "066575"):
                    show = {"005935": "삼성전자우", "066575": "LG전자우"}[code]
                h = hold.setdefault(code, {"name": show, "raw": nm, "code": code, "shares": 0, "value": 0.0,
                                           "logo": lk if os.path.exists(os.path.join("logo", lk + ".png")) else None})
                h["shares"] += sh
                h["value"] += val
            if got > rep * 1.03:
                log("!! %s 줄 합계보다 큼: 계산 %.0f > 신고 %.0f — 이 줄은 신고 합계 비율로 맞춤" % (d["name"], got, rep))
            log("   줄 %s %s: 신고 %.0f · 계산 %.0f (%.1f%%)%s" % (d["name"], r.get("rnNm"), rep, got, got / rep * 100, " · 못 찾음 %d" % miss if miss else ""))
            if miss or got < rep * 0.97:
                other += max(0.0, rep - got)
        if not hold:
            continue
        sv = sum(h["value"] for h in hold.values())
        # 예금 — 신고서 '예금' 항목 합계 (본인·배우자·직계, 은행·증권·보험 예치금). 정치자금 계좌(034023)는 개인 돈이 아니라 뺀다
        dep = sum((num(r.get("prc")) or 0) * 1000 for r in d["rows"]
                  if r.get("prptItmCd") == "034005" and r.get("rnCd") and (num(r.get("prc")) or 0) > 0)
        sub = [r for r in d["rows"] if r.get("prptItmCd") == "034005" and not r.get("rnCd")]
        if sub and abs((num(sub[0].get("prc")) or 0) * 1000 - dep) > 1000:
            log("!! %s 예금 소계 %s ≠ 줄 합 %.0f" % (d["name"], sub[0].get("prc"), dep))
        items = list(hold.values())
        if dep > 0:
            items.append({"name": "예금", "code": None, "value": dep, "logo": "etc/deposit", "deposit": True})
        tot = sv + other + dep
        hs = sorted(items, key=lambda h: -h["value"])
        for h in hs:
            h["weight"] = round(h["value"] / tot * 100, 2)
            h["value"] = round(h["value"])
        hs = [h for h in hs if h["weight"] >= 0.05]          # 1주짜리처럼 0.0% 로 보이는 건 '기타'로 (applyFund 가 나머지를 기타로 넣는다)
        title = d["name"]
        funds[d["peId"]] = {
            "title": title, "entity": "%s %s" % (d.get("org") or "", d.get("pos") or ""), "kind": "pol",
            "period": basis, "optpDt": d.get("optpDt"), "notice": d.get("notice"), "optpKind": d.get("kind"),
            "count": len([h for h in hs if not h.get("deposit")]), "total_value": round(tot), "reported": round(total), "other": round(other),
            "deposit": round(dep), "stocks": round(sv + other),
            "unit": "원", "holdings": hs,
        }
        log("ok %-4s %s 기준 %d종목 신고 %.1f억 · 계산 %.1f억 · 기타 %.1f억 · 예금 %.1f억" % (title, basis, len(hs), total / 1e8, sv / 1e8, other / 1e8, dep / 1e8))
    for m in misses:
        log("   값 못 찾음:", m)
    out = {"source": "공직윤리시스템 재산공개 (국회·정부 공직자윤리위원회 공고)", "funds": funds}
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    log("정치인 %d명" % len(funds))


if __name__ == "__main__":
    build()
