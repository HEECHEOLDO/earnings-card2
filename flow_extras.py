"""추가 요청 없이 같은 보고서의 매출 구분 및 수주 표만 검산한다."""
from datetime import date
import re


def _amount(text):
    if not re.fullmatch(r"(?:\d+|\d{1,3}(?:,\d{3})+)", text):
        raise ValueError
    return int(text.replace(",", ""))


def _orders(rows, context, end):
    # 행 병합과 금액·수량 열이 다른 양식은 확인한 세 가지 표에만 한정한다.
    title = rows[0]
    if not (5 <= len(rows) <= 32 and title[:3] == ["품목", "수주일자", "납기"]):
        return
    if title[3:] == ["수주총액", "기납품액", "수주잔고"]:
        count = 3
    elif title[3:] in (["기초계약잔액", "신규계약액", "기납품액", "수주잔고"],
                       ["기초수주잔액", "신규증감", "기납품액", "기말수주잔고"]):
        count = 4
    else:
        return
    heading = re.sub(r"\s+", "", context)
    match = re.search(r"수주상황(?:\(기준일[:：](\d{4})년(\d{2})월(\d{2})일\))?\(단위[:：](백만원|억원)\)$", heading)
    if not match or "진행률적용" in heading or "일부" in heading:
        return
    if match[1] and "-".join(match.groups()[:3]) != end:
        return
    unit = match[4]
    asof = date.fromisoformat(end)
    if rows[1] not in (["금액"]*count, ["수량", "금액"]*count):
        return
    width = len(rows[1])
    result = []
    for i, row in enumerate(rows[2:], 2):
        total = i == len(rows)-1
        if total:
            if row[0] not in ("합계", "총계") or len(row) != width+1:
                return
        elif (len(row) != width+3 or row[1] not in (asof.strftime("~%Y.%m.%d"), asof.strftime("'%y.%m.%d까지"),
                                                   asof.strftime("'%y.%m.%d일까지")) or row[2] != "-"
              or row[0] in ("합계", "소계", "총계")):
            return
        cells = row[-width:]
        if width == count*2:
            if any(v != "-" for v in cells[::2]):
                return
            cells = cells[1::2]
        if re.fullmatch(r"\([\d,]+\)", cells[-2]):
            cells[-2] = cells[-2][1:-1]
        numbers = [_amount(v) for v in cells]
        if sum(numbers[:-2]) - numbers[-2] != numbers[-1]:
            return
        if not total:
            result.append((row[0], numbers))
    if len(set(label for label, _ in result)) != len(result):
        return
    if [sum(column) for column in zip(*(values for _, values in result))] != numbers:
        return
    if numbers[-1] <= 0:
        return
    # 계약명·상대방은 내보내지 않는다.
    return dict(end=end, unit=unit, delivered=numbers[-2], remaining=numbers[-1],
                **(dict(opening=numbers[0], change=numbers[1]) if count==4 else dict(total=numbers[0])))


def orders(tables, end):
    found = []
    for rows, _, context in tables:
        try:
            value = _orders(rows, context, end)
        except (TypeError, ValueError, IndexError, KeyError):
            continue
        if value:
            found.append(value)
    return found[0] if len(found) == 1 else None


def regional(ctx, facts, rev_names, period, revenue, labels, base_dim, want):
    """합계가 당기 총매출과 일치하는 한 지역축만 채택. 비중 배분·부분합 추정 없음."""
    groups, conflicts = {}, set()
    for tag, ref, val in facts:
        if tag not in rev_names:
            continue
        p = ctx[ref]
        if (p["start"], p["end"]) != period:
            continue
        fixed = [(a, m) for a, m in p["dims"] if base_dim((a, m))]
        if want and (any(not m.endswith(want) for _,m in fixed) or (not fixed and want=="ConsolidatedMember")):
            continue
        dims = [(a,m) for a,m in p["dims"] if not base_dim((a,m))]
        if len(dims)!=1:
            continue
        axis, member = dims[0]
        if not re.search("Geograph|Countries|Regional|지역|국가|내수.*수출|수출.*내수",axis+" "+labels.get(axis,""),re.I):
            continue
        name = labels.get(member, "")
        key = (axis, tag, tuple(fixed))
        if not re.fullmatch(r"[가-힣a-zA-Z ·&(),-]{1,35}", name) or val<0:
            conflicts.add(key)
            continue
        segment=groups.setdefault(key,{})
        if name in segment:
            conflicts.add(key)
        segment[name]=val
    approved=[list(row.items()) for k,row in groups.items()
              if k not in conflicts and 2<=len(row)<=10 and sum(row.values())==revenue and revenue>0]
    return [list(pair) for pair in approved[0]] if len(approved)==1 else None
