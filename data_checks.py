"""수집기와 정기 점검이 함께 쓰는 검사. 외부 호출이나 파일 변경 없음."""
from datetime import date
from math import isfinite
import re


# AES의 합병 후 같은 기호로 들어오는 타 종목 시세를 섞지 않는다.
# https://www.sec.gov/Archives/edgar/data/874761/000114036126046489/ef20086798_8k.htm
US_LAST_SESSION = {"AES": "2026-12-01"}


def other_holders(name):
    """실명 대신 적힌 집계 행. '기타(*1)' 같은 공시 각주도 포함한다."""
    return bool(re.fullmatch(r"(기타|기타주주|기타소액주주|소액주주)(?:\((?:주)?\*?\d+\)|\*\d*)?",
                             "".join(name.split())))


def positive(x):
    return isinstance(x, (float, int)) and not isinstance(x, bool) and isfinite(x) and x > 0


def holder_issue(d):
    people = d.get("major") or []
    if not people:
        return "최대주주 없음"
    seen = set()
    for p in people:
        name = "".join(p["n"].replace("㈜", "(주)").split())
        key = name, p.get("sh")
        if not name or name in ("보통주", "우선주", "보통주식", "계", "합계") or other_holders(name) or key in seen:
            return "기타주주 또는 중복"
        if not positive(p.get("pct")):
            return "지분율 범위"
        seen.add(key)
    total = sum(p["pct"] for p in people)
    total += sum(p["pct"] for p in d.get("five", [])[:4])
    if d.get("issued"):
        total += (d.get("treasury") or 0) / d["issued"] * 100
    # 백분율의 표시 반올림은 실제 주식 수로 합이 맞을 때만 허용한다.
    if total > 100.000001 and not (total <= 100.01 and d.get("issued") and not d.get("five")
            and all(positive(p.get("sh")) for p in people)
            and sum(p["sh"] for p in people) + (d.get("treasury") or 0) == d["issued"]):
        return "지분 합계 초과"
    receipt = d.get("rcept_no") or ""
    if receipt and receipt[:8] < d["asof"].replace("-", ""):
        return "공시일보다 늦은 기준일"
    return ""


def fiscal_quarters(d, row):
    y = row["p"]
    # collect.py는 비12월 결산도 달력 분기로 저장한다. 같은 회계연도만 묶는다.
    month = row.get("end_month") or d.get("fy_end") or 12
    if month not in (3, 6, 9, 12):
        return []  # 분기 경계와 결산일이 다르면 달력 분기만으로 복원할 수 없다.
    end = int(y) * 4 + month // 3
    return [x for x in d.get("quarterly") or [] if end - 4 < int(x["y"]) * 4 + x["q"] <= end]


def annual_issues(d):
    """정정·연결 범위 차이는 별도 검토. 100배 이상인 단위 이상만 자동 보류."""
    issues = {}
    for row in d.get("annual") or []:
        y, value = row["p"], row.get("rev")
        qs = fiscal_quarters(d, row)
        if (len(qs) != 4 or {x["q"] for x in qs} != {1, 2, 3, 4}
                or not positive(value) or any(x.get("rev") is None for x in qs)):
            continue
        total = sum(x["rev"] for x in qs)
        if total > 0 and abs(total - value) > max(2, value * .03):
            if max(value, total) >= 100 * min(value, total):
                issues[y] = "단위"
            elif any(x.get("restated") for x in qs):
                issues[y] = "재분류"
            else:
                issues[y] = "대조"
    return issues


def unconverted(prev, cur):
    """예전 행이 외화 원금액을 그대로 억 원으로 적은 것인지 확인한다.
    새 행에 공시 통화와 적용 환율이 있고, 예전 행 매출·영업이익·순이익이 그 환율로 나눈 값과
    소수 첫째 자리 반올림 안에서 모두 같을 때만 참이다."""
    fx = cur.get("fx")
    if prev.get("ccy") or not cur.get("ccy") or not positive(fx):
        return False
    pairs = [(prev.get(k), cur.get(k)) for k in ("rev", "op", "ni")]
    if any(a is None or b is None for a, b in pairs) or not positive(pairs[0][0]):
        return False
    return all(abs(b / fx - a) <= 0.05 + abs(a) * 0.005 for a, b in pairs)


def financial_issue(new, old):
    if old.get("report_currency") and old["report_currency"] != new.get("report_currency"):
        return "공시 통화 변경"
    if new.get("report_currency"):
        from foreign_earnings import ISSUERS
        if ISSUERS.get(new.get("code")) != (new["report_currency"], new.get("fy_end")):
            return "외화 공시 결산 정보"
        for row in new.get("annual", []) + new.get("quarterly", []):
            if not positive(row.get("avg_rate")) or not re.fullmatch(r"[0-9]{14}", row.get("receipt") or ""):
                return "외화 공시 환율·출처 누락"
            if "p" in row and not positive(row.get("end_rate")):
                return "결산일 환율 누락"
            if "q" in row:
                m = (new["fy_end"] + row.get("fq", 0) * 3 - 1) % 12 + 1
                if row.get("fq") not in (1, 2, 3, 4) or row.get("end_month") != m or row["q"] != (m + 2) // 3:
                    return "외화 공시 분기 종료월"
    # 결산월 전환기 분기를 일반 회계연도와 섞어 합산하거나 잃지 않도록 별도로 확인한다.
    if old.get("interim") or "interim" in new:
        change = new.get("calendar_change")
        if not re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", change or ""):
            return "결산 전환 기준일 누락"
        extra = new.get("interim") or []
        if not extra or any(r.get("y") != int(change[:4]) or r.get("q") not in (1, 2, 3, 4)
                            or (r["q"] - 1) * 3 < int(change[5:7]) or not positive(r.get("rev"))
                            or any(r.get(k) is not None and (type(r[k]) not in (int, float) or
                                   not isfinite(r[k])) for k in ("op", "ni")) for r in extra):
            return "결산 전환 분기 확인"
        if [r["q"] for r in extra] != sorted({r["q"] for r in extra}):
            return "결산 전환 분기 중복 또는 역순"
        if any(not any(r["y"] == prev["y"] and r["q"] == prev["q"] and
                       all(prev.get(k) is None or r.get(k) is not None for k in ("op", "ni"))
                       for r in extra) for prev in old.get("interim", [])):
            return "이전 결산 전환 분기 누락"
    for row in new.get("quarterly") or []:
        if "ytd" not in row:
            continue
        total = row["ytd"]
        if (not isinstance(total, dict) or new.get("fy_end", 12) != 12 or row["q"] not in (2, 3)
                or not re.fullmatch(r"[0-9]{14}", str(total.get("src", "")))
                or row.get("receipt", total["src"]) != total["src"]
                or any(type(total.get(k)) not in (int, float) or not isfinite(total[k]) for k in ("rev", "op", "ni"))
                or not positive(total["rev"]) or row.get("rev") is None or total["rev"] < row["rev"]):
            return "누적 실적 기간·금액"
    for field in ("annual", "quarterly"):
        key = (lambda r: r["p"]) if field == "annual" else (lambda r: (r["y"], r["q"]))
        rows = new.get(field) or []
        periods = [key(x) for x in rows]
        if periods != sorted(set(periods)):
            return "중복 또는 역순 " + field
        previous = old.get(field) or []
        if previous and (not rows or periods[-1] < key(previous[-1])):
            return "최근 자료 누락 " + field
        by_period = {key(x): x for x in rows}
        for prev in previous:
            period = key(prev)
            if period < periods[0] and len(rows) >= len(previous):
                continue  # 표시 기간이 한 칸 이동한 경우
            cur = by_period.get(period)
            if not cur or any(prev.get(k) is not None and cur.get(k) is None
                              for k in ("rev", "op", "ni")):
                return "기존 실적 누락 " + str(period)
            x, y = prev.get("rev"), cur.get("rev")
            if positive(x) and positive(y) and max(x, y) >= 100 * min(x, y) and not unconverted(prev, cur):
                return "동일 기간 단위 확인 " + str(period)
    # 과거 비교값이 없는 새 연도도, 유독 큰 단일 연도를 임의로 나누지 않고 검토한다.
    rows = new.get("annual") or []
    old_years = {r["p"] for r in old.get("annual") or []}
    for i, row in enumerate(rows):
        value = row.get("rev")
        if row.get("source") or row["p"] in old_years or not positive(value):
            continue
        others = sorted(r["rev"] for r in rows if r is not row and positive(r.get("rev")))
        if len(others) >= 3 and value > 200 * others[len(others) // 2]:
            neighbors = rows[max(0, i - 1):i] + rows[i + 1:i + 2]
            if all((r.get("rev") or 0) < value / 100 for r in neighbors):
                return "연간 단위 확인 " + str(row["p"])
    if "단위" in annual_issues(new).values():
        return "연간·분기 단위 확인"
    return ""


def valid_chart(chart):
    if not (chart.get("d") or chart.get("w")):
        return False
    for name in ("d", "w"):
        last = 0
        for row in chart.get(name) or []:
            if not isinstance(row, list) or len(row) != 2:
                return False
            day, price = row
            if not isinstance(day, int) or day <= last or not positive(price):
                return False
            try:
                date(day // 10000, day // 100 % 100, day % 100)
            except ValueError:
                return False
            last = day
    return True


def comparable_return(item, chart):
    """같은 연도·날짜만 비교한다. 다른 가격 기준에서 나온 차이는 오류로 단정하지 않는다."""
    day = item.get("asof") or ""
    if len(day) != 10 or not day.replace("-", "").isdigit():
        return None
    year, end = day[:4], int(day.replace("-", ""))
    stored = item.get("years", {}).get(year)
    rows = dict(chart.get("d") or [])
    start = max((t for t in rows if t // 100 == (int(year) - 1) * 100 + 12), default=0)
    if (stored is None or start % 100 < 24 or not positive(rows.get(end))
            or not positive(rows.get(start))):
        return None
    return start, end, stored, (rows[end] / rows[start] - 1) * 100


def confirmed_prices(start, end, left, right):
    """다른 두 제공처가 같은 종목의 두 종가를 모두 확인한 경우에만 반환."""
    prices = [left.get(t) for t in (start, end)]
    if all(positive(x) and x == right.get(t) for t, x in zip((start, end), prices)):
        return prices
    return None


def adjust_events(code, rows, actions):
    """공시 확인된 병합만 적용. 제공처가 이미 반영했다면 다시 곱하지 않는다."""
    if not rows or code not in actions:
        return rows
    out = list(rows)
    scale = 1
    for event in reversed(actions[code]):
        cut, factor = event["first_trade"], event["factor"]
        if str(out[0][0]) >= cut or str(out[-1][0]) < cut:
            continue
        for i in range(1, len(out)):
            if str(out[i][0]) == cut:
                before, after = out[i - 1][1], out[i][1]
                # 거래 재개일에도 가격은 움직인다. 공시·일봉으로 확인한 경계 두 날을
                # 모두 대조하고, 직전일 기록이 없는 기존 사례는 등가 조건을 유지한다.
                boundary = (str(out[i - 1][0]) == event["previous_day"] if "previous_day" in event
                            else after == before * factor)
                if boundary and before == event["before"] * scale and after == event["after"] * scale:
                    out[:i] = [(t, v * factor) for t, v in out[:i]]
                break
        scale *= factor
    return out
