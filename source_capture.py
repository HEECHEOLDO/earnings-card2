"""기존 성공 응답에서 공개 가능한 사실과 계수만 별도 기록한다. 네트워크·게시 권한 없음."""

from collections import OrderedDict
from datetime import date, datetime, timezone
from decimal import Decimal
from pathlib import Path
import functools
import json
import os
import re
import sys
import time

# 항목, 한글명, 정확히 대응하는 표준 태그. 이름은 완전 일치만 허용한다.
FIELDS = {
    "CF": """
cfo 영업활동현금흐름 CashFlowsFromUsedInOperatingActivities
cfi 투자활동현금흐름 CashFlowsFromUsedInInvestingActivities
cff 재무활동현금흐름 CashFlowsFromUsedInFinancingActivities
ppe_buy 유형자산의취득 PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities
intangibles_buy 무형자산의취득 PurchaseOfIntangibleAssetsClassifiedAsInvestingActivities
ppe_sale 유형자산의처분 ProceedsFromSalesOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities
intangibles_sale 무형자산의처분 ProceedsFromSalesOfIntangibleAssetsClassifiedAsInvestingActivities
depreciation 감가상각비 DepreciationExpense
amortisation 무형자산상각비 AmortisationExpense
div_paid 배당금의지급 DividendsPaidClassifiedAsFinancingActivities
interest_paid 이자의지급 InterestPaidClassifiedAsOperatingActivities
""",
    "IS": """
gross 매출총이익 GrossProfit
cogs 매출원가 CostOfSales
sga 판매비와관리비 dart_TotalSellingGeneralAdministrativeExpenses
interest_cost 이자비용 InterestExpense
interest_income 이자수익 InterestIncome
finance_income 금융수익 FinanceIncome
finance_cost 금융비용 FinanceCosts
ebt 법인세비용차감전순이익 ProfitLossBeforeTax
tax 법인세비용 IncomeTaxExpenseContinuingOperations
parent_ni 지배기업의소유주에게귀속되는당기순이익 ProfitLossAttributableToOwnersOfParent
rnd 연구개발비 ResearchAndDevelopmentExpense
eps 기본주당순이익 BasicEarningsLossPerShare
diluted_eps 희석주당순이익 DilutedEarningsLossPerShare
weighted_shares 가중평균유통보통주식수 WeightedAverageNumberOfOrdinarySharesOutstanding
""",
    "BS": """
current_assets 유동자산 CurrentAssets
noncurrent_assets 비유동자산 NoncurrentAssets
current_liabilities 유동부채 CurrentLiabilities
noncurrent_liabilities 비유동부채 NoncurrentLiabilities
inventory 재고자산 Inventories
receivables 매출채권 TradeReceivables
payables 매입채무 TradePayables
ppe 유형자산 PropertyPlantAndEquipment
intangibles 무형자산 IntangibleAssetsOtherThanGoodwill
goodwill 영업권 Goodwill
cash 현금및현금성자산 CashAndCashEquivalents
short_assets 단기금융자산 CurrentFinancialAssets
long_assets 장기금융자산 NoncurrentFinancialAssets
short_debt 단기차입금 ShorttermBorrowings
long_debt 장기차입금 LongtermBorrowings
current_long_debt 유동성장기부채 CurrentPortionOfLongtermBorrowings
bonds 사채 dart_BondsIssued
leases 리스부채 LeaseLiabilities
leases_current 유동리스부채 CurrentLeaseLiabilities
leases_long 비유동리스부채 NoncurrentLeaseLiabilities
retained 이익잉여금 RetainedEarnings
capital_surplus 자본잉여금 dart_CapitalSurplus
parent_equity 지배기업소유주지분 EquityAttributableToOwnersOfParent
minority 비지배지분 NoncontrollingInterests
""",
}
TAGS, LABELS, NAMES = {}, {}, {}
for group, lines in FIELDS.items():
    for line in lines.strip().splitlines():
        field, name, tag = line.split()
        TAGS[group, tag if tag.startswith("dart_") else "ifrs-full_" + tag] = field
        LABELS[group, name] = field
        NAMES[field] = name
for alias, key in [
    ("유형자산취득", "ppe_buy"),
    ("무형자산취득", "intangibles_buy"),
    ("유형자산처분", "ppe_sale"),
    ("무형자산처분", "intangibles_sale"),
    ("배당금지급", "div_paid"),
    ("이자지급", "interest_paid"),
]:
    LABELS["CF", alias] = key

# IFRS Accounting Taxonomy 2024. 계정명 추측은 하지 않는다. 기존 수집값과 별개로 검사한다.
EXTENDED = {}
FIELD_GROUP = {key: group for (group, _), key in LABELS.items()}
for line in """
BS contract_current 유동계약자산 CurrentContractAssets
BS contract_long 비유동계약자산 NoncurrentContractAssets
BS contract_due 유동계약부채 CurrentContractLiabilities
BS contract_due_long 비유동계약부채 NoncurrentContractLiabilities
BS use_assets 사용권자산 RightofuseAssets
BS investment_property 투자부동산 InvestmentProperty
BS provision_short 유동충당부채 CurrentProvisions
BS provision_long 비유동충당부채 NoncurrentProvisions
BS deferred_asset 이연법인세자산 DeferredTaxAssets
BS deferred_debt 이연법인세부채 DeferredTaxLiabilities
BS issued_capital 자본금 IssuedCapital
BS treasury_book 자기주식장부액 TreasuryShares
IS comprehensive 총포괄손익 ComprehensiveIncome
IS oci 기타포괄손익 OtherComprehensiveIncome
IS minority_ni 비지배지분순이익 ProfitLossAttributableToNoncontrollingInterests
IS other_income 기타수익 OtherIncome
IS assoc_profit 관계기업지분법손익 ShareOfProfitLossOfAssociatesAccountedForUsingEquityMethod
CF operating_before 영업에서창출된현금 CashFlowsFromUsedInOperations
CF interest_in_op 영업활동이자수취 InterestReceivedClassifiedAsOperatingActivities
CF interest_in_inv 투자활동이자수취 InterestReceivedClassifiedAsInvestingActivities
CF dividends_in_op 영업활동배당수취 DividendsReceivedClassifiedAsOperatingActivities
CF dividends_in_inv 투자활동배당수취 DividendsReceivedClassifiedAsInvestingActivities
CF lease_paid 리스부채상환 PaymentsOfLeaseLiabilitiesClassifiedAsFinancingActivities
CF cash_fx 현금환율변동효과 EffectOfExchangeRateChangesOnCashAndCashEquivalents
CF tax_paid_net 영업활동법인세납부환급 IncomeTaxesPaidRefundClassifiedAsOperatingActivities
""".strip().splitlines():
    group, key, label, tag = line.split()
    EXTENDED[group, "ifrs-full_" + tag] = key
    FIELD_GROUP[key] = group
    NAMES[key] = label

EVENTS = (
    "유상증자 무상증자 유무상증자 감자 주식분할 주식병합 액면분할 액면병합 전환사채 신주인수권부사채 "
    "교환사채 전환청구권 자기주식취득 자기주식처분 자기주식소각 주식소각 배당락 배당 "
    "최대주주변경 공급계약 계약해지 합병 분할 영업정지 횡령 배임 신규시설투자 투자결정 잠정실적 "
    "영업실적 감사보고서 관리종목 투자주의 투자경고 투자위험 거래정지 거래재개 거래정지해제 "
    "상장폐지 자본잠식 상호변경 분기보고서 반기보고서 사업보고서"
).split()
PROVIDERS = ("dart", "fsc", "customs", "ecos", "bls", "av", "sec")
COLUMNS = ["open", "high", "low", "volume", "turnover", "listed", "cap", "market", "isin"]
CACHE = OrderedDict()
CODES = {}
REPORTS = {"11011", "11012", "11013", "11014"}


def clean_number(x):
    if x in (None, "", "-"):
        return None
    s = str(x).strip()
    if not re.fullmatch(r"-?(?:\d{1,22}|\d{1,3}(?:,\d{3}){1,6})(?:\.\d{1,12})?", s):
        raise ValueError("금액 형식")
    n = Decimal(s.replace(",", ""))
    return int(n) if n == int(n) else str(n)


def stamp(value):
    if not re.fullmatch("[0-9]{8}", str(value)):
        return None
    return date.fromisoformat(str(value)[:4] + "-" + str(value)[4:6] + "-" + str(value)[6:]).isoformat()


def optional(fn):
    @functools.wraps(fn)
    def wrapped(*args, **kwargs):
        try:
            if os.environ.get("DG_CAPTURE") == "1" and os.environ.get("RUNNER_TEMP"):
                return fn(*args, **kwargs)
        except Exception:
            # 원본 응답, URL, 예외 텍스트는 절대 출력하지 않는다.
            try:
                emit("review", fn.__name__)
            except Exception:
                pass
            if fn.__name__ not in warned:
                print("::warning::확장 자료 기록 보류", fn.__name__, flush=True)
                warned.add(fn.__name__)

    return wrapped


warned = set()


def emit(kind, body):
    target = Path(os.environ["RUNNER_TEMP"]) / "source-v1"
    target.mkdir(exist_ok=True)
    # ProcessPoolExecutor와 동시에 실행된 수집기도 서로의 기록을 덮어쓰지 않는다.
    row = [datetime.now(timezone.utc).isoformat(timespec="seconds"), kind, body]
    with (target / ("part-%d.jsonl" % os.getpid())).open("a", encoding="utf8") as out:
        out.write(json.dumps(row, ensure_ascii=False, separators=(",", ":"), allow_nan=False) + "\n")


@optional
def meter(provider, event):
    if provider in PROVIDERS and event in ("attempt", "retry", "failure", "empty", "limited", "hit"):
        emit("usage", [provider, Path(sys.argv[0]).stem, event])


def cache_key(endpoint, params):
    if endpoint == "fnlttSinglAcntAll.json" and set(params) == {
        "corp_code",
        "bsns_year",
        "reprt_code",
        "fs_div",
    }:
        return tuple(str(params[k]) for k in ("corp_code", "bsns_year", "reprt_code", "fs_div"))


def cached(endpoint, params):
    key = cache_key(endpoint, params)
    if key and key in CACHE:
        t, blob = CACHE[key]
        if time.monotonic() - t < 300:
            meter("dart", "hit")
            return json.loads(blob)


@optional
def remember(endpoint, params, result):
    key = cache_key(endpoint, params)
    if (
        key
        and result.get("status") == "000"
        and result.get("list")
        and all(
            (r.get("corp_code"), str(r.get("bsns_year")), r.get("reprt_code"), r.get("fs_div", key[3]))
            == key
            for r in result["list"]
        )
    ):
        # 원통화 응답의 독립 복사본. 소비자가 환산한 행을 다른 소비자와 공유하지 않는다.
        blob = json.dumps(result, ensure_ascii=False)
        if len(blob) <= 400000:
            CACHE[key] = (time.monotonic(), blob)
            if len(CACHE) > 32:
                CACHE.popitem(last=False)


def _extra_cells(rows, rc, currency, values):
    """검증된 동일 응답의 추가 항목. 한 항목이 불분명해도 기존 자료와 나머지 항목은 보존한다."""
    cells, conflicts = {}, set()
    for r in rows:
        group = r.get("sj_div")
        if group == "CIS":
            group = "IS"
        tag = r.get("account_id")
        key = EXTENDED.get((group, tag))
        if not key or r.get("account_detail") not in (None, "", "-"):
            continue
        if r.get("currency") != currency:
            conflicts.add(key)
            continue
        span = "instant" if group == "BS" else "annual" if rc == "11011" else "ytd" if group == "CF" else "quarter"
        for period, field in [(span, "thstrm_amount")] + ([("ytd", "thstrm_add_amount")] if span == "quarter" else []):
            try:
                n = clean_number(r.get(field))
            except (TypeError, ValueError):
                conflicts.add(key)
                continue
            if n is None:
                continue
            if cells.setdefault((period, key), n) != n:
                conflicts.add(key)
    for (period, key), n in cells.items():
        if key not in conflicts:
            values.setdefault(period, {})[key] = n


def statement(p, rows):
    corp, year, rc, fs = (str(p[k]) for k in ("corp_code", "bsns_year", "reprt_code", "fs_div"))
    receipt = rows[0].get("rcept_no")
    if not (
        re.fullmatch("[0-9]{8}", corp)
        and re.fullmatch("20[0-9]{2}", year)
        and rc in REPORTS
        and fs in ("CFS", "OFS")
        and re.fullmatch("[0-9]{14}", receipt or "")
    ):
        raise ValueError
    balances, values, currency = {}, {}, set()
    for r in rows:
        if (
            r.get("rcept_no") != receipt
            or r.get("corp_code") != corp
            or str(r.get("bsns_year")) != year
            or r.get("reprt_code") != rc
            or r.get("fs_div", fs) != fs
        ):
            raise ValueError
        part = r.get("sj_div")
        group = "IS" if part == "CIS" else part
        tag = r.get("account_id")
        name = re.sub(r"\s", "", r.get("account_nm") or "")
        key = TAGS.get((group, tag)) or LABELS.get((group, name))
        if group == "BS" and tag in ("ifrs-full_Assets", "ifrs-full_Liabilities", "ifrs-full_Equity"):
            balances[tag[10:]] = clean_number(r.get("thstrm_amount"))
        if not key or (TAGS.get((group, tag)) and LABELS.get((group, name), key) != key):
            continue
        if tag in ("ifrs-full_Assets", "ifrs-full_Liabilities", "ifrs-full_Equity"):
            continue
        unit = r.get("currency")
        if not re.fullmatch("[A-Z]{3}", unit or ""):
            continue
        currency.add(unit)
        amount = clean_number(r.get("thstrm_amount"))
        bucket = (
            "instant"
            if group == "BS"
            else "annual"
            if rc == "11011"
            else "ytd"
            if group == "CF"
            else "quarter"
        )
        cells = [(bucket, amount)]
        if bucket == "quarter":
            cells.append(("ytd", clean_number(r.get("thstrm_add_amount"))))
        for span, n in cells:
            dest = values.setdefault(span, {})
            if key in dest and dest[key] != n:
                raise ValueError
            dest[key] = n
    if (
        not values
        or len(currency) != 1
        or not any(n is not None for r in values.values() for n in r.values())
    ):
        raise ValueError
    if len(balances) == 3 and all(type(i) is int for i in balances.values()):
        if balances["Assets"] != balances["Liabilities"] + balances["Equity"]:
            raise ValueError
    _extra_cells(rows, rc, next(iter(currency)), values)
    return dict(
        corp=corp,
        code=CODES.get(corp),
        year=year,
        report=rc,
        fs=fs,
        receipt=receipt,
        currency=currency.pop(),
        values=values,
    )


def public_text(txt, limit=120):
    return (
        isinstance(txt, str)
        and 0 < len(txt) <= limit
        and re.fullmatch(r"[가-힣ㄱ-ㅎㅏ-ㅣa-zA-Z0-9㈜·ㆍ()\[\] .,&/+_:%－-]+", txt)
        and not re.search(r"[a-zA-Z0-9]{20}|://|(?i:token|secret|password|api.?key)", txt)
    )


@optional
def mapping(data):
    for code, item in data.items():
        corp = item["corp_code"]
        if re.fullmatch("[0-9]{8}", corp) and re.fullmatch("[0-9][0-9A-Z]{5}", code):
            if corp in CODES and CODES[corp] != code:
                CODES[corp] = None
            else:
                CODES[corp] = code
    emit("identity", {k: v for k, v in CODES.items() if v})


@optional
def dart(endpoint, p, result):
    rows = result.get("list") or []
    corp = str(p.get("corp_code", ""))
    if endpoint == "fnlttSinglAcntAll.json" and rows:
        fact = statement(p, rows)
        if fact:
            emit("fundamentals", fact)
            history_kr(fact, rows)
    elif endpoint == "company.json" and result.get("corp_code") == corp:
        code = result.get("stock_code")
        if re.fullmatch("[0-9][0-9A-Z]{5}", code or "") and re.fullmatch("[0-9]{8}", corp):
            profile = {k: result.get(k) or None for k in ("induty_code", "acc_mt", "corp_cls", "corp_name")}
            if (
                public_text(profile["corp_name"])
                and re.fullmatch("[0-9]{0,8}", profile["induty_code"] or "")
                and profile["corp_cls"] in ("Y", "K", "N", "E", None)
                and (profile["acc_mt"] is None or re.fullmatch("0[1-9]|1[0-2]", profile["acc_mt"]))
            ):
                emit("profile", dict(corp=corp, code=code, **profile))
    elif endpoint == "stockTotqySttus.json":
        for r in rows:
            kind = (r.get("se") or "").replace(" ", "")
            if kind not in ("보통주", "우선주", "보통주식", "우선주식") or r.get("corp_code") != corp:
                continue
            n, t, f = [clean_number(r.get(k)) for k in ("istc_totqy", "tesstk_co", "distb_stock_co")]
            if not all(v is None or type(v) is int and v >= 0 for v in (n, t, f)) or n is None:
                continue
            if t is not None and (t > n or f is not None and n - t != f):
                continue
            if not re.fullmatch("[0-9]{14}", r.get("rcept_no") or "") or not re.fullmatch("[0-9]{8}", corp):
                continue
            emit(
                "shares",
                dict(
                    corp=corp,
                    code=CODES.get(corp),
                    receipt=r["rcept_no"],
                    kind=kind[:3],
                    end=stamp(str(r.get("stlm_dt", "")).replace("-", "")),
                    issued=n,
                    treasury=t,
                    float=f,
                ),
            )
    elif endpoint == "list.json":
        for r in rows:
            code, title = r.get("stock_code"), r.get("report_nm")
            if not re.fullmatch("[0-9][0-9A-Z]{5}", code or "") or not public_text(title):
                continue
            if (
                not re.fullmatch("[0-9]{14}", r.get("rcept_no") or "")
                or not re.fullmatch("[0-9]{8}", r.get("corp_code") or "")
                or not stamp(r.get("rcept_dt"))
            ):
                continue
            events = [e for e in EVENTS if e in re.sub(r"\s", "", title)]
            if "거래정지해제" in events and "거래정지" in events:
                events.remove("거래정지")
            if events:
                emit(
                    "disclosures",
                    dict(
                        corp=r["corp_code"],
                        code=code,
                        receipt=r["rcept_no"],
                        filed=stamp(r["rcept_dt"]),
                        title=title,
                        events=events,
                        correction="정정" in title,
                    ),
                )


def price_values(r):
    nums = [
        clean_number(r.get(k)) for k in ("mkp", "hipr", "lopr", "trqu", "trPrc", "lstgStCnt", "mrktTotAmt")
    ]
    op, hi, lo, vol, turn, shares, cap = nums
    close = clean_number(r["clpr"])
    if not all(type(v) is int and v >= 0 for v in nums + [close]) or not shares or not close:
        raise ValueError
    if hi or lo or op or vol or turn:
        if not 0 < lo <= min(op, close) <= max(op, close) <= hi:
            raise ValueError
    if shares * close != cap:
        raise ValueError
    market, isin = r.get("mrktCtg"), r.get("isinCd")
    if market not in ("KOSPI", "KOSDAQ", "KONEX") or not re.fullmatch("[A-Z0-9]{12}", isin or ""):
        raise ValueError
    return nums + [market, isin]


@optional
def prices(d, rows):
    if len(rows) < 1500:
        return
    items = {}
    for code, r in rows.items():
        try:
            if (
                re.fullmatch("[A-Z0-9]{6}", code)
                and r["basDt"] == d.strftime("%Y%m%d")
                and r["srtnCd"] == code
            ):
                items[code] = [int(r["clpr"])] + price_values(r)
        except (KeyError, TypeError, ValueError):
            continue
    if len(items) < 1500:
        raise ValueError
    emit("ohlcv", dict(day=d.isoformat(), target=len(rows), items=items))


@optional
def history_kr(fact, rows):
    from history_capture import comparative
    records = comparative(fact, rows, clean_number)
    if records:
        _send_history("KR", fact["corp"], records)


@optional
def history_us(facts, ciks):
    from history_capture import sec_history
    if len(ciks) != 1:
        return
    cik = str(int(ciks[0])).zfill(10)
    records = sec_history(facts, cik)
    if records:
        _send_history("US", cik, records)


# 보조 자료가 기존 산출물의 크기 제한을 잠식하지 않게 한다. 게시된 공시 자체가 재개 표식이다.
_history_bytes = 0
_history_seen = set()


@functools.lru_cache(maxsize=8)
def _known_history(market, issuer):
    p = Path(__file__).resolve().parent / "data/metadata/history" / market / (issuer + ".json")
    if not p.is_file():
        return {}
    return json.loads(p.read_bytes())["versions"]


def _send_history(market, issuer, records):
    global _history_bytes
    if not re.fullmatch(r"[0-9]{10}" if market == "US" else r"[0-9]{8}", issuer):
        return
    old = _known_history(market, issuer)
    delta = []
    for r in records:
        key = ":".join((r["t"], r["basis"], r["ref"]))
        if old.get(key) and old[key][-1]["data"] == r:
            continue
        token = (market,issuer,key)
        if token not in _history_seen:
            delta.append(r)
    if not delta:
        return
    size = len(json.dumps(delta)) + 90
    if _history_bytes + size > 8 * 1024**2:
        if "history_limit" not in warned:
            print("추가 이력 파일 크기 제한 · 다음 동일 응답에서 계속")
            warned.add("history_limit")
        return
    emit("history", [market,issuer,delta])
    _history_bytes += size
    _history_seen.update((market,issuer,":".join((r["t"], r["basis"], r["ref"]))) for r in delta)
