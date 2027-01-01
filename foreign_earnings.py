"""국내 상장 외화 공시. 공시 통화에서 분기를 확정한 뒤 원화로 한 번만 환산한다."""
import calendar
import csv
from datetime import date
from functools import lru_cache
import io
import math
import urllib.request
import zipfile

# 공개 사업보고서에서 확인한 통화·결산월. 회사 개황이 달라지면 공시를 재검토한다.
ISSUERS = {
    "900110": ("CNY", 12), "900120": ("CNY", 6), "900250": ("CNY", 12),
    "900260": ("CNY", 12), "900270": ("CNY", 12), "900290": ("CNY", 6),
    "900300": ("CNY", 12), "900310": ("CNY", 12), "900340": ("CNY", 12),
    "950110": ("JPY", 3), "950170": ("JPY", 2), "950250": ("GBP", 4),
}
ECB = "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist.zip"
INCOME = ("rev", "op", "ni")
COSTS = {"cogs": "ifrs-full_CostOfSales", "gross": "ifrs-full_GrossProfit",
         "sga": "dart_TotalSellingGeneralAdministrativeExpenses",
         "tax": "ifrs-full_IncomeTaxExpenseContinuingOperations", "pretax": "ifrs-full_ProfitLossBeforeTax"}
BALANCE = ("assets", "liab", "equity")


def reference_rates(blob):
    with zipfile.ZipFile(io.BytesIO(blob)) as archive:
        with archive.open("eurofxref-hist.csv") as src:
            rows = csv.DictReader(io.TextIOWrapper(src, encoding="utf-8-sig"))
            return {date.fromisoformat(r["Date"]): {k: float(r[k]) for k in ("CNY", "JPY", "GBP", "KRW")}
                    for r in rows if r["Date"] >= "2014-01-01"
                    and all(r[k] not in ("", "N/A") for k in ("CNY", "JPY", "GBP", "KRW"))}


@lru_cache(maxsize=1)
def daily():
    with urllib.request.urlopen(ECB, timeout=30) as res:
        return reference_rates(res.read())


@lru_cache(maxsize=1)
def _ecb_zip():
    with urllib.request.urlopen(ECB, timeout=30) as res:
        return res.read()


def cross_rates(blob, currency):
    """ECB 기준환율에서 KRW/통화 교차값을 날짜별로 만든다. 한쪽이라도 빈 날은 뺀다."""
    with zipfile.ZipFile(io.BytesIO(blob)) as archive:
        with archive.open("eurofxref-hist.csv") as src:
            rows = csv.DictReader(io.TextIOWrapper(src, encoding="utf-8-sig"))
            if currency not in (rows.fieldnames or []) or currency in ("EUR", "KRW"):
                raise ValueError("지원하지 않는 공시 통화")
            return {date.fromisoformat(r["Date"]): {currency: float(r[currency]), "KRW": float(r["KRW"])}
                    for r in rows if all(r.get(k) not in (None, "", "N/A") for k in (currency, "KRW"))}


@lru_cache(maxsize=None)
def yearly_average(currency, year):
    """그해 1~12월 ECB 기준환율 교차값(원/통화) 평균. 공백이 6일을 넘으면 쓰지 않는다."""
    table = cross_rates(_ecb_zip(), currency)
    return rates(table, currency, date(year, 1, 1), date(year, 12, 31))[0]


def bounds(year, month, months):
    y, m = divmod(year * 12 + month - months, 12)
    return date(y, m + 1, 1), date(year, month, calendar.monthrange(year, month)[1])


def rates(table, currency, start, end):
    days = sorted(d for d in table if start <= d <= end)
    if (not days or (days[0] - start).days > 6 or (end - days[-1]).days > 6
            or any((b - a).days > 6 for a, b in zip(days, days[1:]))):
        raise ValueError("공시 기간 환율 누락")
    quotes = [table[d]["KRW"] / table[d][currency] for d in days]
    if not all(math.isfinite(v) and v > 0 for v in quotes):
        raise ValueError("환율 오류")
    return round(math.fsum(quotes) / len(quotes), 8), round(quotes[-1], 8)


def convert(amounts, rate):
    return {k: round(v * rate / 1e8, 1) if v is not None else None for k, v in amounts.items()}


def assemble(code, reports, table):
    """reports의 키는 실제 종료 연월이다. 4분기 차감 시 같은 사업연도·표만 허용한다."""
    ccy, fy = ISSUERS[code]
    annual, quarters = [], []
    for (y, m), report in sorted(reports.items()):
        if report["currency"] != ccy or (m - fy) % 3:
            raise ValueError("공시 통화 또는 결산월 불일치")
        fq = (m - fy) % 12 // 3 or 4
        source = {"receipt": report["src"], "fs": report["fs"]}
        amounts = report["income"]
        if any(amounts.get(k) is None for k in INCOME):
            continue
        if fq == 4:
            start, end = bounds(y, m, 12)
            avg, spot = rates(table, ccy, start, end)
            annual.append(dict(source, p=y, avg_rate=avg, end_rate=spot,
                               **convert(amounts, avg), **convert(report["balance"], spot),
                               **report["dividend"]))
            prev = reports.get((y - int(m <= 3), (m - 4) % 12 + 1))
            if not prev or prev["fs"] != report["fs"] or not prev.get("cum"):
                continue
            if any(prev["cum"].get(k) is None for k in INCOME):
                continue
            amounts = {k: amounts[k] - prev["cum"][k] for k in INCOME}
            source["minus"] = prev["src"]
        if amounts["rev"] < 0:
            continue
        start, end = bounds(y, m, 3)
        avg, _ = rates(table, ccy, start, end)
        row = dict(source, y=y, q=(m + 2) // 3, fq=fq, end_month=m, avg_rate=avg, **convert(amounts, avg))
        if fy == 12 and fq in (2, 3) and report.get("cum"):
            cum = report["cum"]
            if all(cum.get(k) is not None for k in INCOME) and cum["rev"] >= amounts["rev"] > 0:
                rate, _ = rates(table, ccy, date(y, 1, 1), end)
                row["ytd"] = dict(src=report["src"], avg_rate=rate, **convert(cum, rate))
                if report.get("costs"):
                    row["ytd"]["costs"] = convert(report["costs"], rate)
        quarters.append(row)
    return annual, quarters


def collect(api, code, corp, year):
    ccy, fy = ISSUERS[code]
    info = api.api_get("company.json", {"corp_code": corp}) or {}
    if int(info.get("acc_mt") or 0) != fy:
        raise ValueError("공시 결산월 재확인 필요")
    reports = {}
    for y in range(year - api.YEARS, year + 1):
        for q, tag in enumerate(("Q1", "HALF", "Q3", "YEAR"), 1):
            if y < year - 3 and q != 4:
                continue
            rows = api.fetch_fs(corp, y, api.REPRT[tag], native=ccy)
            if not rows:
                continue
            m = (fy + q * 3 - 1) % 12 + 1
            def values(keys, field):
                subset = [dict(r, thstrm_amount=r.get(field)) for r in rows]
                return {k: api.pick_account(subset, k, cumulative=False) for k in keys}
            r = {"currency": ccy, "src": rows[0]["rcept_no"], "fs": rows[0]["fs_div"],
                 "income": values(INCOME, "thstrm_amount")}
            if q in (2, 3):
                r["cum"] = values(INCOME, "thstrm_add_amount")
                cumulative = {a.get("account_id"): api.to_num(a.get("thstrm_add_amount"))
                              for a in rows if a.get("sj_div") in ("IS", "CIS")}
                r["costs"] = {k: cumulative[t] for k, t in COSTS.items() if cumulative.get(t) is not None}
            if q == 4:
                r["balance"] = values(BALANCE, "thstrm_amount")
                r["dividend"] = api.fetch_dividend(corp, y)
            reports[y, m] = r
    annual, quarters = assemble(code, reports, daily())
    return annual[-api.YEARS:], quarters[-api.QUARTERS:]
