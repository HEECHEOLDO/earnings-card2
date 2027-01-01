#!/usr/bin/env python3
"""
SEC EDGAR(XBRL) -> data/us/{티커}.json 수집기
환율 -> data/fx.json

사용법 (설정 없이 바로 실행):
    python3 collect_us.py --verify          # 티커 -> CIK 확인만 (SEC 호출 1회)
    python3 collect_us.py                   # us_tickers.txt 의 종목 수집
    python3 collect_us.py AAPL MSFT         # 종목 직접 지정
    python3 collect_us.py --fx              # 환율만 갱신
    python3 collect_us.py --debug AAPL      # 태그 매칭 과정 출력

SEC API 는 키가 필요 없고 하루 한도도 없습니다.
User-Agent 헤더와 초당 10회 제한만 지키면 됩니다.
표준 라이브러리만 사용합니다.
"""

import io
import json
import source_capture as capture
import math
import re
import os
import sys
import time
import zipfile
import urllib.request
import urllib.error
from datetime import datetime, timezone, timedelta

# SEC 는 "이름 이메일" 형식의 User-Agent 를 요구한다.
# 이메일 형식이 없으면 403 을 돌려준다. 아래 주소를 본인 것으로 바꿔두면 가장 안전하다.
# 환경변수 SEC_UA 또는 --ua "이름 메일주소" 로도 지정할 수 있다.
UA = os.environ.get("SEC_UA") or "fincard personal project heecheoldo@gmail.com"

SEC_TICKERS = "https://www.sec.gov/files/company_tickers.json"
SEC_FACTS = "https://data.sec.gov/api/xbrl/companyfacts/CIK%s.json"

OUT_DIR = "data/us"
FX_PATH = "data/fx.json"
CACHE_DIR = ".cache"

YEARS = 10
QUARTERS = 10
SLEEP = 0.15          # 초당 10회 제한 -> 넉넉히 여유

DEFAULT_TICKERS = ["AAPL", "MSFT", "NVDA"]

# 지수 구성종목 목록 (위키백과). 표 구조가 안정적이고 자주 갱신된다.
INDEX_SOURCES = [
    ("S&P 500", "https://en.wikipedia.org/wiki/List_of_S%26P_500_companies"),
    ("나스닥 100", "https://en.wikipedia.org/wiki/Nasdaq-100"),
]

# 티커가 다른 법인으로 옮겨간 경우 CIK 를 직접 지정한다
# 법인이 바뀌어 티커가 새 CIK 로 옮겨간 종목.
# '새 CIK 옛 CIK' 순서로 적으면 둘을 합쳐 10년을 채운다.
CIK_OVERRIDE = {
    "XOM": "34088",
    "BLK": "2012383 1364742",
    "SYY": "2134688 96021",       # 시스코 지주사 전환(2026) — 새 법인 + 옛 법인(Sysco Corp) 자료
}

BANK_REV = "zzBankTotalRevenue"
# 같은 기간 다른 매출 태그가 1.5배 넘게 크면 앞 태그는 매출 '일부'로 본다
# (번지 54억 vs 238억, 크라운캐슬 0.3억 vs 9.9억, 노던트러스트 13.7억 vs 22.9억).
# 1.5배 아래 차이(주세 포함 여부, 파생상품 손익 등)는 원래 고른 태그를 그대로 쓴다.
REV_PARTIAL = 1.5
REV_FILL = ["OperatingLeaseLeaseIncome"]
PRETAX_SUM = "zzPretaxDomesticPlusForeign"   # 세전이익 = 국내분 + 해외분 (BNY 처럼 둘로만 적는 회사)

# 회사마다 쓰는 태그가 다르다. 앞에서부터 순서대로 시도한다.
# 같은 뜻이라 합쳐도 되는 태그들.
# 회사는 중간에 태그를 바꾼다. 애플은 FY2017 까지 SalesRevenueNet,
# 그 뒤로 RevenueFromContract... 를 쓴다. 하나만 골라선 10년을 못 채운다.
TAGS = {
    "rev": ["RevenueFromContractWithCustomerExcludingAssessedTax",
            "RevenueFromContractWithCustomerIncludingAssessedTax",
            "Revenues", "SalesRevenueNet", "SalesRevenueGoodsNet",
            "RevenuesNetOfInterestExpense", "RevenuesExcludingInterestAndDividends",
            "TotalRevenuesAndOtherIncome",
            # 전력·가스 회사 (엑셀에너지는 2019년 이후 이것만 쓴다)
            "RegulatedAndUnregulatedOperatingRevenue",
            # 은행 '매출' = 순이자이익 + 비이자이익. add_bank_revenue() 가 만들어 넣는 가상 태그
            BANK_REV],
    "op":  ["OperatingIncomeLoss"],
    "ni":  ["NetIncomeLoss", "ProfitLoss"],
    "assets": ["Assets"],
    "liab":   ["Liabilities"],
    "equity": ["StockholdersEquity",
               "StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest"],
    "dps": ["CommonStockDividendsPerShareDeclared",
            "CommonStockDividendsPerShareCashPaid"],
    # 배당 지급액(현금흐름표). 달러 금액이라 액면분할과 무관해
    # 주당배당금·주식수가 서로 어긋나도 영향을 받지 않는다.
    "divpaid": ["PaymentsOfDividendsCommonStock",
                "PaymentsOfDividends",
                "PaymentsOfOrdinaryDividends"],
    # 배당성향 계산용 — 미국 공시에는 배당총액이 없어서 주식 수로 역산한다
    "shares": ["WeightedAverageNumberOfDilutedSharesOutstanding",
               "WeightedAverageNumberOfSharesOutstandingBasic",
               "WeightedAverageNumberOfDilutedSharesOutstandingBasicAndDiluted"],
}

PRETAX_TAGS = ("IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest",
               "IncomeLossFromContinuingOperationsBeforeIncomeTaxesMinorityInterestAndIncomeLossFromEquityMethodInvestments",
               PRETAX_SUM)


def op_kind():
    """영업이익 자리에 맨 먼저 쓴 태그가 세전이익이면 "pretax" — 카드 이름표를 '세전이익'으로 (us.html OP()).
    손익계산서에 영업이익 줄이 없는 회사(은행·보험·제약·정유 등). 2027-01 SEC 대조: 1,507곳 중 254곳."""
    first = (_used_tag.get("op") or "").split("(")[0]
    return "pretax" if first in PRETAX_TAGS else None


# 뜻이 달라서 합치면 안 되는 대체 태그. 위쪽이 아예 없을 때만 쓴다.
FALLBACK = {
    "op": ["IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest",
           "IncomeLossFromContinuingOperationsBeforeIncomeTaxesMinorityInterestAndIncomeLossFromEquityMethodInvestments",
           # ...Domestic / ...Foreign 은 세전이익의 국내·해외 일부라 따로는 쓰지 않는다
           # (엑손 2025 영업이익이 국내분 110억 달러로 나왔다 — 전체 413억). 둘을 더한 값만 쓴다
           PRETAX_SUM,
           "IncomeLossFromContinuingOperationsIncludingPortionAttributableToNoncontrollingInterest",
           "OperatingIncomeLossBeforeDepreciationDepletionAmortizationAndExplorationExpense"],
    # GrossProfit(매출총이익)은 쓰지 않는다 — 영업이익보다 몇 배 커서 이익률이 엉터리가 된다
    # (나이키 영업이익률이 43%로 나왔다. 실제 약 10%). 영업이익이 없으면 빈칸이 낫다.
    "ni": ["NetIncomeLossAvailableToCommonStockholdersBasic"],
    # 은행·보험·리츠는 '매출'이라는 항목 자체를 안 쓰는 경우가 많다
    "rev": ["InterestAndDividendIncomeOperating",
            "InterestIncomeExpenseNet",
            "InterestIncomeExpenseAfterProvisionForLoanLoss",
            "RevenuesNetOfInterestExpense",
            "PremiumsEarnedNet",
            "RealEstateRevenueNet",
            "RevenueMineralSales"],
}

INSTANT = {"assets", "liab", "equity"}     # 시점 데이터 (기간이 아님)

try:                                        # 두 출처로 확인해 고친 값 (부호가 뒤집혀 들어온 해 등)
    REVIEWED = {k: v for k, v in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "config", "reviewed_us.json"),
                                                 encoding="utf-8")).items() if not k.startswith("_")}
except (OSError, ValueError):
    REVIEWED = {}

DEBUG = False
_calls = 0


def log(*a):
    print(*a, file=sys.stderr, flush=True)


def dbg(*a):
    if DEBUG:
        log("   ·", *a)


def get(url, tries=3):
    global _calls
    req = urllib.request.Request(url, headers={
        "User-Agent": UA,
        "Accept": "application/json, text/plain, */*",
        "Accept-Encoding": "gzip",
    })
    last = None
    for i in range(tries):
        try:
            _calls += 1
            capture.meter('sec','retry' if i else 'attempt')
            with urllib.request.urlopen(req, timeout=40) as r:
                raw = r.read()
                if r.headers.get("Content-Encoding") == "gzip":
                    import gzip
                    raw = gzip.decompress(raw)
            time.sleep(SLEEP)
            return raw
        except urllib.error.HTTPError as e:
            capture.meter('sec','limited' if e.code==429 else 'failure')
            last = e
            if e.code == 404:
                return None
            if e.code == 403:
                log("\n! SEC 가 403(거부)을 돌려줬습니다.")
                log("  User-Agent 에 이메일 형식 연락처가 있어야 합니다.")
                log("  해결: collect_us.py 위쪽 UA 를 \"이름 본인메일@example.com\" 으로 바꾸거나")
                log("        SEC_UA=\"이름 본인메일@example.com\" python3 collect_us.py 로 실행하세요.")
                sys.exit(1)
            time.sleep(1.5 + i)
        except Exception as e:            # noqa: BLE001
            capture.meter('sec','failure')
            last = e
            time.sleep(1.5 + i)
    log("  ! 호출 실패:", url.split("/")[-1], last)
    return None


def get_json(url):
    b = get(url)
    if b is None:
        return None
    try:
        return json.loads(b.decode("utf-8"))
    except Exception:                     # noqa: BLE001
        return None


# ------------------------------------------------- 티커 -> CIK

def load_cik_map():
    os.makedirs(CACHE_DIR, exist_ok=True)
    cached = os.path.join(CACHE_DIR, "company_tickers.json")
    if not os.path.exists(cached):
        log("company_tickers.json 내려받는 중… (최초 1회)")
        b = get(SEC_TICKERS)
        if b is None:
            sys.exit("티커 목록을 받지 못했습니다.")
        with open(cached, "wb") as f:
            f.write(b)
    with open(cached, encoding="utf-8") as f:
        raw = json.load(f)
    m = {}
    for v in raw.values():
        m[v["ticker"].upper()] = {"cik": "%010d" % int(v["cik_str"]),
                                  "name": v["title"]}
    log("상장사 매핑 %d건" % len(m))
    return m


# ------------------------------------------------- 사실(fact) 추출

def _days(a, b):
    return (datetime.strptime(b, "%Y-%m-%d") - datetime.strptime(a, "%Y-%m-%d")).days


def fy_of(end):
    """기간 종료일에서 회계연도를 정한다.

    companyfacts 의 fy 필드는 '그 숫자의 연도'가 아니라
    '어느 보고서에 실렸는지'를 뜻한다. 10-K 하나에 3개 연도가 들어 있고
    셋 다 같은 fy 가 붙으므로, 종료일을 기준으로 삼아야 한다.
    """
    d = datetime.strptime(end, "%Y-%m-%d")
    # 1월 초에 끝나는 52/53주 회계연도는 사실상 전년도다 (1월 말 결산은 그대로)
    if d.month == 1 and d.day <= 10:
        return d.year - 1
    return d.year


# 자동 탐색용 — 알려진 태그가 하나도 없을 때 이름으로 찾는다
DISCOVER = {
    "rev": ("revenue",),
    "op": ("operatingincome", "incomelossfromcontinuingoperationsbefore",
           "incomebeforeincometax", "incomelossbeforeincometax"),
    "ni": ("netincomeloss",),
}
# 매출로 오인하기 쉬운 것들 (부문·이연·미수 등)
DISCOVER_SKIP = ("deferred", "unearned", "receivable", "remaining",
                 # 인수 가정(pro forma) 매출, 세전이익의 국내·해외 일부 — 회사 전체 값이 아니다
                 # (APA 매출이 인수 가정 매출로, JPM 영업이익이 국내분으로 들어가 있었다)
                 "proforma", "domestic", "foreign",
                 "percentage", "concentration", "segment", "peritem")

_used_tag = {}
FILED = {}            # {항목: {회계연도: 그 값을 가져온 공시의 제출일}} — 액면분할 환산에 쓴다


def _usable(rows, kind):
    """이 태그로 건질 수 있는 연간 데이터가 몇 개인지 센다."""
    n = 0
    for r in rows:
        if not r.get("end"):
            continue
        if kind in INSTANT:
            n += 1
            continue
        if not r.get("start"):
            continue
        try:
            d = _days(r["start"], r["end"])
        except Exception:                 # noqa: BLE001
            continue
        if 330 <= d <= 400:
            n += 1
    return n


def pick_units(facts, kind):
    """해당 항목의 값 목록을 태그별로, 실한 순서대로 돌려준다.

    여러 태그를 뒤섞으면 뜻이 조금씩 다른 값이 섞여 숫자가 틀어진다.
    주력 태그를 먼저 쓰고 빈 해만 다른 태그로 메운다.
    """
    us = facts.get("facts", {}).get("us-gaap", {})
    want = ("shares",) if kind == "shares" else ("USD", "USD/shares", "USD-per-shares")

    def units_of(node):
        for unit in want:
            if unit in node.get("units", {}):
                return unit, node["units"][unit]
        return None, None

    def gather(tags):
        out = []
        for tag in tags:
            node = us.get(tag)
            if not node:
                continue
            unit, rs = units_of(node)
            if not rs:
                continue
            n = _usable(rs, kind)
            if not n and kind not in INSTANT and any(
                    r.get("start") and r.get("end") and 80 <= _days(r["start"], r["end"]) <= 100
                    for r in rs):
                n = 0.5                   # 연간은 아직 없고 분기만 있는 새 태그
            if n:
                out.append((n, tag, rs))
        out.sort(key=lambda x: -x[0])
        return out

    groups = gather(TAGS[kind])
    if not any(n >= 1 for n, _, _ in groups):
        # 연간 값이 있는 주 태그가 없으면 대체 태그를 앞에, 분기만 있는 새 태그는 뒤에
        fb = gather(FALLBACK.get(kind, []))
        # 대체 태그에도 연간 값이 없으면(상장 첫해라 분기만 있는 회사: 스페이스X) 주 태그(영업이익)를 앞에 — 세전이익이 영업이익 자리에 들어가지 않게
        groups = (fb + groups) if any(n >= 1 for n, _, _ in fb) else (groups + fb)
    elif FALLBACK.get(kind):
        # 주 태그를 예전에만 쓰고 그만둔 회사: 대체 태그가 1년 넘게 더 최근까지 있으면 대체 태그를 앞에
        # (버크셔: 영업이익 태그는 2013년이 마지막, 세전이익은 지금까지 — 영업이익이 전부 비어 있었다)
        def last_end(gs):
            return max((r.get("end", "") for _, _, rows in gs for r in rows), default="")
        fb = gather(FALLBACK[kind])
        le_main, le_fb = last_end(groups), last_end(fb)
        if fb and le_main and le_fb and le_fb > le_main and _days(le_main, le_fb) > 365:
            have = {t for _, t, _ in fb}
            groups = fb + [g for g in groups if g[1] not in have]
    if kind == "rev" and groups:
        # 빈 기간만 메우는 태그 (리츠 임대수익: 비브마크는 2021년 이후 이것만 쓴다)
        have = {t for _, t, _ in groups}
        groups = groups + [g for g in gather(REV_FILL) if g[1] not in have]
    if kind == "ni" and groups:
        # 순이익은 대체 태그(보통주 귀속 순이익)를 뒤에 붙여 빈 분기만 메운다
        # (부킹홀딩스는 분기 순이익을 그 태그로만 적어 분기 순이익이 전부 비어 있었다)
        have = {t for _, t, _ in groups}
        groups = groups + [g for g in gather(FALLBACK.get(kind, [])) if g[1] not in have]

    if not groups:
        keys = DISCOVER.get(kind)
        if keys:
            cands = []
            for tag, node in us.items():
                low = tag.lower()
                if not any(k in low for k in keys):
                    continue
                if any(x in low for x in DISCOVER_SKIP):
                    continue
                unit, rs = units_of(node)
                if not rs:
                    continue
                n = _usable(rs, kind)
                if n:
                    cands.append((n, tag, rs))
            cands.sort(key=lambda x: -x[0])
            if cands:
                log("  · %s 태그 자동 탐색 -> %s (%d개)" % (kind, cands[0][1], cands[0][0]))
                groups = cands[:1]

    if groups:
        _used_tag[kind] = " > ".join("%s(%d)" % (t, n) for n, t, _ in groups)
        dbg("%s <- %s" % (kind, _used_tag[kind]))
    else:
        dbg("%s <- 없음" % kind)
    return groups


def all_rows(facts, kind):
    """태그 구분 없이 전부 이어붙인 목록 (기간 판단 등 보조용)."""
    out = []
    for _, _, rows in pick_units(facts, kind) or []:
        out.extend(rows)
    return out


def fiscal_end_month(facts):
    """이 회사의 회계연도가 몇 월에 끝나는지 알아낸다.
    연간(약 1년)에 해당하는 값들의 종료월 중 가장 흔한 달."""
    rows = all_rows(facts, "rev")
    # 최근 몇 년만 본다 — 결산월을 바꾼 회사(L3해리스: 2019년까지 6월 결산 → 이후 12월)는
    # 전체에서 가장 흔한 달을 고르면 지금 분기가 엉뚱한 연도로 붙는다
    ends = sorted(r["end"] for r in rows if r.get("end"))
    if ends:
        lo = "%d" % (int(ends[-1][:4]) - 3)
        recent = [r for r in rows if (r.get("end") or "") >= lo]
        if recent:
            rows = recent
    counts = {}
    for r in rows:
        if not r.get("start") or not r.get("end"):
            continue
        try:
            if not (330 <= _days(r["start"], r["end"]) <= 400):
                continue
        except Exception:                 # noqa: BLE001
            continue
        m = int(r["end"][5:7])
        if m == 1 and int(r["end"][8:10]) <= 10:
            m = 12                        # 1월 초에 끝나는 52/53주 회계연도 = 12월 결산 (L3해리스: 분기 연도가 1년씩 밀렸다)
        counts[m] = counts.get(m, 0) + 1
    if not counts:
        return 12
    return max(counts.items(), key=lambda kv: kv[1])[0]


def fiscal_periods(facts):
    """연간 손익 항목이 가리키는 실제 결산 구간. 10-Q의 최근 12개월과 구분한다."""
    votes = {}
    for kind in ("rev", "ni", "op"):
        for _, tag, rows in pick_units(facts, kind):
            for r in rows:
                if (r.get("form") or "").split("/")[0] not in ("10-K", "20-F", "40-F"):
                    continue
                start, end = r.get("start"), r.get("end")
                if not start or not end:
                    continue
                try:
                    if not 330 <= _days(start, end) <= 400:
                        continue
                    fy = fy_of(end)
                except ValueError:
                    continue
                bucket = votes.setdefault(fy, {}).setdefault((start, end), set())
                bucket.add((kind, tag, r.get("accn")))
    return {fy: max(pairs, key=lambda pair: (len(pairs[pair]), pair[1]))
            for fy, pairs in votes.items()}


def at_fiscal_close(row, periods, instant=False):
    period = periods.get(fy_of(row["end"]))
    if period:
        return row["end"] == period[1] and (instant or row.get("start") == period[0])
    # 첫 연차보고서 이전의 상장신고서 등은 유지하되 분기 말·TTM을 연간으로 쓰지 않는다.
    return (row.get("form") or "").split("/")[0] != "10-Q"


def annual_series(facts, kind, periods=None):
    """회계연도별 값. {fy: val}

    앞선 태그가 값을 가진 해는 그대로 두고, 없는 해만 뒤 태그로 채운다.
    """
    if periods is None:
        periods = fiscal_periods(facts)
    groups = pick_units(facts, kind)
    if not groups:
        return {}
    out = {}
    kept = dropped = 0
    FILED[kind] = {}
    for _, _, rows in groups:
        one, seen = {}, {}
        for r in rows:
            if not r.get("end"):
                continue
            if kind not in INSTANT:
                if not r.get("start"):
                    continue
                try:
                    d = _days(r["start"], r["end"])
                except Exception:         # noqa: BLE001
                    continue
                if d < 330 or d > 400:
                    dropped += 1
                    continue
            if not at_fiscal_close(r, periods, kind in INSTANT):
                continue
            fy = fy_of(r["end"])
            filed = r.get("filed", "")
            if fy not in seen or filed >= seen[fy]:
                seen[fy] = filed
                one[fy] = r["val"]
            kept += 1
        for fy, v in one.items():
            if kind == "rev" and fy in out and v is not None and out[fy] is not None:
                if v > out[fy] * REV_PARTIAL:
                    out[fy] = v               # 앞 태그가 매출 일부만 적은 경우 (리츠의 고객계약수익 등)
            else:
                if fy not in out:
                    FILED[kind][fy] = seen.get(fy, "")
                out.setdefault(fy, v)         # 앞 태그 우선
    dbg("%s 연간: 채택 %d, 기간 불일치 %d -> %d개 연도" % (kind, kept, dropped, len(out)))
    return out


# SEC 원문에서 확인한 결산 변경. 기존 연도에 새 달력의 비교분기를 섞지 않는다.
# CIK → (기존 연간 종료일, 기존 결산월, 새 달력 최초 정규 분기 시작일)
CALENDAR_CHANGES = {
    1048911: ("2026-05-31", 5, "2026-07-01"),  # FedEx 0001048911-26-000131
    2011641: ("2025-07-31", 7, "2026-01-01"),  # Ferguson 10-KT
}


def quarter_slot(end, fy_end_month, change=None):
    """52/53주 결산은 다음 달 초까지 허용. 비교용으로 겹치는 분기는 배제."""
    y, m, day = map(int, end.split("-"))
    if change:
        close, old_month, first = change
        if end <= close:
            fy_end_month = old_month
            if (m - old_month) % 3:
                return None
        elif end < first:
            return None
        else:
            fy_end_month = 12
            if m % 3:
                return None
    if day <= 10:
        if m == 1:
            y -= 1
            m = 12
        else:
            m -= 1
    return y + int(m > fy_end_month), ((m - fy_end_month - 1) % 12) // 3 + 1


def quarter_series(facts, kind, fy_end_month=12, change=None):
    """분기별 값. {(fy, q): val}"""
    groups = pick_units(facts, kind)
    if not groups:
        return {}
    byend, tagof = {}, {}
    first, formof = {}, {}
    for _, tag, rows in groups:
        seen = {}
        one = {}
        # 회사가 4분기 칸(약 3개월)에 연간 값을 그대로 적은 경우 (L3해리스 2024·2025 4분기 = 연간 매출) — 버린다
        ann_vals = set()
        for r in rows:
            try:
                if r.get("start") and r.get("end") and 330 <= _days(r["start"], r["end"]) <= 400:
                    ann_vals.add((r["end"], r["val"]))
            except Exception:             # noqa: BLE001
                pass
        for r in rows:
            if (r.get("end"), r.get("val")) in ann_vals and r.get("start"):
                try:
                    if _days(r["start"], r["end"]) < 200:
                        continue
                except Exception:         # noqa: BLE001
                    pass
            if not r.get("start") or not r.get("end"):
                continue
            try:
                d = _days(r["start"], r["end"])
            except Exception:             # noqa: BLE001
                continue
            if d < 80 or d > 100:
                continue
            key = r["end"]
            filed = r.get("filed", "")
            if key not in seen or filed >= seen[key]:
                seen[key] = filed
                one[key] = r["val"]
                formof[key] = r.get("form") or ""
            if key not in first or filed < first[key][0]:
                first[key] = (filed, r["val"])
        for k, v in one.items():
            if kind == "rev" and k in byend and v is not None and byend[k] is not None:
                if v > byend[k] * REV_PARTIAL:
                    byend[k], tagof[k] = v, tag
            elif k not in byend:
                byend[k], tagof[k] = v, tag

    # 같은 분기의 실제 주말·달력 말일이 함께 있더라도 다음 분기 칸으로 밀지 않는다.
    # 10-K의 연간 분기표와 실제 종료월 말일에 가까운 자료를 우선한다.
    slots = {}
    for end, val in byend.items():
        slot = quarter_slot(end, fy_end_month, change)
        if slot is None:
            continue
        if change and change[0][:4] == end[:4] and end > change[0]:
            # 같은 해에 이미 FY 4분기가 끝난 경우. 새 달력의 분기는 별도 보관.
            slot = (int(end[:4]), 4 + slot[1])
        month = change[1] if change and end <= change[0] else (12 if change else fy_end_month)
        offset = (int(end[5:7]) - month) % 3
        rank = (offset == 0 or (offset == 1 and int(end[8:]) <= 10),
                formof.get(end, "").startswith("10-K"), end)
        if slot not in slots or rank > slots[slot][0]:
            slots[slot] = (rank, end, val)
    groups2 = {}
    for (fy, qn), (_, end, val) in slots.items():
        groups2.setdefault(fy, []).append((end, val))
    numbers = {end: qn for (_, qn), (_, end, _) in slots.items()}
    if kind == "rev":
        # 3개월 칸에 연간 값을 적은 경우 (L3해리스 FY2025 10-K: 연간 매출 21,865 를 10~12월 기간으로 태그) —
        # 같은 해 다른 분기 중앙값의 3배가 넘는 칸은 버린다 (계절성이 큰 인튜이트 3분기도 2배 남짓)
        for fy, items in groups2.items():
            vals = [v for _, v in items if v]
            if len(vals) < 3:
                continue
            keep = []
            for end, val in items:
                others = sorted(v for e, v in items if e != end and v)
                med = others[len(others) // 2] if others else 0
                if val and med > 0 and val > 3 * med and str(formof.get(end, "")).startswith("10-K"):   # 연간보고서에서 온 칸만 (모더나 2026년 3분기처럼 분기 매출이 진짜로 뛴 경우는 그대로)
                    log("  [버림] %s 끝 분기 매출 %s — 같은 해 다른 분기(%s)의 3배 넘음 (연간 값 오기)"
                        % (end, f"{val / 1e6:,.0f}", f"{med / 1e6:,.0f}"))
                    continue
                keep.append((end, val))
            groups2[fy] = keep
    out = {}
    for fy, items in groups2.items():
        for end, val in sorted(items):
            qn = numbers[end]
            out[(fy, qn)] = val
            QTAG[(kind, fy, qn)] = tagof.get(end)
            # 나중 공시가 그 분기를 25% 넘게 고쳐 적었으면(사업 분할·매각 후 기준) 표시한다 — 하니웰 2025·2026년 3분기
            f0 = first.get(end)
            if kind == "rev" and f0 and f0[1] and val and abs(val / f0[1] - 1) > 0.25:
                QRESTATED.add((fy, qn))
    dbg("%s 분기: %d개 (결산 %d월 기준)" % (kind, len(out), fy_end_month))
    return out


QTAG = {}       # (항목, 회계연도, 분기) -> 그 값을 가져온 태그
Q4FILED = {}    # 회계연도 -> 4분기를 만들 때 쓴 연간 매출의 제출일
QRESTATED = set()   # (회계연도, 분기) — 나중 공시가 크게 고쳐 적은 분기 (분할·매각 후 기준)


RECOVERED = {}    # 회계연도 -> 3개월 칸에 잘못 적힌 연간 매출 (그 해 연간이 따로 없을 때만)


def recover_misdated_annual(facts):
    """연간 보고서(10-K)가 연간 매출을 3개월 기간으로 잘못 태그한 경우 그 값을 그 해 연간으로 쓴다
    (L3해리스 FY2025: 21,865 를 10~12월 기간으로 적고 1년 기간 값은 없다 — 연간과 4분기가 둘 다 비었다).
    조건: 그 해 1년 기간 매출이 없고, 10-K 의 3개월 칸 값이 같은 해 다른 분기 중앙값의 3배 넘음."""
    RECOVERED.clear()
    rows = all_rows(facts, "rev")
    have = set()
    qs = {}
    for r in rows:
        if not (r.get("start") and r.get("end")):
            continue
        try:
            d = _days(r["start"], r["end"])
        except Exception:                 # noqa: BLE001
            continue
        fy = fy_of(r["end"])
        if 330 <= d <= 400:
            have.add(fy)
        elif 80 <= d <= 100:
            qs.setdefault(fy, []).append(r)
    for fy, lst in qs.items():
        if fy in have:
            continue
        for r in lst:
            if (r.get("form") or "").startswith("10-K"):
                others = sorted(x["val"] for x in lst if x is not r and x.get("val") and x["end"] != r["end"])
                med = others[len(others) // 2] if others else 0
                if med > 0 and r.get("val") and r["val"] > 3 * med:
                    RECOVERED[fy] = r["val"]
                    log("  [보충] FY%d 연간 매출 %s — 10-K 가 3개월 칸에 적은 값" % (fy, f"{r['val'] / 1e6:,.0f}"))
                    break
    return RECOVERED


def annual_cands_of_tag(facts, tag, fy, periods=None):
    """그 해 연간 값 후보 [(제출일, 값)] — 나중 공시가 사업 매각 등으로 과거 연간을 고쳐 적으면 여럿이 된다."""
    if periods is None:
        periods = fiscal_periods(facts)
    if tag == BANK_REV:
        node = (facts.get("facts", {}).get("us-gaap", {}) or {}).get(BANK_REV)
    else:
        node = facts.get("facts", {}).get("us-gaap", {}).get(tag)
    out = []
    for r in ((node or {}).get("units", {}) or {}).get("USD", []):
        if not r.get("start") or not r.get("end"):
            continue
        try:
            if not 330 <= _days(r["start"], r["end"]) <= 400:
                continue
        except Exception:                 # noqa: BLE001
            continue
        if fy_of(r["end"]) == fy and r.get("val") is not None and at_fiscal_close(r, periods):
            out.append((r.get("filed", ""), r["val"]))
    return sorted(out)


def annual_of_tag(facts, tag, fy):
    """특정 태그의 연간 값 (4분기를 '연간 - 1~3분기'로 만들 때 같은 태그끼리 빼려고)."""
    candidates = annual_cands_of_tag(facts, tag, fy)
    return candidates[-1][1] if candidates else None


def mil(v):
    """달러 -> 백만 달러, 소수 1자리."""
    return None if v is None else round(v / 1e6, 1)


# ------------------------------------------------- 종목 하나

def normalize_shares(shares):
    """주식 수 단위를 맞춘다.

    같은 회사가 어떤 해는 '주', 어떤 해는 '백만 주'로 공시하는 경우가 있다.
    연도별 값이 서로 비슷해지도록 1000의 거듭제곱으로 눈금을 맞춘다.
    """
    vals = [v for v in shares.values() if v and v > 0]
    if len(vals) < 2:
        return shares
    # 가장 큰 값을 기준으로 삼는다. 단위가 섞이면 '주' 단위 쪽이 크고,
    # 그게 실제 주식 수이므로 작은 쪽을 끌어올려야 한다.
    med = max(vals)
    out = {}
    for fy, v in shares.items():
        if not v or v <= 0:
            out[fy] = v
            continue
        best, bestdiff = v, abs(math.log10(v / med))
        for e in (-6, -3, 3, 6):
            cand = v * (10 ** e)
            diff = abs(math.log10(cand / med))
            if diff < bestdiff:
                best, bestdiff = cand, diff
        out[fy] = best
    return out


def find_restatement(annual):
    """사업 분할 등으로 과거 실적 기준이 바뀐 지점을 찾는다.

    SEC 에는 원본과 재작성본이 모두 있고 우리는 최근 제출본을 쓴다.
    그런데 재작성이 최근 몇 년만 이뤄지면 그 앞뒤로 기준이 갈려
    매출이 갑자기 20% 넘게 꺾인 것처럼 보인다.
    """
    for i in range(len(annual) - 1, 0, -1):
        a, b = annual[i - 1].get("rev"), annual[i].get("rev")
        if not a or not b or a <= 0:
            continue
        drop = (a - b) / a
        if drop >= 0.14:                  # 한 해 만에 14% 넘게 감소
            # 앞뒤 모두 안정적이어야 '기준이 바뀐 것'이다.
            # 경기민감주처럼 원래 오르내리는 회사와 구분하기 위함.
            before = [x.get("rev") for x in annual[:i] if x.get("rev")]
            after = [x.get("rev") for x in annual[i:] if x.get("rev")]
            if len(before) < 2 or len(after) < 2:
                continue
            if max(before) / min(before) < 1.35 and max(after) / min(after) < 1.20:
                return annual[i]["p"]
    return None


def payout_of(fy, A):
    """배당성향(%) = 주당배당금 x 주식수 / 순이익.

    미국 공시에는 배당총액 항목이 없어서 주식 수로 역산한다.
    """
    ni = A["ni"].get(fy)
    if not ni or ni <= 0:
        return None

    paid = A.get("divpaid", {}).get(fy)
    if paid:
        v = abs(paid) / ni * 100          # 현금흐름표는 음수로 적히기도 한다
    else:
        dps, sh = A["dps"].get(fy), A["shares"].get(fy)
        if not dps or not sh or sh <= 0:
            return None
        v = dps * sh / ni * 100
    # 일회성 손실로 순이익이 급감한 해는 배당성향이 수백 %가 되기도 한다.
    # (코카콜라 2017 세제개편, 알트리아 JUUL 상각 등) 그것도 사실이므로 살린다.
    # 다만 자릿수가 어긋난 수준(2000% 초과)은 데이터 오류로 보고 버린다.
    if v <= 0 or v > 2000:
        return None
    return round(v, 1)


CLEAN_RATIOS = [2, 3, 4, 5, 7, 10, 20]


def fix_dps_units(annual):
    """단위를 잘못 적은 해 (시게이트 FY2022: $2.77 을 2,770,000 으로) — 다른 해 중앙값의 1,000배가 넘으면
    1,000 이나 1,000,000 으로 나눠 중앙값 근처(0.5~2배)에 들어오면 그 값으로, 아니면 비운다."""
    vals = sorted(r["dps"] for r in annual if r.get("dps"))
    if len(vals) < 3:
        return
    med = vals[len(vals) // 2]
    for r in annual:
        d = r.get("dps")
        if not d or not med or d / med < 1000:
            continue
        new = None
        for k in (1e3, 1e6):
            if 0.5 <= (d / k) / med <= 2:
                new = round(d / k, 4)
                break
        log("  [보정] FY%d 주당배당금 %s -> %s (단위 오류)" % (r["p"], d, new))
        r["dps"] = new


def fix_dps_scale(annual, A):
    """주당배당금이 연간 값이 아닌 해를 찾아 바로잡는다.

    분기 배당금이 연간 자리에 들어가는 일이 잦다.
    같은 해의 '배당 지급액 ÷ 주식 수' 와 대조하면 몇 배 어긋났는지 알 수 있다.
    깔끔한 배수(2·4·10 등)로 어긋날 때만 고친다.
    """
    paid, sh = A.get("divpaid", {}), A.get("shares", {})

    # 먼저 연도별로 '지급액 ÷ 주식수' 가 주당배당금의 몇 배인지 잰다
    ratios = {}
    for r in annual:
        y = r["p"]
        dv, pv, s2 = r.get("dps"), paid.get(y), sh.get(y)
        if dv and pv and s2 and s2 > 0 and dv > 0:
            ratios[y] = abs(pv) / s2 / dv

    if len(ratios) < 3:
        return False

    # 대부분의 해가 1 근처면 정상. 그 기준에서 벗어난 해만 고친다.
    ok_years = [y for y, v in ratios.items() if 0.8 <= v <= 1.25]
    if len(ok_years) < len(ratios) * 0.6:
        # 전체가 어긋나면 우선주 배당 등 구조적 차이다. 손대지 않는다.
        return False

    fixed = []
    for r in annual:
        y = r["p"]
        v = ratios.get(y)
        if v is None or 0.8 <= v <= 1.25:
            continue
        for cand in (2, 4, 10, 12, 40):
            for mult in (cand, 1.0 / cand):
                if abs(v / mult - 1) <= 0.06:
                    before = r["dps"]
                    r["dps"] = round(before * mult, 4)
                    fixed.append((y, before, r["dps"], cand, 1))
                    break
            else:
                continue
            break

    for y, before, after, cand, _ in fixed:
        log("  [보정] FY%d 주당배당금 $%.4f -> $%.4f (연간 값이 아니었음, %d배)"
            % (y, before, after, cand))
    return bool(fixed)


SPLIT_TAGS = ("StockholdersEquityNoteStockSplitConversionRatio1", "StockholdersEquityNoteStockSplitConversionRatio")
SPLIT_CLEAN = (1.5, 2, 3, 4, 5, 6, 7, 8, 10, 15, 20, 25, 40, 50)


def split_events(facts, shares=None):
    """액면분할 [(날짜, 배수)] — 두 가지 출처를 합친다 (2026-11).
    1) 회사가 적은 분할 비율 태그 (엔비디아 2021년 4, 2024년 10)
    2) 같은 기간의 주당배당금이 나중 공시에서 깔끔한 배수만큼 고쳐 적힌 경우
       (KLA 는 비율 태그가 이상하지만 FY2024 배당이 2025년 공시엔 5.65, 2026년 공시엔 0.565 → 10:1)
    날짜 = 그 날보다 늦게 제출된 공시는 이미 분할 기준으로 다시 적혀 있다는 뜻.
    2) 가 있으면 그 경계(분할 전 기준으로 적힌 마지막 공시일)가 가장 정확해서 그걸 쓴다
    (올드도미니언은 2024년 2월 16일에 분할을 '발표' 했고 2월 26일 공시는 아직 분할 전 기준이었다)."""
    us = facts.get("facts", {}).get("us-gaap", {})
    pts = []
    for tag in SPLIT_TAGS:
        for unit, lst in ((us.get(tag) or {}).get("units") or {}).items():
            for r in lst:
                v, e = r.get("val"), r.get("end")
                if not (e and v and v > 0):
                    continue
                # 깔끔한 배수만 (KLA 는 한 공시에 10 을 10000 으로 잘못 적었다)
                ok = [cc for c in SPLIT_CLEAN for cc in (c, 1.0 / c) if abs(v / cc - 1) <= 0.03]
                if ok:
                    pts.append((e, ok[0], not r.get("start")))
    pts.sort()
    clusters = []                                  # 같은 분할을 여러 공시가 적는다 — 400일 안 같은 배수는 하나로
    for e, v, inst in pts:
        if clusters and abs(clusters[-1]["v"] - v) < 1e-6 and _days(clusters[-1]["first"], e) <= 400:
            clusters[-1]["rows"].append((e, inst))
        else:
            clusters.append({"v": v, "first": e, "rows": [(e, inst)]})
    ev = []
    for c in clusters:
        inst = [e for e, i in c["rows"] if i]      # 시점 값: 늦은 날짜가 실제 시행일에 가깝다 (앞선 건 발표일)
        per = [e for e, i in c["rows"] if not i]   # 기간 값('그 분기 중'): 가장 이른 기간 끝
        cands = ([max(inst)] if inst else []) + ([min(per)] if per else [])
        ev.append([min(cands), c["v"]])
    # 고쳐 적힌 배당으로 찾기
    rows = []
    for tag in TAGS.get("dps", []):
        node = us.get(tag) or {}
        for unit in ("USD/shares", "USD-per-shares", "USD"):
            rows += (node.get("units") or {}).get(unit, [])
    by = {}
    for r in rows:
        if r.get("end") and r.get("val"):
            by.setdefault((r.get("start"), r["end"]), []).append(r)
    cand = []
    for lst in by.values():
        lst = sorted(lst, key=lambda r: r.get("filed", ""))
        for a, b in zip(lst, lst[1:]):
            if not (a["val"] > 0 and b["val"] > 0) or a.get("filed") == b.get("filed"):
                continue
            k = a["val"] / b["val"]
            for c in SPLIT_CLEAN:
                for cc in (c, 1.0 / c):
                    if abs(k / cc - 1) <= 0.03:
                        cand.append((a.get("filed", ""), b.get("filed", ""), cc, (a.get("start"), a["end"])))
    for c in sorted(set(x[2] for x in cand)):
        grp = [x for x in cand if x[2] == c]
        # 기간 두 개 이상이 같은 배수로 고쳐 적혔을 때만 분할로 본다 (한 칸만 다르면 단순 정정일 수 있다 —
        # 시게이트 2배, 셔윈윌리엄스·하니웰 0.5배 같은 오탐). 병합(배수 < 1)은 고쳐 적힌 배당만으로는 보지 않는다
        if c < 1 or len(set(x[3] for x in grp)) < 2:
            continue
        cut = max(x[0] for x in grp)              # 이 날까지 제출된 공시는 분할 전 기준
        if not any(x[1] > cut for x in grp):
            continue
        near = [e for e in ev if abs(e[1] - c) < 1e-6 and abs(_days(e[0][:10], cut)) <= 400]
        if near:
            near[0][0] = cut + "~"                # 비율 태그로 잡힌 분할의 날짜를 공시 경계로 바로잡는다
        else:
            ev.append([cut + "~", c])             # 'cut~' 는 cut 당일보다 늦고 다음 날보다 이른 문자열
    # 비율 태그만 있고 아무 흔적도 없는 분할은 버린다 — 배당이 고쳐 적힌 흔적(기간 하나라도)이나
    # 그 무렵 주식 수가 그 배수 가까이 뛴 흔적이 있어야 한다 (시게이트: 분할한 적이 없는데 2 가 적혀 옛 배당이 반토막)
    def backed(e, v):
        if e.endswith("~"):
            return True
        if any(abs(x[2] - v) < 1e-6 and abs(_days(x[0], e[:10])) <= 500 for x in cand):
            return True
        if shares:
            y = int(e[:4])
            for y0, y1 in ((y - 1, y), (y - 1, y + 1), (y, y + 1)):
                a, b = shares.get(y0), shares.get(y1)
                if a and b and a > 0 and ((v > 1 and b / a >= v * 0.7) or (v < 1 and b / a <= v * 1.4)):
                    return True
        return False
    kept = []
    for e, v in ev:
        if backed(e, v):
            kept.append((e, v))
        else:
            log("  · 분할 비율 태그 %s %g배 — 배당·주식 수에 흔적이 없어 쓰지 않음" % (e[:10], v))
    kept.sort()
    return kept


def adjust_splits_by_filing(annual, events, filed):
    """공시 제출일 기준 환산: 그 해 배당을 가져온 공시 '이후' 에 일어난 분할만큼 나눈다.
    SEC 는 해마다 어떤 공시는 과거 배당을 분할 기준으로 고쳐 적고 어떤 공시는 그대로 둬서,
    주식 수 변화로 추정하면 엔비디아처럼 해마다 기준이 섞였다."""
    found = False
    for r in annual:
        d = r.get("dps")
        f = filed.get(r["p"]) or ""
        k = 1.0
        for e, v in events:
            if f and e > f:
                k *= v
        if d and abs(k - 1) > 1e-9:
            found = True
        r["dps_adj"] = round(d / k, 4) if d else d
    return found


def adjust_splits(annual, shares):
    """액면분할을 감지해 과거 주당배당금을 현재 주식 수 기준으로 환산한다.

    국내와 달리 주식 수를 직접 받아오므로 역산할 필요가 없다.
    주식 수가 어느 해에 갑자기 몇 배로 뛰면 분할이다.
    """
    n = len(annual)
    factor = [1.0] * n
    cum, found = 1.0, False
    for i in range(n - 1, 0, -1):
        a = shares.get(annual[i - 1]["p"])
        b = shares.get(annual[i]["p"])
        if a and b and a > 0:
            ratio = b / a
            if ratio >= 1.8 or 0 < ratio <= 0.56:
                target = ratio if ratio >= 1 else 1 / ratio
                # 분할과 자사주 매입이 겹치면 배수가 정확히 안 떨어진다.
                # 깔끔한 배수의 0.85~1.06 배 안이면 그 배수로 인정한다.
                best = None
                for cand in CLEAN_RATIOS:
                    if 0.85 <= target / cand <= 1.06:
                        best = cand
                        break
                # 어떤 배수에도 안 맞으면 분할이 아니다.
                # (주식 수를 어떤 해는 '주', 어떤 해는 '백만 주'로 적는 회사가 있는데
                #  그걸 분할로 착각하면 배당금이 백만 배로 부푼다)
                if best is None:
                    continue
                cum *= best if ratio >= 1 else 1 / best
                found = True
        factor[i - 1] = cum
    # 보정 폭이 상식을 벗어나면(100배 이상) 아예 적용하지 않는다
    if max(factor) > 100:
        log("  ! 분할 배수가 비정상(%.0f배)이라 보정을 건너뜁니다" % max(factor))
        for r in annual:
            r["dps_adj"] = r.get("dps")
        return False

    for i, r in enumerate(annual):
        r["dps_adj"] = round(r["dps"] / factor[i], 4) if r.get("dps") else r.get("dps")

    return found


def merge_facts(a, b):
    """두 CIK 의 companyfacts 를 합친다.

    법인이 바뀌면(스핀오프·지주회사 전환) 과거는 옛 CIK 에,
    최근은 새 CIK 에 나뉘어 있다. 합쳐야 10년이 이어진다.
    같은 기간이 겹치면 뒤에서 '가장 최근 제출본'이 이긴다.
    """
    if not a:
        return b
    if not b:
        return a
    A = a.setdefault("facts", {}).setdefault("us-gaap", {})
    B = b.get("facts", {}).get("us-gaap", {})
    for tag, node in B.items():
        if tag not in A:
            A[tag] = node
            continue
        for unit, rows in node.get("units", {}).items():
            A[tag].setdefault("units", {}).setdefault(unit, []).extend(rows)
    return a


# ------------------------------------------------- companyfacts 에 빠진 최근 공시 보충
# SEC companyfacts API 에 최근 10-Q 가 몇 달째 안 들어오는 회사가 있다
# (2026-11 점검: 넥스트에라·듀크·서던·엑손·프롤로지스 등 25곳이 1분기에서 멈춤).
# 공시 자체는 있으니 그 공시의 XBRL 원본(…_htm.xml)을 직접 읽어 채운다.
SEC_SUBMIT = "https://data.sec.gov/submissions/CIK%s.json"
SEC_ARCH = "https://www.sec.gov/Archives/edgar/data/%d/%s/"
PATCH_TAGS = None


def _patch_tags():
    global PATCH_TAGS
    if PATCH_TAGS is None:
        t = set()
        for k in ("rev", "op", "ni"):
            t.update(TAGS[k])
            t.update(FALLBACK.get(k, []))
        t.update(("NoninterestIncome", "InterestIncomeExpenseNet",
                  "IncomeLossFromContinuingOperationsBeforeIncomeTaxesDomestic",
                  "IncomeLossFromContinuingOperationsBeforeIncomeTaxesForeign"))
        t.discard(BANK_REV)
        t.discard(PRETAX_SUM)
        PATCH_TAGS = t
    return PATCH_TAGS


def parse_instance(text, cik):
    """XBRL 원본에서 '회사 전체'(부문 구분 없는) 기간 값만 뽑는다. {태그: [{start,end,val}]}"""
    units = {}
    for m in re.finditer(r'<(?:\w+:)?unit\b[^>]*\bid="([^"]+)"[^>]*>(.*?)</(?:\w+:)?unit>', text, re.S):
        units[m.group(1)] = "USD" if re.search(r"iso4217:USD\s*<", m.group(2)) and "divide" not in m.group(2) else ""
    ctx = {}
    for m in re.finditer(r'<(?:\w+:)?context\b[^>]*\bid="([^"]+)"[^>]*>(.*?)</(?:\w+:)?context>', text, re.S):
        body = m.group(2)
        if "segment" in body or "scenario" in body:
            continue                      # 부문·자회사별 값
        idm = re.search(r"<(?:\w+:)?identifier[^>]*>\s*0*(\d+)\s*<", body)
        if idm and int(idm.group(1)) != int(cik):
            continue
        a = re.search(r"<(?:\w+:)?startDate>\s*([\d-]+)", body)
        b = re.search(r"<(?:\w+:)?endDate>\s*([\d-]+)", body)
        if a and b:
            ctx[m.group(1)] = (a.group(1), b.group(1))
    out = {}
    want = _patch_tags()
    for m in re.finditer(r"<us-gaap:(\w+)\b([^>]*)>([^<]*)</us-gaap:\1>", text):
        tag, attrs, val = m.group(1), m.group(2), m.group(3).strip()
        if tag not in want:
            continue
        c = re.search(r'contextRef="([^"]+)"', attrs)
        u = re.search(r'unitRef="([^"]+)"', attrs)
        if not c or c.group(1) not in ctx or not u or units.get(u.group(1)) != "USD":
            continue
        try:
            v = float(val)
        except ValueError:
            continue
        st, en = ctx[c.group(1)]
        out.setdefault(tag, []).append({"start": st, "end": en, "val": v})
    return out


def _latest_end(facts):
    """매출·영업이익·순이익 각각의 최신 기간 중 가장 이른 것.
    (콘에디슨: 순이익은 3분기까지 들어왔는데 매출은 2분기에서 멈춰 3분기가 통째로 빠졌다)"""
    us = facts.get("facts", {}).get("us-gaap", {})
    ends = []
    for k in ("rev", "op", "ni"):
        tags = set(TAGS[k]) | set(FALLBACK.get(k, []))
        best = ""
        for tag in tags:
            for r in (us.get(tag) or {}).get("units", {}).get("USD", []):
                if r.get("start") and r.get("end", "") > best:
                    best = r["end"]
        if best:
            ends.append(best)
    if not ends:
        return ""
    # 2년 넘게 안 쓴 항목(예전에 쓰다 그만둔 태그)은 기준에서 뺀다 — 매일 옛 공시를 받는 일이 없게
    top = max(ends)
    cut = (datetime.strptime(top, "%Y-%m-%d") - timedelta(days=730)).strftime("%Y-%m-%d")
    return min(e for e in ends if e >= cut)


def patch_recent_filings(facts, ciks):
    latest = _latest_end(facts)
    if not latest:
        return 0
    age = (datetime.now(timezone.utc).date() - datetime.strptime(latest, "%Y-%m-%d").date()).days
    known = set()                         # companyfacts 에 있는 분기 끝날 (매출·영업이익·순이익)
    for k in ("rev", "op", "ni"):
        for tag in set(TAGS[k]) | set(FALLBACK.get(k, [])):
            for r in ((facts.get("facts", {}).get("us-gaap", {}).get(tag) or {}).get("units", {}).get("USD", [])):
                if r.get("start") and r.get("end"):
                    known.add(r["end"])
    cik = ciks[-1]
    sub = get_json(SEC_SUBMIT % cik)
    if not sub:
        return 0
    rc = sub.get("filings", {}).get("recent", {})
    todo = []
    for i, form in enumerate(rc.get("form", [])):
        if form not in ("10-Q", "10-K", "10-Q/A", "10-K/A"):
            continue
        rd = rc["reportDate"][i]
        recent = rd and (datetime.now(timezone.utc).date() - datetime.strptime(rd, "%Y-%m-%d").date()).days < 400
        if rd and (rd > latest or (recent and rd not in known)):     # companyfacts 에 빠진 최근 분기도 (다우 2026년 2분기)
            todo.append((rd, rc["filingDate"][i], rc["accessionNumber"][i], form))
    todo = sorted(todo)[-4:]
    us = facts.setdefault("facts", {}).setdefault("us-gaap", {})
    added = 0
    for rd, filed, acc, form in todo:
        base = SEC_ARCH % (int(cik), acc.replace("-", ""))
        idx = get_json(base + "index.json")
        names = [x.get("name", "") for x in ((idx or {}).get("directory", {}).get("item", []))]
        inst = [n for n in names if n.endswith("_htm.xml")]
        if not inst:
            skip = ("_cal.xml", "_def.xml", "_lab.xml", "_pre.xml")
            inst = [n for n in names if n.endswith(".xml") and not n.endswith(skip)
                    and n not in ("FilingSummary.xml",) and not n.startswith("Financial")]
        if not inst:
            log("  · %s(%s) 공시 원본에 XBRL 인스턴스 파일이 없음: %s" % (form, rd, [n for n in names if n.endswith('.xml') or n.endswith('.htm')][:8]))
            continue
        raw = get(base + inst[0])
        if not raw:
            log("  · %s(%s) %s 를 못 받음" % (form, rd, inst[0]))
            continue
        got = parse_instance(raw.decode("utf-8", "replace"), cik)
        for tag, rows in got.items():
            node = us.setdefault(tag, {"units": {}})
            lst = node.setdefault("units", {}).setdefault("USD", [])
            for r in rows:
                lst.append(dict(r, filed=filed, form=form.split("/")[0], accn=acc))
                added += 1
        log("  · companyfacts 에 없는 %s(%s) 를 공시 원본에서 보충: %d개 값" % (form, rd, sum(len(v) for v in got.values())))
    return added


def _sum_tags(facts, a_tag, b_tag, out_tag):
    us = facts.get("facts", {}).get("us-gaap", {})
    a = (us.get(a_tag) or {}).get("units", {}).get("USD", [])
    b = (us.get(b_tag) or {}).get("units", {}).get("USD", [])
    if not a or not b:
        return 0

    def latest(rows):
        d = {}
        for r in rows:
            if not r.get("start") or not r.get("end"):
                continue
            k = (r["start"], r["end"])
            if k not in d or r.get("filed", "") >= d[k].get("filed", ""):
                d[k] = r
        return d
    A, B = latest(a), latest(b)
    rows = [{"start": k[0], "end": k[1], "val": A[k]["val"] + B[k]["val"],
             "filed": max(A[k].get("filed", ""), B[k].get("filed", "")),
             "form": A[k].get("form", "")} for k in A.keys() & B.keys()]
    if rows:
        us[out_tag] = {"units": {"USD": rows}}
    return len(rows)


def add_bank_revenue(facts):
    """은행 매출 = 순이자이익 + 비이자이익, 세전이익 = 국내분 + 해외분 (같은 기간끼리)."""
    _sum_tags(facts, "IncomeLossFromContinuingOperationsBeforeIncomeTaxesDomestic",
              "IncomeLossFromContinuingOperationsBeforeIncomeTaxesForeign", PRETAX_SUM)
    return _sum_tags(facts, "NoninterestIncome", "InterestIncomeExpenseNet", BANK_REV)


PROXY_FORMS = ("DEF 14A", "DEFA14A", "DEFM14A", "DEFR14A", "PRE 14A", "PRER14A")


def drop_proxy_facts(j):
    """주주총회 안내서(DEF 14A)의 '보수 대 성과' 표 숫자는 버린다.
    순이익이 천 달러 단위로 잘못 적혀 들어오고(슈왑 2025 순이익 88.5억 → 885만 달러),
    10-K 보다 늦게 제출돼 '가장 최근 값'으로 뽑혔다 (슈왑·아리스타·메드트로닉·페덱스·페이첵스·콘에드 등)."""
    for ns in (j or {}).get("facts", {}).values():
        for node in ns.values():
            for unit, rows in list(node.get("units", {}).items()):
                node["units"][unit] = [r for r in rows if (r.get("form") or "") not in PROXY_FORMS]
    return j


def fetch_facts(ciks):
    """CIK 여러 개를 받아 합친 companyfacts 를 돌려준다."""
    merged, names = None, []
    for cik in ciks:
        j = get_json(SEC_FACTS % cik)
        if not j:
            log("  ! CIK %s 데이터 없음" % cik)
            continue
        nm = j.get("entityName") or "?"
        names.append("%s(%s)" % (nm, cik))
        merged = merge_facts(merged, drop_proxy_facts(j))
    if names:
        log("  법인: " + " + ".join(names))
    return merged


def blank_bad_revenue(rows):
    """
    은행·리츠 일부는 '매출' 태그에 수수료 같은 일부 수익만 적는다 (피프스서드 매출 577 vs 영업이익 2,988).
    그러면 영업이익률이 500%가 넘게 나온다. 영업이익이 매출보다 크면 매출을 비운다
    — 엉터리 숫자보다 빈칸이 낫다 (2026-11 점검: CCI·CPT·EXR·FITB·HBAN·MTB·RF). 반환: 비운 칸 수
    """
    n = 0
    for r in rows:
        rev, op, ni = r.get("rev"), r.get("op"), r.get("ni")
        # 영업이익은 매출보다 클 수 없다. 순이익은 일회성 이익(사업 매각 등)으로 클 수 있어 영업이익이 없을 때만 본다
        if rev and rev > 0 and ((op is not None and op > rev * 1.05) or (op is None and ni and ni > rev * 3)):
            r["rev"] = None
            n += 1
    return n


def reconcile_fourth_quarter(facts, periods, annual, quarters):
    """연간·누적 9개월·단독 3개 분기의 계정과 금액이 모두 일치할 때만 차감한다."""
    # 4분기 리스 수익(SCI)·부분 매출(TEVA)·비지배 포함 손익(HCI)은
    # 연간 및 앞 세 분기와 같은 계정의 단독 분기 값이 아니다.
    for key in ("rev", "ni"):
        for fy, q in list(quarters[key]):
            if q != 4:
                continue
            tags = {QTAG.get((key, fy, i)) for i in (1, 2, 3)}
            tag = QTAG.get((key, fy, 4))
            if len(tags) != 1 or None in tags or tag in tags:
                continue
            prior = tags.pop()
            if (prior, tag) not in {
                ("Revenues", "OperatingLeaseLeaseIncome"),
                ("RevenueFromContractWithCustomerExcludingAssessedTax", "Revenues"),
                ("NetIncomeLoss", "ProfitLoss"),
            }:
                continue
            values = annual_cands_of_tag(facts, prior, fy, periods)
            if not values or values[-1][1] != annual[key].get(fy) or fy not in periods:
                continue
            # 누적 9개월 공시와 단독 분기 합을 공시 원단위로 대조한다.
            first, last = periods[fy]
            rows = facts["facts"]["us-gaap"][prior]["units"]["USD"]
            subtotal = sum(quarters[key][fy, i] for i in (1, 2, 3))
            if not any(r.get("start") == first and r.get("end") and 80 <= _days(r["end"], last) <= 100
                       and r.get("form") in ("10-Q", "10-Q/A") and r.get("val") == subtotal for r in rows):
                continue
            rest = values[-1][1] - subtotal
            if key == "rev":
                if rest > 0 and quarters[key][fy, 4] < rest * .5 and len({v for _, v in values}) == 1:
                    del quarters[key][fy, 4]  # 아래 같은 계정의 4분기 계산을 사용
            else:
                quarters[key][fy, 4] = rest


# 10-K 손익계산서에 연결 영업이익이 없는 경우. GNW의 구 영업이익 태그도
# 연결 기준과 일치하지 않아 2025년 상반기까지는 사용하지 않는다.
DIRECT_OP_ONLY = {
    1137774,  # PRU
    91576,    # KEY
    1564708,  # NWS / NWSA
    22444,    # CMC
    1108134,  # BBT
    1276520,  # GNW
    1400810,  # HCI
}


def collect_one(ticker, info):
    log("\n=== %s (%s) ===" % (ticker, info["name"]))
    ciks = info["cik"] if isinstance(info["cik"], list) else [info["cik"]]
    facts = fetch_facts(ciks)
    if not facts:
        return None, "SEC 데이터 없음"
    capture.history_us(facts, ciks)
    try:
        patch_recent_filings(facts, ciks)
    except Exception as e:                # noqa: BLE001
        log("  ! 최근 공시 보충 실패: %r" % e)
    # 거래 상대방 재무제표를 첨부한 Essential Utilities 8-K. 제출 회사가 같아도
    # 첨부된 American Water의 매출·이익·자산·배당은 자사 자료가 아니다.
    cik = int(ciks[-1] or 0)
    if cik == 78128:
        for node in facts.get("facts", {}).get("us-gaap", {}).values():
            for unit, rows in node.get("units", {}).items():
                node["units"][unit] = [r for r in rows if r.get("accn") != "0001193125-26-124163"]
    add_bank_revenue(facts)
    ent = facts.get("entityName")
    if ent:
        info = dict(info, name=ent)

    _used_tag.clear()
    periods = fiscal_periods(facts)
    A = {k: annual_series(facts, k, periods) for k in
         ("rev", "op", "ni", "assets", "liab", "equity", "dps", "shares", "divpaid")}
    # 연결 영업이익 대신 투자펀드 손익, 세전·세후 손익이 섞였던 공시.
    # 영업이익 행이 검증되지 않은 기간에는 기존 순이익 카드로 표시한다.
    direct_only = cik in DIRECT_OP_ONLY
    if direct_only:
        # 영업이익으로 확인된 계정만 남긴다. 추후 정식 계정을 공시하면 자동 수집한다.
        direct = facts.get("facts", {}).get("us-gaap", {}).get("OperatingIncomeLoss", {})
        eligible = [r for r in direct.get("units", {}).get("USD", [])
                    if r.get("form") in ("10-K", "10-K/A") and r.get("end")
                    and (r.get("start"), r["end"]) == periods.get(fy_of(r["end"]))
                    and not (cik == 1276520 and r["end"] <= "2025-06-30")]
        A["op"] = {fy_of(r["end"]): r["val"] for r in sorted(eligible, key=lambda r: r.get("filed", ""))}
    A["shares"] = normalize_shares(A["shares"])
    for fy, v in recover_misdated_annual(facts).items():
        A["rev"].setdefault(fy, v)
    dbg("사용 태그:", _used_tag)
    if not A["rev"]:
        # 막 상장해 아직 10-K 가 없는 회사(스페이스X 2026 등)는 분기 자료만이라도 싣는다 — 첫 10-K 가 나오면 연간도 자동으로
        if not quarter_series(facts, "rev", fiscal_end_month(facts)):
            return None, "매출 태그를 못 찾음"
        log("  연간 자료 없음 — 상장 첫해라 분기 자료만")

    fys = sorted(A["rev"].keys())[-(YEARS + 1):]
    annual = []
    for fy in fys:
        rev, op = A["rev"].get(fy), A["op"].get(fy)
        if rev is None:
            continue
        annual.append({
            "p": fy, "rev": mil(rev), "op": mil(op), "ni": mil(A["ni"].get(fy)),
            "assets": mil(A["assets"].get(fy)), "liab": mil(A["liab"].get(fy)),
            "equity": mil(A["equity"].get(fy)),
            "dps": A["dps"].get(fy), "payout": payout_of(fy, A), "yield": None,
        })
        po = payout_of(fy, A)
        log("  FY%d  매출 %s M$  영업이익 %s M$  DPS %s  배당성향 %s" % (
            fy, f"{mil(rev):,.0f}",
            (f"{mil(op):,.0f}" if op is not None else "-"),
            (f"${A['dps'][fy]:.2f}" if fy in A["dps"] else "-"),
            (f"{po}%" if po is not None else "-")))
    annual = annual[-YEARS:]

    fix_dps_units(annual)
    fix_dps_scale(annual, A)

    restated = find_restatement(annual)
    if restated:
        log("  [주의] FY%d 부터 실적 기준이 바뀐 것으로 보입니다" % restated)
        log("         (사업 분할 등으로 과거를 다시 쓴 경우. 그 이전 연도와 직접 비교하기 어렵습니다)")

    events = split_events(facts, A["shares"])
    if events:
        log("  [분할] %s" % ", ".join("%s %g배" % (e[:10], v) for e, v in events))
        split = adjust_splits_by_filing(annual, events, FILED.get("dps", {}))
    else:
        split = adjust_splits(annual, A["shares"]) if annual else False   # 연간 자료가 없으면(상장 첫해) 분할 보정 없음

    if split:
        log("  [분할] 액면분할 감지 — 과거 주당배당금을 현재 주식 수 기준으로 환산")
        for r in annual:
            if r.get("dps") and r["dps"] != r.get("dps_adj"):
                log("    FY%d  공시 $%.2f -> 환산 $%.2f" % (r["p"], r["dps"], r["dps_adj"]))

    fem = fiscal_end_month(facts)
    dbg("결산월: %d월" % fem)
    QTAG.clear()
    Q4FILED.clear()
    QRESTATED.clear()
    change = CALENDAR_CHANGES.get(cik)
    Q = {k: quarter_series(facts, k, fem, change) for k in ("rev", "op", "ni")}
    if direct_only:
        Q["op"] = {key: value for key, value in Q["op"].items()
                   if QTAG.get(("op", *key)) == "OperatingIncomeLoss"
                   and not (cik == 1276520 and key <= (2025, 2))}
    interim = []
    for fy, q in sorted(Q["rev"]):
        if q > 4:
            interim.append(dict(y=fy, q=q - 4, **{k: mil(Q[k].get((fy, q))) for k in Q}))
    reconcile_fourth_quarter(facts, periods, A, Q)
    quarterly = []
    fys = sorted(set(k[0] for k in Q["rev"].keys()))[-5:]
    for fy in fys:
        have = sorted(q for (y, q) in Q["rev"].keys() if y == fy and q <= 4)
        for q in have:
            quarterly.append({"y": fy, "q": q, "rev": mil(Q["rev"].get((fy, q))),
                              "op": mil(Q["op"].get((fy, q))),
                              "ni": mil(Q["ni"].get((fy, q)))})
            if (fy, q) in QRESTATED:
                quarterly[-1]["restated"] = True
        # 4분기를 따로 보고하지 않는 회사는 연간에서 빼서 만든다
        if 4 not in have and have == [1, 2, 3]:
            def q4(key):
                parts = [Q[key].get((fy, i)) for i in (1, 2, 3)]
                if any(x is None for x in parts):
                    return None
                # 1~3분기와 같은 태그의 연간 값에서 뺀다. 태그가 다르면 뜻이 달라 엉터리가 된다
                # (엑손 4분기 영업이익이 -222억 달러로 나왔다: 연간은 국내분, 분기는 전체 세전이익)
                tags = {QTAG.get((key, fy, i)) for i in (1, 2, 3)}
                if len(tags) != 1 or None in tags:
                    return None
                cands = annual_cands_of_tag(facts, tags.pop(), fy, periods)
                if not cands and key == "rev" and RECOVERED.get(fy):
                    cands = [("", RECOVERED[fy])]
                if not cands:
                    return None
                # 연간을 나중에 고쳐 적은 회사(옥시덴탈 2024: 화학 사업 매각 후 연간 22,710 → 1~3분기는 옛 기준 20,553)는
                # '고친 연간 - 옛 1~3분기' 가 엉터리 4분기(2,157)가 된다. 1~3분기와 같은 기준의 연간을 고른다:
                # 매출은 4분기가 1~3분기 평균에 가장 가까운 후보, 이익은 매출과 같은 날 제출된 연간
                if key == "rev":
                    avg = sum(parts) / 3.0
                    f, ann = min(cands, key=lambda c: (abs(c[1] - sum(parts) - avg), -len(c[0]), c[0]))
                    Q4FILED[fy] = f
                else:
                    same = [c for c in cands if c[0] == Q4FILED.get(fy)]
                    f, ann = same[-1] if same else cands[-1]
                return ann - sum(parts)
            r4 = q4("rev")
            if r4 is not None:
                quarterly.append({"y": fy, "q": 4, "rev": mil(r4),
                                  "op": mil(q4("op")), "ni": mil(q4("ni"))})
    # 연간 매출이 1~3분기 합보다 작으면 연간 값이 틀린 것이다 (FIX 2025: 연간 매출이 1분기 값 1,831으로 공시 태그됨
    # → 4분기 = 연간 - 3분기 누적이 -4,624). 그 해 연간 줄과 거기서 만든 4분기를 뺀다
    for a in list(annual):
        parts = [x["rev"] for x in quarterly if x["y"] == a["p"] and x["q"] in (1, 2, 3)]
        if len(parts) == 3 and None not in parts and a.get("rev") and sum(parts) > a["rev"] * 1.02:
            log("  [버림] FY%d 연간 매출 %s 이 1~3분기 합 %s 보다 작다 — 연간·4분기 값 제외"
                % (a["p"], f"{a['rev']:,.0f}", f"{sum(parts):,.0f}"))
            annual.remove(a)
            quarterly = [x for x in quarterly if not (x["y"] == a["p"] and x["q"] == 4)]
    # 연간 값이 분기 칸에 들어온 경우 (니소스 4분기 = 연간 매출 그대로): 그 분기 매출이 연간의 80% 이상인데
    # 그 해 분기 합이 연간보다 30% 넘게 크면 계산이 엇갈린 것 — 그 분기를 뺀다 (2026-11 점검)
    ann_rev = {a["p"]: a.get("rev") for a in annual}
    for x in list(quarterly):
        r, av = x.get("rev"), ann_rev.get(x["y"])
        if r and av and av > 0 and r >= 0.8 * av:
            tot = sum((y.get("rev") or 0) for y in quarterly if y["y"] == x["y"])
            if tot > 1.3 * av:
                log("  [버림] FY%d %dQ 매출 %s — 연간 값(%s)이 분기 칸에 들어옴" % (x["y"], x["q"], f"{r:,.0f}", f"{av:,.0f}"))
                quarterly.remove(x)
    quarterly.sort(key=lambda x: (x["y"], x["q"]))
    quarterly = [x for x in quarterly if x["rev"] is not None][-QUARTERS:]
    for x in quarterly:
        log("  FY%d %dQ  매출 %s M$" % (x["y"], x["q"], f"{x['rev']:,.0f}"))

    if not annual and not quarterly:
        return None, "쓸 수 있는 데이터 없음"
    for fy, fix in (REVIEWED.get(ticker) or {}).items():
        if fy == "quarterly":
            # 분기 숫자 중 뜻이 다른 태그로 채워진 항목을 비운다 (소테라 헬스: 분기 영업이익 자리가 전부 세전이익)
            for k in ("rev", "op", "ni"):
                if fix.get(k) == "blank":
                    n = sum(1 for x in quarterly if x.get(k) is not None)
                    for x in quarterly:
                        x[k] = None
                    log("  [고침] 분기 %s %d개 비움 (config/reviewed_us.json)" % (k, n))
            continue
        for x in annual:
            if str(x["p"]) == fy:
                for k in ("rev", "op", "ni"):
                    if k in fix and x.get(k) != fix[k]:
                        log("  [고침] FY%s %s %s → %s (config/reviewed_us.json)" % (fy, k, x.get(k), fix[k]))
                        x[k] = fix[k]
    blank_bad_revenue(annual + quarterly)

    return {
        "name": ticker,
        "split_adjusted": split,
        "restated_from": restated,
        "legal_name": info["name"],
        "code": ticker,
        "cik": info["cik"],
        "market": "미국",
        "currency": "USD",
        "unit": "백만달러",
        "fiscal": True,
        **({"interim": interim} if interim else {}),
        **({"calendar_change": change[0]} if change else {}),
        "fye": fem,                       # 결산월 (12가 아니면 카드에 'N월 결산' 표시)
        # 검토해 영업이익을 고친 회사(config/reviewed_us.json 에 op)는 이름표를 바꾸지 않는다 (소테라 헬스)
        **({"op_kind": op_kind()} if op_kind() and not any(
            isinstance(f, dict) and "op" in f for f in (REVIEWED.get(ticker) or {}).values()) else {}),
        "updated": datetime.now(timezone(timedelta(hours=9))).strftime("%Y-%m-%d"),
        "annual": annual,
        "quarterly": quarterly,
    }, None


# ------------------------------------------------- 환율

FX_SOURCES = [
    ("frankfurter", "https://api.frankfurter.app/latest?from=USD&to=KRW",
     lambda j: j.get("rates", {}).get("KRW"), lambda j: j.get("date")),
    ("open.er-api", "https://open.er-api.com/v6/latest/USD",
     lambda j: j.get("rates", {}).get("KRW"),
     lambda j: (lambda t: datetime.utcfromtimestamp(t).strftime("%Y-%m-%d") if t else None)(j.get("time_last_update_unix"))),
]


def update_fx():
    """USD -> KRW 환율. 실패하면 직전 값을 유지한다."""
    prev = None
    try:
        with open(FX_PATH, encoding="utf-8") as f:
            prev = json.load(f)
    except Exception:                     # noqa: BLE001
        pass

    for name, url, pick, day in FX_SOURCES:
        j = get_json(url)
        if not j:
            continue
        rate = pick(j)
        if rate and 500 < float(rate) < 3000:     # 터무니없는 값 방어
            data = {"usdkrw": round(float(rate), 2),
                    "source": name,
                    "updated": datetime.now(timezone(timedelta(hours=9)))
                    .strftime("%Y-%m-%d")}
            try:
                if day(j):
                    data["asof"] = day(j)       # 환율이 정해진 날 (주말·휴일엔 직전 영업일)
            except Exception:             # noqa: BLE001
                pass
            os.makedirs(os.path.dirname(FX_PATH), exist_ok=True)
            with open(FX_PATH, "w", encoding="utf-8") as f:
                json.dump(data, f, ensure_ascii=False)
            log("환율 %s원 (%s)" % (data["usdkrw"], name))
            return data
        log("  ? %s 응답이 이상함" % name)

    if prev:
        log("환율 갱신 실패 — 직전 값 %s원 유지" % prev.get("usdkrw"))
        return prev
    log("! 환율을 못 받았고 직전 값도 없습니다.")
    return None


# ------------------------------------------------- 목록 · 인덱스

TICKER_RE = re.compile(r"^[A-Z][-A-Z.]{0,6}$")


def strip_tags(html):
    out, depth = [], 0
    for ch in html:
        if ch == "<":
            depth += 1
        elif ch == ">":
            depth -= 1
        elif depth == 0:
            out.append(ch)
    return "".join(out).strip()


def parse_wiki_tickers(html):
    """위키백과 구성종목 표에서 티커를 뽑는다.

    표의 '첫 칸이 티커인 행'이 충분히 많은 표만 구성종목 표로 본다.
    """
    found = []
    for table in re.findall(r"<table[^>]*>.*?</table>", html, re.S):
        rows = re.findall(r"<tr[^>]*>(.*?)</tr>", table, re.S)
        hits = []
        for row in rows:
            cells = re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", row, re.S)
            if not cells:
                continue
            t = strip_tags(cells[0]).replace("\u200b", "").strip()
            if TICKER_RE.match(t) and t not in ("SYMBOL", "TICKER"):
                hits.append(t.replace(".", "-"))
        if len(hits) >= 50:
            found.extend(hits)
    seen, out = set(), []
    for t in found:
        if t not in seen:
            seen.add(t)
            out.append(t)
    return out


def build_tickers():
    """S&P 500 + 나스닥 100 구성종목으로 us_tickers.txt 를 만든다."""
    groups = []
    for name, url in INDEX_SOURCES:
        b = get(url)
        if not b:
            log("! %s 목록을 받지 못했습니다" % name)
            continue
        try:
            html = b.decode("utf-8", "ignore")
        except Exception:                 # noqa: BLE001
            continue
        ts = parse_wiki_tickers(html)
        log("%s: %d종목" % (name, len(ts)))
        if ts:
            groups.append((name, ts))

    if not groups:
        log("!! 목록을 하나도 받지 못해 파일을 건드리지 않았습니다.")
        return

    allt, seen = [], set()
    for name, ts in groups:
        for t in ts:
            if t not in seen:
                seen.add(t)
                allt.append(t)

    path = "us_tickers.txt"
    if os.path.exists(path):
        os.replace(path, path + ".bak")
        log("기존 파일을 %s.bak 로 옮겼습니다" % path)

    with open(path, "w", encoding="utf-8") as f:
        f.write("# S&P 500 + 나스닥 100 구성종목 — collect_us.py --build-tickers 로 생성\n")
        f.write("# 생성일 %s\n" % datetime.now(timezone(timedelta(hours=9))).strftime("%Y-%m-%d"))
        f.write("# 'TICKER 34088' 처럼 뒤에 숫자를 적으면 그 CIK 를 직접 씁니다.\n\n")
        for name, ts in groups:
            f.write("# --- %s (%d) ---\n" % (name, len(ts)))
        f.write("\n")
        for t in allt:
            ov = CIK_OVERRIDE.get(t)
            f.write("%s %s\n" % (t, ov) if ov else "%s\n" % t)
    log("\nus_tickers.txt 생성 — 중복 제거 후 %d종목" % len(allt))
    log("다음: python3 collect_us.py --verify  로 등록명을 확인하세요.")


def load_tickers(args):
    """[(티커, CIK지정or None)] 목록.

    us_tickers.txt 에서 'AAPL' 처럼 티커만 써도 되고,
    'XOM 34088' 처럼 CIK 를 직접 지정할 수도 있다.
    같은 티커를 다른 회사가 물려받은 경우에 쓴다.
    """
    def parse(line):
        parts = line.split()
        t = parts[0].upper()
        ciks = ["%010d" % int(x) for x in parts[1:] if x.isdigit()]
        if not ciks and t in CIK_OVERRIDE:
            # 목록 파일에 안 적혀 있어도 알려진 법인 전환은 자동 적용
            ciks = ["%010d" % int(x) for x in CIK_OVERRIDE[t].split()]
        return (t, ciks or None)

    if args:
        return [parse(a) for a in args]
    path = "us_tickers.txt"
    if os.path.exists(path):
        out = []
        for pth in (path, "us_tickers_auto.txt"):   # 지수 종목 + 자동으로 넓힌 회사(시총 20억 달러 이상, build_us_universe.py)
            if not os.path.exists(pth):
                continue
            with open(pth, encoding="utf-8") as f:
                for line in f:
                    line = line.split("#")[0].strip()
                    if line and line.split()[0].upper() not in {t for t, _ in out}:
                        out.append(parse(line))
        if out:
            log("us_tickers.txt 에서 %d종목 읽음" % len(out))
            return out
    return [(t, None) for t in DEFAULT_TICKERS]


def same_op_history(old, new):
    """회사·결산 기준과 기간별 이익이 그대로일 때만 기존 표시 근거를 재사용한다."""
    if not old.get("cik") or any(old.get(k) != new.get(k) for k in
            ("code", "cik", "currency", "unit", "fiscal", "fye", "calendar_change")):
        return False

    def history(doc, field):
        return [(r.get("p"), r.get("y"), r.get("q"), r.get("period_start"),
                 r.get("period_end"), r.get("transition"), r.get("op")) for r in (doc.get(field) or [])]

    return all(history(old, field) == history(new, field)
               for field in ("annual", "quarterly", "interim"))


def save_company(path, ticker, data):
    """게시 전 검사와 같은 기준으로 누락된 회사만 보류한다. 기존 파일은 유지한다."""
    from data_checks import financial_issue
    previous = {}
    if os.path.exists(path):
        with open(path, encoding="utf-8") as stream:
            previous = json.load(stream)
    if not data or data.get("code") != ticker or not (data.get("annual") or data.get("quarterly")):
        issue = "종목코드 또는 실적 누락"
    else:
        issue = financial_issue(data, previous)
    if issue:
        log("::warning::%s 실적 보류 — %s" % (ticker, issue))
        return issue
    # 표시 정보가 빠진 같은 실적을 다시 받아도 세전이익이 영업이익으로 되돌아가지 않게 한다.
    if previous.get("op_kind") == "pretax" and "op_kind" not in data and same_op_history(previous, data):
        data = dict(data, op_kind="pretax")
    encoded = json.dumps(data, ensure_ascii=False, indent=1, allow_nan=False)
    with open(path, "w", encoding="utf-8") as stream:
        stream.write(encoded)
    return ""


def rebuild_index():
    items = []
    for fn in sorted(os.listdir(OUT_DIR)):
        if not fn.endswith(".json") or fn.startswith("_") or fn == "index.json":
            continue
        try:
            with open(os.path.join(OUT_DIR, fn), encoding="utf-8") as f:
                d = json.load(f)
            items.append({"name": d.get("name"), "code": d.get("code"),
                          "legal_name": d.get("legal_name", ""),
                          "market": "미국", "updated": d.get("updated", "")})
        except Exception:                 # noqa: BLE001
            continue
    items.sort(key=lambda x: x["code"])
    with open(os.path.join(OUT_DIR, "index.json"), "w", encoding="utf-8") as f:
        json.dump({"updated": datetime.now(timezone(timedelta(hours=9)))
                   .strftime("%Y-%m-%d"), "count": len(items),
                   "companies": items}, f, ensure_ascii=False, indent=1)
    return len(items)


def verify(tickers, cmap):
    ok, bad = [], []
    for t, cik in tickers:
        if cik:
            ok.append((t, "CIK 직접 지정 " + ", ".join(cik)))
        elif t in cmap:
            ok.append((t, cmap[t]["name"]))
        else:
            bad.append(t)
    log("\n%-10s %s" % ("티커", "SEC 등록명"))
    log("-" * 64)
    for t, name in ok:
        log("%-10s %s" % (t, name))
    if bad:
        log("\n!! SEC 목록에 없는 티커 %d개: %s" % (len(bad), ", ".join(bad)))
        log("   us_tickers.txt 에서 지우거나 철자를 고치세요.")
    log("\n확인됨 %d개 / 못 찾음 %d개 · SEC 호출 %d회" % (len(ok), len(bad), _calls))
    log("\n등록명이 엉뚱하면 'XOM 34088' 처럼 CIK 를 직접 적어주세요.")


def main():
    global DEBUG, UA
    argv = sys.argv[1:]
    if "--ua" in argv:
        i = argv.index("--ua")
        if i + 1 < len(argv):
            UA = argv[i + 1]
            del argv[i:i + 2]
    args = [a for a in argv if not a.startswith("--")]
    DEBUG = "--debug" in argv
    log("SEC 요청 준비")

    if "--fx" in argv:
        update_fx()
        return

    if "--build-tickers" in argv:
        build_tickers()
        return

    cmap = load_cik_map()
    tickers = load_tickers(args)

    if "--verify" in argv:
        verify(tickers, cmap)
        return

    os.makedirs(OUT_DIR, exist_ok=True)
    started = time.time()
    report = []

    for i, (t, cik) in enumerate(tickers, 1):
        log("\n[%d/%d]" % (i, len(tickers)))
        info = {"cik": cik, "name": t} if cik else cmap.get(t)
        if not info:                      # SEC 티커 목록에서 빠졌으면(이름·티커 변경 직후 등) 예전에 받은 CIK 로 (파라마운트 스카이댄스 2026-11)
            try:
                old = json.load(open(os.path.join(OUT_DIR, t + ".json"), encoding="utf-8")).get("cik")
                old = old[-1] if isinstance(old, list) else old
                if old:
                    info = {"cik": old, "name": t}
                    log("  · SEC 목록에 없어 예전 CIK %s 로 받음" % old)
            except Exception:             # noqa: BLE001
                pass
        if not info:
            log("! %s : SEC 목록에 없습니다" % t)
            report.append((t, "실패", 0, 0, "티커 없음"))
            continue
        try:
            data, reason = collect_one(t, info)
        except Exception as e:            # noqa: BLE001
            log("! 예외: %r" % e)
            import traceback
            log("  " + " | ".join(traceback.format_exc().strip().splitlines()[-6:]))
            report.append((t, "실패", 0, 0, "예외 %s" % type(e).__name__))
            continue
        if not data:
            report.append((t, "실패", 0, 0, reason))
            log("::warning::%s 새 실적 없음 — 기존 파일 유지" % t)
            continue
        issue = save_company(os.path.join(OUT_DIR, t + ".json"), t, data)
        if issue:
            report.append((t, "보류", 0, 0, issue))
            continue
        na, nq = len(data["annual"]), len(data["quarterly"])
        status = "정상" if (na >= YEARS and nq >= QUARTERS) else "부분"
        note = "" if status == "정상" else "연간 %d/%d, 분기 %d/%d" % (na, YEARS, nq, QUARTERS)
        report.append((t, status, na, nq, note))

    if report and all(row[1] in ("실패", "보류") for row in report):
        raise SystemExit("검증을 통과한 해외 실적이 없습니다")
    fx = update_fx()
    total = rebuild_index()

    log("\n" + "=" * 58)
    log("%-10s %-6s %-5s %-5s %s" % ("티커", "상태", "연간", "분기", "비고"))
    log("-" * 58)
    for t, st, na, nq, note in report:
        log("%-10s %-6s %-5s %-5s %s" % (t, st, na, nq, note))
    log("-" * 58)
    counts = {}
    for r in report:
        counts[r[1]] = counts.get(r[1], 0) + 1
    log("전체 %d종목  |  %s" % (len(report),
        "  ".join("%s %d" % kv for kv in sorted(counts.items()))))
    log("index.json %d종목  |  소요 %.1f분  |  SEC 호출 %d회"
        % (total, (time.time() - started) / 60, _calls))
    if fx:
        log("환율 1 USD = %s KRW (%s)" % (fx["usdkrw"], fx["updated"]))

    bad = [r for r in report if r[1] != "정상"]
    if bad:
        log("\n확인이 필요한 종목: " + ", ".join("%s(%s)" % (r[0], r[1]) for r in bad))


if __name__ == "__main__":
    main()
