#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""자료가 제때 들어오고 있는지 점검해 data/health.json 에 적는다.
사이트의 '데이터 상태' 화면(status.html)과 모든 화면 메뉴 아래 한 줄이 이 파일을 읽는다.

  python3 check_health.py          점검 + data/health.json 저장 (DART 호출 수십 회)
  python3 check_health.py --local  DART 는 부르지 않고 파일 날짜만 본다 (호출 0회)

두 가지를 본다.
  1. 수집이 돌고 있나 — 탭마다 마지막으로 수집한 날이 며칠 전인지
  2. 새 공시가 반영됐나 — 최근 3주 DART 정기공시(사업·반기·분기보고서) 중
     우리가 가진 회사(국내 실적·비상장 정기)인데 아직 반영되지 않은 것
       · 늦음:    공시 뒤로 한 번도 다시 받지 않았다 (평소 주기보다 오래)
       · 숫자 없음: 공시 뒤에 받았는데 그 분기가 비어 있다 (DART 재무 API 에
                    아직 안 올라왔거나 계정을 못 읽음). 둘 다 평소 주기만큼 기다린 뒤에만 알린다

DART 하루 한도는 수집기들이 거의 다 쓰므로 여기서는 최대 60회만 쓴다.
키는 collect.py 와 같이 환경변수 DART_API_KEY 또는 key.txt.
"""
import json
import os
import re
import sys
from datetime import datetime, timedelta, timezone

if __file__ and os.path.dirname(os.path.abspath(__file__)) not in sys.path:
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from data_checks import annual_issues, comparable_return, holder_issue, valid_chart

KST = timezone(timedelta(hours=9))
NOW = datetime.now(KST)
TODAY = NOW.date()
OUT = os.path.join("data", "health.json")
MAX_CALLS = 60
LOOKBACK = 21          # 최근 며칠의 공시를 볼지

# 탭별 '마지막 수집일' 을 어디서 읽고, 며칠이면 주의/문제인지
#   (이름, 화면, 날짜를 읽을 파일들(앞에서부터), 주의, 문제)
#   _checked.json 은 {코드: 날짜} — 가장 늦은 날짜가 마지막 수집일이다.
#   나머지는 파일 안의 "updated".
SOURCES = [
    ("kr",       "국내 실적",   "index.html",    ["data/_checked.json", "data/index.json"], 2, 4),
    ("us",       "해외 실적",   "us.html",       ["data/us/_checked.json", "data/us/index.json"], 2, 4),
    ("unlisted", "비상장 실적 (정기보고서)", "unlisted.html", ["data/unlisted/_run.json", "data/unlisted/_checked.json"], 2, 4),
    ("audit",    "비상장 실적 (감사보고서)", "unlisted.html", ["data/unlisted/_audit_run.json", "data/unlisted/_audit_checked.json"], 4, 8),
    ("holders", "주주 현황", "holders.html", ["data/holders/index.json"], 6, 10),
    ("returns",  "연간 수익률", "returns.html",  ["data/returns.json"], 2, 4),
    ("buy_us",   "그때 샀다면 (해외 주가)", "buy.html", ["data/monthly_us.json"], 3, 6),
    ("mcap",     "시가총액",    "mcap.html",     ["data/mcap.json"], 4, 7),   # 평일 장 마감 뒤에만 받는다
    ("mcap_us",  "미국 시가총액", "mcap.html",  ["data/mcap_us.json"], 3, 5),   # 화~토 아침 — 예약이 빠지면 지킴이가 다시 돌린다
    ("rank",     "시총 순위", "rank.html", ["data/rank.json"], 4, 7),
    ("fx",       "환율",       "buy.html",      ["data/fx_usdkrw.json"], 3, 6),
    ("guru",     "포트폴리오 (13F)", "guru.html", ["data/13f.json"], 7, 14),
    # 주가 탭 차트 — 마지막 거래일 기준 (주말·휴일이 끼면 3~4일은 정상)
    ("chart_kr", "국내 주가 (주가 탭)", "price.html", ["data/chart/kr/005930.json"], 4, 6),
    ("chart_us", "미국 주가 (주가 탭)", "price.html", ["data/chart/us/AAPL.json"], 4, 6),
    ("idx_us",   "미국 지수", "price.html", ["data/chart/idx/SPX.json"], 4, 6),
]


def jload(p, default=None):
    try:
        with open(p, encoding="utf-8") as f:
            return json.load(f)
    except Exception:                         # noqa: BLE001
        return default


def day(s):
    try:
        return datetime.strptime(str(s)[:10], "%Y-%m-%d").date()
    except Exception:                         # noqa: BLE001
        return None


def last_date(paths):
    """파일들에서 마지막 수집일을 찾는다"""
    for p in paths:
        j = jload(p)
        if not isinstance(j, dict):
            continue
        if p.endswith("_checked.json"):
            ds = [day(v) for v in j.values()]
            ds = [d for d in ds if d]
            if ds:
                return max(ds), p
        elif p == "data/rank.json":
            # 미국 순위 수집도 같은 파일을 갱신한다. 국내 기준일만 확인한다.
            cols = j.get("cols")
            current = cols.get("now") if isinstance(cols, dict) else None
            return (day(current.get("date")) if isinstance(current, dict) else None), p
        elif day(j.get("updated")):
            return day(j.get("updated")), p
        elif isinstance(j.get("d"), list) and j["d"]:          # 주가 파일: 마지막 거래일 (YYYYMMDD)
            v = str(j["d"][-1][0])
            if day(v[:4] + "-" + v[4:6] + "-" + v[6:8]):
                return day(v[:4] + "-" + v[4:6] + "-" + v[6:8]), p
    return None, None


def extra_note(key):
    """탭마다 한 줄 덧붙일 말 (몇 곳·몇 종목)"""
    if key == "kr":
        j = jload("data/index.json", {})
        return "%s곳" % format(j.get("count", 0), ",")
    if key == "us":
        j = jload("data/us/index.json", {})
        return "%s종목" % format(j.get("count", len(j.get("companies", []))), ",")
    if key in ("unlisted", "audit"):
        j = jload("data/unlisted/index.json", {})
        cs = j.get("companies", [])
        n = sum(1 for c in cs if bool(c.get("annual_only")) == (key == "audit"))
        if key == "audit":
            total = 0
            if os.path.exists("audit_list.txt"):
                total = sum(1 for ln in open("audit_list.txt", encoding="utf-8")
                            if re.match(r"\s*\d{8}", ln))
            return "%d곳" % n + (" / 목록 %d곳" % total if total else "")
        return "%d곳" % n
    if key == "rank":
        return "국내 공공데이터 기준 · 화면은 더 최신인 시총 자료 사용 가능"
    if key == "mcap":
        j = jload("data/mcap.json", {})
        return "코스피 %d · 코스닥 %d종목" % (len(j.get("kospi", [])), len(j.get("kosdaq", [])))
    if key == "returns":
        j = jload("data/returns.json", {})
        it = j.get("items", {})
        us = sum(1 for v in it.values() if v.get("market") == "US")
        return "국내 %s · 해외 %s종목" % (format(len(it) - us, ","), us)
    return ""


def file_issues(key):
    """화면이 참조하는 목록과 실제 파일을 대조한다. 수집이나 외부 요청은 하지 않는다."""
    if key in ("chart_kr", "chart_us"):
        market = key.split("_")[1]
        if market == "kr":
            index = (jload("data/anchor.json") or {}).get("kr") or {}
        else:
            index = jload("data/chart/us_list.json") or {}
        codes = set(index.get("items") or {}) | set(index.get("young") or [])
        folder = "data/chart/" + market
        chart = True
    elif key in ("kr", "us", "unlisted", "audit"):
        folder = {"kr": "data", "us": "data/us"}.get(key, "data/unlisted")
        rows = (jload(folder + "/index.json") or {}).get("companies") or []
        codes = {row.get("code") for row in rows if key in ("kr", "us")
                 or bool(row.get("annual_only")) == (key == "audit")}
        chart = False
    else:
        return ""
    if not codes:
        return "대상 목록 확인 필요"
    bad = []
    for code in codes:
        if not isinstance(code, str) or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9.-]*", code):
            bad.append("코드 오류")
            continue
        d = jload(os.path.join(folder, code + ".json"))
        valid = isinstance(d, dict)
        if valid and chart:
            valid = any(isinstance(d.get(k), list) and d[k] for k in ("d", "w"))
        elif valid:
            valid = d.get("code") == code and any(
                isinstance(d.get(k), list) and d[k] for k in ("annual", "quarterly"))
        if not valid:
            bad.append(code)
    if not bad:
        return ""
    return "종목 파일 확인 필요 %d개 (%s)" % (len(bad), ", ".join(sorted(bad)[:3]))


def return_delays(items, domestic, foreign):
    """파일의 updated는 한 시장만 갱신해도 바뀐다. 장 마감 후 다음 수집 차례까지 기다린다."""
    for market, name, reference in (("KR", "국내", domestic), ("US", "미국", foreign)):
        if not reference or reference >= TODAY:
            continue
        dates = (day(v.get("asof")) for v in items.values() if v.get("market") == market)
        latest = max((d for d in dates if d and d <= TODAY), default=None)
        if not latest or latest < reference:
            yield "%s 수익률 최근 기준일 %s · 주가 %s" % (name, latest or "없음", reference)


def confirmed_delisting(record, name, last, ref):
    """공시·종목명·차트 끝 날짜가 일치할 때만 거래 종료로 분리한다."""
    if not isinstance(record, dict) or not name or record.get("name") != name:
        return False
    closed = day(record.get("delisted"))
    return bool(record.get("source") and closed and day(record.get("last")) == last and last < closed <= ref)


def matches_sales_review(company, year, evidence):
    """원 공시 기준의 연간·분기·9개월 누적과 재분류 대상이 모두 일치할 때만 안내로 분리한다."""
    if not isinstance(evidence, dict) or evidence.get("year") != year or company.get("fy_end", 12) != 12:
        return False
    try:
        annual = next(r for r in company["annual"] if r["p"] == year)
        quarters = [r for r in company["quarterly"] if r["y"] == year]
        if (annual.get("end_month", 12) != 12 or [r["q"] for r in quarters] != [1, 2, 3, 4]
                or [r["q"] for r in quarters if r.get("restated")] != evidence["restated"]):
            return False
        receipts = evidence["receipts"]
        if len(receipts) != 5 or not all(re.fullmatch(r"[0-9]{14}", r) for r in receipts):
            return False
        for row, receipt in zip([annual, *quarters], [receipts[0], *receipts[2:], receipts[0]]):
            if row.get("receipt", receipt) != receipt:
                return False
        if annual.get("fs") and quarters[3].get("fs") and annual["fs"] != quarters[3]["fs"]:
            return False
        currency = evidence.get("currency", "KRW")
        if currency not in ("KRW", "USD") or company.get("report_currency", currency) != currency:
            return False
        rate = evidence["rate"] if currency == "USD" else 1
        values = [evidence["annual"], *evidence["quarters"], evidence["annual"] - evidence["nine"]]
        if [round(v * rate / 1e8, 1) for v in values] != [r["rev"] for r in [annual, *quarters]]:
            return False
        ytd = quarters[2].get("ytd")
        if ytd and (ytd.get("src") != receipts[1] or ytd.get("rev") != round(evidence["nine"] * rate / 1e8, 1)):
            return False
        return True
    except (KeyError, TypeError, ValueError, StopIteration, AttributeError, OverflowError):
        return False


def consistency(info=None):
    """최신성 점검과 분리. 다른 산정 기준에서 나온 차이는 검토 대상으로 표시한다."""
    notes = {}
    def report(key, label, codes):
        if codes:
            notes.setdefault(key, []).append("%s %d개 (%s)" % (label, len(codes), ", ".join(sorted(codes)[:3])))
    def codes(items):
        return (c for c in items if isinstance(c, str) and re.fullmatch(r"[0-9A-Z]{6}", c))

    holders = (jload("data/holders/index.json") or {}).get("items") or {}
    errors = []
    for c in codes(holders):
        d = jload("data/holders/%s.json" % c) or {}
        try:
            if holder_issue(d) or holders[c][1] != d["asof"]:
                errors.append(c)
        except (KeyError, IndexError, TypeError, ValueError):
            errors.append(c)
    report("holders", "지분·공시일 검토", errors)
    report("holders", "주주 목록 없음", [] if holders else ["index"])

    units, gap, restated, dividends = [], [], [], []
    confirmed = 0
    reviews = jload("config/reviewed_sales.json") or {}
    for c in codes(x.get("code") for x in (jload("data/index.json") or {}).get("companies", [])):
        try:
            company = jload("data/%s.json" % c) or {}
            issues = annual_issues(company)
            # 확인 당시 금액이 바뀌면 합계 차이가 작아진 경우에도 검토 대상으로 되돌린다.
            review = reviews.get(c) if isinstance(reviews, dict) else None
            if isinstance(review, dict) and isinstance(review.get("year"), int):
                y = review["year"]
                matched = matches_sales_review(company, y, review)
                if matched and issues.get(y) in ("대조", "재분류"):
                    confirmed += 1
                    del issues[y]
                elif (any(r.get("p") == y for r in company.get("annual", []))
                      and any(r.get("y") == y for r in company.get("quarterly", []))
                      and not matched):
                    issues.setdefault(y, "대조")
            if any((r.get(key) or 0) < 0 for r in company.get("annual", []) for key in ("dps", "dps_adj", "yield")):
                dividends.append(c)
            if "단위" in issues.values():
                units.append(c)
            if "대조" in issues.values():
                gap.append(c)
            if "재분류" in issues.values():
                restated.append(c)
        except (KeyError, ValueError, TypeError):
            units.append(c)
    if confirmed and info is not None:
        info["kr"] = "공시 매출 대조 %d개 · 분기 합과 연간 기준 차이 확인" % confirmed
    report("kr", "단위·형식 검토", units)
    report("kr", "음수 배당금·배당수익률 보류", dividends)
    report("kr", "연간과 분기 합 차이 검토", gap)
    report("kr", "재분류 분기 포함 · 연간과 기준 다름", restated)
    unusual, stale, broken, closed = [], [], [], []
    delisted = jload("config/delisted_kr.json") or {}
    returns = (jload("data/returns.json") or {}).get("items") or {}
    ref = day(((jload("data/anchor.json") or {}).get("kr") or {}).get("asof") or "")
    us_ref, _ = last_date(["data/chart/us/AAPL.json"])
    for delay in return_delays(returns, ref, us_ref):
        notes.setdefault("returns", []).append(delay)
    for c in codes(returns):
        item = returns[c]
        if item.get("market") != "KR":
            continue
        chart = jload("data/chart/kr/%s.json" % c)
        if not chart:
            continue
        try:
            if not valid_chart(chart):
                # 영업 대상에서 제외한 옛 파일은 차트 목록 검사에서 구분한다.
                if chart.get("d") or chart.get("w"):
                    broken.append(c)
                continue
            if ref and chart.get("d"):
                last = datetime.strptime(str(chart["d"][-1][0]), "%Y%m%d").date()
                if (ref - last).days > 14:
                    if confirmed_delisting(delisted.get(c), item.get("name"), last, ref):
                        closed.append(c)
                    else:
                        stale.append(c)
            match = comparable_return(item, chart)
            if match and (match[2] * match[3] < 0 or abs(match[2] - match[3]) > 10):
                unusual.append(c)
        except (KeyError, TypeError, ValueError, IndexError):
            broken.append(c)
    report("returns", "차트와 방향 반대 또는 10%p 초과 차이 검토", unusual)
    if closed and info is not None:
        info["chart_kr"] = "상장폐지 공시 확인 %d개 · 과거 시세 보존" % len(closed)
    report("chart_kr", "거래 중단·갱신 지연 검토", stale)
    report("chart_kr", "가격·날짜 형식 검토", broken)
    return {k: " · ".join(v) for k, v in notes.items()}


def provisional_days(directory="data/krx"):
    from pathlib import Path
    return sorted(p.stem for p in Path(directory).glob("2???????.json")
                  if (jload(str(p)) or {}).get("naver"))


def watchdog_updates(previous, snapshot):
    """실패가 목록에서 사라지는 것만으로 복구로 간주하지 않는다."""
    failed = {"wd_" + r["workflow"] for r in snapshot.get("gave_up", [])}
    progress = {r["workflow"] for k in ("running", "rerun") for r in snapshot.get(k, [])}
    for row in previous.get("sources", []):
        key = row.get("key", "")
        if not key.startswith("wd_") or key in failed or row.get("status") == "ok":
            continue
        name = key[3:]
        last = snapshot.get("succeeded", {}).get(name)
        try:
            success = datetime.fromisoformat(last.replace("Z", "+00:00")).astimezone(KST)
            checked = datetime.strptime(row.get("failed_at") or previous["checked"], "%Y-%m-%d %H:%M").replace(tzinfo=KST)
            recovered = success > checked and name not in progress
        except (ValueError, TypeError, KeyError, AttributeError):
            recovered = False
        if recovered:
            yield dict(row, last=success.date().isoformat(), status="ok", msg="이후 실행 성공 · 자료 기준일은 별도 확인")
        else:
            yield dict(row, status="warn", failed_at=row.get("failed_at") or previous.get("checked"),
                       msg="재실행 확인 중" if name in progress else "이후 성공 여부 미확인")


def freshness():
    out = []
    w = jload("data/watchdog.json", {}) or {}
    out.extend(watchdog_updates(jload(OUT, {}) or {}, w))
    for g in w.get("gave_up", []):         # 수집 지킴이가 하루 3번 다시 돌렸는데도 안 된 것
        out.append({"key": "wd_" + g["workflow"], "name": "자동 수집 " + g["workflow"], "page": "", "last": (g.get("last_ok") or "")[:10] or None,
                    "days": None, "status": "bad", "msg": "다시 돌려도 안 됨 — " + g.get("why", ""), "note": ""})
    for key, name, page, paths, warn, bad in SOURCES:
        d, src = last_date(paths)
        if d is None:
            out.append({"key": key, "name": name, "page": page, "last": None,
                        "days": None, "status": "warn", "msg": "수집 기록을 찾지 못함",
                        "note": extra_note(key)})
            continue
        n = (TODAY - d).days
        st = "bad" if n > bad else "warn" if n > warn else "ok"
        msg = {"ok": "정상", "warn": "%d일째 수집 기록 없음" % n,
               "bad": "%d일째 수집 기록 없음 — 수집이 멈춘 것 같습니다" % n}[st]
        if key == "rank" and st != "ok":
            msg = "국내 공식 순위 기준일이 %d일 전입니다" % n
        out.append({"key": key, "name": name, "page": page, "last": d.isoformat(),
                    "days": n, "status": st, "msg": msg, "note": extra_note(key)})
    info = {}
    checks = consistency(info)
    pending = provisional_days()
    if pending:
        msg = "KRX 정규장 종가 대기 · 네이버 임시값 %d일 (%s~%s)" % (len(pending), pending[0], pending[-1])
        checks["chart_kr"] = " · ".join(filter(None, (checks.get("chart_kr"), msg)))
    for item in out:
        if item["key"] in info:
            item["note"] = " · ".join(filter(None, (item["note"], info[item["key"]])))
        issue = " · ".join(filter(None, (file_issues(item["key"]), checks.get(item["key"]))))
        if issue:
            if item["status"] == "ok":
                item.update(status="warn", msg=issue)
            else:
                item["msg"] += " · " + issue
    return out


# ------------------------------------------------------------ 새 공시 반영

def expected(report_nm):
    """'분기보고서 (2026.09)' -> ('q', 2026, 3) / '사업보고서 (2025.12)' -> ('a', 2025, 12)"""
    m = re.search(r"\((\d{4})\.(\d{2})\)", report_nm)
    if not m:
        return None
    y, mo = int(m.group(1)), int(m.group(2))
    if "사업보고서" in report_nm:
        return ("a", y, mo)
    if "반기보고서" in report_nm or "분기보고서" in report_nm:
        return ("q", y, mo)
    return None


def has_period(d, kind, y, mo):
    """그 공시의 숫자가 파일에 있나. 12월 결산(달력 분기)인 회사만 판정하고
    아니면 None (결산월이 달라 분기 번호를 알 수 없다)."""
    if mo not in (3, 6, 9, 12):
        return None
    qs = {(q.get("y"), q.get("q")) for q in d.get("quarterly") or []}
    if kind == "a":
        return any(a.get("p") == y for a in d.get("annual") or [])
    q = mo // 3
    prev = (y, q - 1) if q > 1 else (y - 1, 4)
    if (y, q) in qs:
        return True
    return False if prev in qs else None      # 앞 분기도 없으면 결산월이 다른 회사일 수 있다


def lagging(calls_left):
    import collect as C
    C.API_KEY = C.get_key()
    kr_checked = jload("data/_checked.json", {}) or {}
    un_checked = jload("data/unlisted/_checked.json", {}) or {}
    filings, page, pages = [], 1, 1
    bgn = (TODAY - timedelta(days=LOOKBACK)).strftime("%Y%m%d")
    while page <= pages and C._call_count < calls_left:
        res = C.api_get("list.json", {"bgn_de": bgn, "end_de": TODAY.strftime("%Y%m%d"),
                                      "pblntf_ty": "A", "page_no": page, "page_count": 100})
        if not (res and res.get("status") == "000"):
            break
        filings += res.get("list", [])
        pages = int(res.get("total_page") or 1)
        page += 1
    partial = page <= pages

    late, missing, seen = [], [], set()
    # 같은 회사가 여러 건 내면 가장 최근 것만
    filings.sort(key=lambda r: r.get("rcept_dt", ""), reverse=True)
    for r in filings:
        nm = r.get("report_nm", "")
        if "기재정정" in nm or "첨부" in nm:
            continue
        exp = expected(nm)
        if not exp:
            continue
        stock = (r.get("stock_code") or "").strip()
        if stock and os.path.exists(os.path.join("data", stock + ".json")):
            tab, code, path, checked, grace = "국내 실적", stock, os.path.join("data", stock + ".json"), kr_checked, 9
        elif os.path.exists(os.path.join("data", "unlisted", r.get("corp_code", "") + ".json")):
            code = r["corp_code"]
            tab, path, checked, grace = "비상장 실적", os.path.join("data", "unlisted", code + ".json"), un_checked, 9
        else:
            continue
        if code in seen:
            continue
        seen.add(code)
        filed = day("%s-%s-%s" % (r["rcept_dt"][:4], r["rcept_dt"][4:6], r["rcept_dt"][6:8]))
        d = jload(path, {}) or {}
        if d.get("source") == "audit":
            continue
        last = day(checked.get(code, "")) or day(d.get("updated"))
        age = (TODAY - filed).days
        row = {"tab": tab, "name": d.get("name") or r.get("corp_name"), "code": code,
               "report": re.sub(r"\s+", " ", nm).strip(), "filed": filed.isoformat(),
               "days": age, "last": last.isoformat() if last else None}
        if (last is None or last < filed):
            if age > grace:
                late.append(row)
        elif age > grace and has_period(d, exp[0], exp[1], exp[2]) is False:
            missing.append(row)
    late.sort(key=lambda x: -x["days"])
    missing.sort(key=lambda x: -x["days"])
    return {"filings": len(filings), "partial": partial, "late": late, "missing": missing,
            "calls": C._call_count}


def market_checks(src, report):
    for market, label in [('KR', '국내'), ('US', '미국')]:
        rows = report[market]['exceptions']
        for key, kind, why in [('returns', 'returns_behind', '수익률이 일봉보다 늦음'),
                               ('chart_' + market.lower(), 'chart_behind', '일봉이 수익률보다 늦음'),
                               ('chart_' + market.lower(), 'missing', '비교 기준일 누락'),
                               ('chart_' + market.lower(), 'action_review', '기업행사 대조 필요'),
                               ('chart_' + market.lower(), 'session_review', '거래 여부 확인 필요')]:
            codes = [c for c, row in rows.items() if row[0] == kind]
            if not codes:
                continue
            for item in src:
                if item['key'] == key:
                    note = '%s %s %d곳 (%s)' % (label, why, len(codes), ', '.join(codes[:4]))
                    if item['status'] == 'ok':
                        item.update(status='warn', msg=note)
                    else:
                        item['msg'] += ' · ' + note


def main():
    from market_refresh import audit
    report = audit()
    src = freshness()
    market_checks(src, report)
    held = sorted(code for suffix in ('', '_us')
                  for code, record in (jload('data/flow/_fail%s.json' % suffix) or {}).items()
                  if isinstance(record, dict) and record.get('held'))
    if held:
        src.append(dict(key='flow_held', name='돈의 흐름', page='flow.html', status='warn',
                        last=None, days=None, msg='새 숫자 검증 보류 %d곳 (%s)' % (len(held), ', '.join(held[:5])),
                        note='기존 카드 유지 · 다음 수집일에 재검토'))
    previous = jload(OUT, {}) or {}
    lag = previous.get("filings")
    checked = previous.get("filings_checked", previous.get("checked"))
    if "--local" not in sys.argv:
        try:
            fresh = lagging(MAX_CALLS)
            if fresh and not fresh.get("error"):
                lag, checked = fresh, NOW.strftime("%Y-%m-%d %H:%M")
            else:
                lag = dict(lag or {}, error="공시 조회 미완료")
        except Exception:
            lag = dict(lag or {}, error="공시 조회 실패")
    if lag and not lag.get("error"):
        # 늦은 공시가 있으면 그 탭도 '주의'
        for s in src:
            tab = {"kr": "국내 실적", "unlisted": "비상장 실적"}.get(s["key"])
            n = sum(1 for x in lag["late"] + lag["missing"] if x["tab"] == tab)
            if tab and n:
                prefix = "" if s["status"] == "ok" else s["msg"] + " · "
                if s["status"] == "ok":
                    s["status"] = "warn"
                s["msg"] = prefix + "새 공시 %d건 반영 안 됨" % n
    worst = "bad" if any(s["status"] == "bad" for s in src) else \
            "warn" if any(s["status"] == "warn" for s in src) else "ok"
    payload = {"checked": NOW.strftime("%Y-%m-%d %H:%M"), "status": worst,
               "sources": src, "filings": lag, "filings_checked": checked, "market_dates": report}
    if "--if-changed" in sys.argv and dict(payload, checked=previous.get('checked')) == previous:
        return
    os.makedirs("data", exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=1)

    mark = {"ok": "정상", "warn": "주의", "bad": "문제"}
    print("점검 %s · 전체 %s" % (payload["checked"], mark[worst]))
    for s in src:
        print("  [%s] %-22s 마지막 %s  %s  %s" % (mark[s["status"]], s["name"], s["last"] or "-",
                                             s["msg"], s["note"]))
    if "--local" in sys.argv:
        print("  공시 점검 재사용", checked, "· 이 실행 DART 호출 0회")
    elif lag and lag.get("error"):
        print("  ! 공시 점검 실패: %s" % lag["error"])
    elif lag:
        print("\n최근 %d일 정기공시 %d건%s · DART %d회"
              % (LOOKBACK, lag["filings"], " (일부만 봄)" if lag["partial"] else "", lag["calls"]))
        for x in lag["late"][:30]:
            print("  늦음     %-8s %-14s %s  %s 공시 · %d일째" % (x["tab"], x["name"], x["report"], x["filed"], x["days"]))
        for x in lag["missing"][:30]:
            print("  숫자 없음 %-8s %-14s %s  %s 공시" % (x["tab"], x["name"], x["report"], x["filed"]))
    print("\n저장: %s" % OUT)


if __name__ == "__main__":
    main()
