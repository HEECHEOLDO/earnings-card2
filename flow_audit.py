#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""돈의 흐름 카드 — 감사보고서만 내는 비상장 회사. 가장 최근 감사보고서 원문(손익계산서·판관비 주석)을 읽는다.
collect_flow.py 가 부른다. 값은 원 단위로 돌려준다(나누기는 부르는 쪽)."""
import re
from datetime import date, timedelta
import calendar

import collect_audit as A
import probe_audit as P

COGS = ["매출원가", "영업원가", "매출원가및영업비용"]
GROSS = ["매출총이익", "매출총이익(손실)", "매출총손익", "매출총손실"]
SGA = ["판매비와관리비", "판매비와일반관리비", "판매관리비", "판매비및관리비", "판매비와관리비합계"]
PRETAX = ["법인세비용차감전순이익", "법인세비용차감전순이익(손실)", "법인세비용차감전순손실", "법인세비용차감전순손익",
          "법인세차감전순이익", "법인세차감전순이익(손실)", "법인세비용차감전계속사업이익", "법인세비용차감전이익"]
TAX = ["법인세비용", "법인세비용(수익)", "법인세비용(이익)", "법인세수익(비용)", "법인세등", "법인세비용(환급)"]
CAT = [("인건비", r"급여|상여|퇴직|복리후생|인건비|임금"), ("광고·판촉비", r"광고|판매촉진|판촉|마케팅|홍보"), ("수수료·용역비", r"수수료|용역"),
       ("임차료", r"임차료|사용권|리스료"), ("감가상각비", r"감가상각|상각비"), ("운반·물류비", r"운반|물류|보관|배송|포장"),
       ("연구개발비", r"연구|개발비|경상"), ("판매보증비", r"보증")]
WHY = ""


def _tables(doc):
    """원문의 표마다 (줄들, 단위) — 단위는 표 바로 앞 글에서 읽는다(표마다 다를 수 있다)"""
    out = []
    for m in re.finditer(r"<TABLE[^>]*>(.*?)</TABLE>", doc, re.S | re.I):
        before = doc[max(0, m.start() - 900):m.start()]
        out.append((P.rows_of(m.group(1)), P.unit_of(before + m.group(1)[:300]), re.sub(r"<[^>]+>", " ", before)[-300:]))
    return out


TOTAL_RX = re.compile(r"^(합계|계|총계|소계|합\s*계|총\s*계)$")


def _amounts(cells):
    """계정명 다음 칸들의 금액 모두 (first_amount 와 같은 규칙 — 주석 번호는 건너뛴다)"""
    toks = [c for c in cells[1:] if c not in ("", "-")]
    vals = []
    for c in toks:
        if re.fullmatch(r"\d{1,2}(,\d{1,2})+", c):
            continue
        v = P.num(c)
        if v is not None:
            vals.append((c, v))
    if len(vals) >= 3 and "," not in vals[0][0] and abs(vals[0][1]) < 100:
        vals = vals[1:]
    return [v for _, v in vals]


def _breakdown(tables, target, total_rx, keep, drop, min_rows=2, tol=0.02, cols=(0,)):
    """합계(또는 합)가 target(원)과 맞는 표에서 항목들 → [[이름, 원], ...]. 못 찾으면 []
    cols: 몇 번째 금액 칸을 볼지 — 분기보고서 주석은 '3개월 · 누적 · 전기 3개월 · 전기 누적' 처럼 칸이 여럿이라
    맞는 칸을 고른다 (합계가 target 과 맞는 칸만 — 어림하지 않는다)"""
    best = None
    if not target or target <= 0:
        return []
    for rows, u, ctx in tables:
      for col in cols:
        items, tot = [], None
        for r in rows:
            if not r:
                continue
            n = P.acct(r[0])
            if len(r) > 2 and r[1] and P.num(r[1]) is None and re.search(r"[가-힣A-Za-z]", r[1]) and (TOTAL_RX.match(n) or total_rx.search(n)):
                r = [r[1]] + list(r[2:]); n = P.acct(r[0])   # XBRL 표: '판매비와관리비 | 급여,판관비 | 금액' — 둘째 칸이 실제 계정 (오리온홀딩스, 2026-12)
            n = re.sub(r",(판관비|판매비와관리비)$", "", n)
            am = _amounts(r) if col else None
            v = P.first_amount(r) if not col else (am[col] if len(am) > col else None)
            if v is None or not n:
                continue
            if TOTAL_RX.match(n) or total_rx.search(n):
                if tot is None:
                    tot = v * u
                continue
            if drop.search(n) or not keep.search(n):
                continue
            items.append([n, v * u])
        items = [x for x in items if x[1] > 0]
        if len(items) < min_rows:
            continue
        s = sum(v for _, v in items)
        ok_tot = tot is not None and abs(abs(tot) - target) <= target * tol
        ok_sum = abs(s - target) <= target * tol
        if not (ok_sum or (ok_tot and target * 0.9 <= s <= target * 1.1)):
            continue
        score = abs(s - target) / max(target, 1)
        if best is None or score < best[0]:
            best = (score, items)
    return best[1] if best else []


def _cands(tables, total_rx, keep, drop, min_rows=4):
    """세부 표 후보들 — 표마다 · 금액 칸마다 {이름: 원} (같은 이름은 더한다). 합계 줄은 빼고."""
    out = []
    for rows, u, ctx in tables:
        for col in range(4):
            got, any_tot = {}, False
            for r in rows:
                if not r:
                    continue
                n = P.acct(r[0])
                am = _amounts(r)
                v = am[col] if len(am) > col else None
                if v is None or not n:
                    continue
                if TOTAL_RX.match(n) or total_rx.search(n):
                    any_tot = True
                    continue
                if drop.search(n) or not keep.search(n):
                    continue
                got[n] = got.get(n, 0.0) + v * u
            if len(got) >= min_rows and any_tot:
                out.append(got)
    return out


def _cum_diff(cur, prev, target, tol=0.02):
    """이번 보고서 누적 표 − 앞 보고서 누적 표 = 이번 3개월 (이름이 같은 줄끼리).
    합이 target(이번 3개월 숫자)과 맞는 짝만 → [[이름, 원], ...] 또는 []"""
    best = None
    for a in cur:
        for b in prev:
            common = set(a) & set(b)
            if len(common) < max(3, len(a) * 0.8) or len(common) < len(b) * 0.8:
                continue
            q = {n: a[n] - b.get(n, 0.0) for n in a}
            s = sum(q.values())
            if abs(s - target) > abs(target) * tol:
                continue
            if any(x < -abs(target) * 0.01 for x in q.values()):
                continue
            sc = abs(s - target)
            if best is None or sc < best[0]:
                best = (sc, [[n, x] for n, x in q.items() if x > 0])
    return best[1] if best else []


REV_KEEP = re.compile(r"(매출|수익|수입|수수료)$|매출액$")
REV_DROP = re.compile(r"^총수익|^총매출|중단|^지급|판매수수료|잡수익|잡이익|고객과의\s*계약|기타\s*원천|원가|총이익|영업외|이자|금융|배당|기타수익|잡이익|환|평가|처분|지분법|법인세|시점|기간에\s*걸쳐|특수관계|채권|선수|미수|충당")
SGA_KEEP = re.compile(r".")
SGA_OK = re.compile(r"급여|상여|퇴직|복리|감가|상각|수수료|광고|판매촉진|운반|임차|세금|공과|여비|교통|통신|소모품|접대|교육|보험|연구|개발|대손|차량|수선|용역|수도|광열|전력|도서|회의|포장|보관|견본|판매|인건|사용권|임금|경상|원재료|재료|외주|물류|유지|가스|연료|임대|로열티")
SGA_DROP = re.compile(r"^(판매비와관리비|판매비와일반관리비|영업비용|매출원가)$|원가|합계|소계|수익|영업외|금융|이자|법인세")


SEG_GENERIC = re.compile(r"고객과의계약|외부고객|^매출액?$|^영업수익$|^수익$|^총?매출액?합?계?$")
SEG_SKIP = re.compile(r"^(소계|계|합계|총계|총수익|총매출액?|차감계|매출액계)$|소계$|합계$")
SEG_TIME = re.compile(r"한시점|기간에걸쳐|수익인식")
SEG_BADCTX = re.compile(r"특수관계|피투자|재무정보|유형자산|무형자산|부채|약정|성격별\s*분류|비용의|담보|보증|리스|재고")   # '지역 및 성격별 구분'(매출 표)은 쓴다 — 비용의 성격별 분류만 뺀다 (2026-12)
SEG_BADNAME = re.compile(r"순이익|순손실|주당|주식수|매출원가|매출총이익|영업이익|영업손실|판매비|급여|감가|법인세|자산|부채|예금|현금|금융상품|채권|차입|대여|미수|선급|보증금|만기|개월|초과|미만|금리|%|공제조합|\d{4}-\d{2}")   # 채권 연령·금리·보증기관 표 (유성티엔에스·코맥스·티에스넥스젠)
SEG_REGION = re.compile(r"^(국내|해외|내수|수출|한국|대한민국|국외|아시아|기타아시아|미국|미주|북미|유럽|중국|일본|기타지역|기타국가|직수출|로컬수출|국내매출|해외매출|수출매출|내수매출)")


def _seg_row(r):
    """표 한 줄 → (이름, 첫 금액) — 이름은 금액 앞 글자 칸 중 마지막 (구분 | 상품매출 | 금액 … 처럼 두 칸에 걸친 줄도)"""
    texts, amt = [], None
    for i, c in enumerate(r):
        if c in ("", "-"):
            continue
        v = P.num(c)
        if v is None:
            if amt is None:
                texts.append(c)
            continue
        if i == 0:
            texts.append(c)
            continue
        if amt is None and not ("," not in c and abs(v) < 100 and len([x for x in r[i + 1:] if P.num(x) is not None]) >= 1):
            amt = v
            break
    if not texts:
        return None, amt
    n = re.sub(r"^.*[:：]", "", P.acct(texts[-1])) or P.acct(texts[-1])
    n = re.sub(r"\(주석?[^)]*\)", "", n).strip()
    return n, amt


def _seg_note(tables, rev):
    """주석의 '매출(수익) 구분' 표 — 맨 아래 합계 줄이 손익계산서 매출과 같은 표에서, 합계·소계·상위 묶음 줄을 빼고
    남은 항목들의 합이 매출과 맞을 때만 (0.5% 안) → [[이름, 원], ...]. 품목 표가 있으면 지역 표보다 먼저"""
    if not rev or rev <= 0:
        return []
    found = []
    for rows, u, ctx in tables:
        if SEG_BADCTX.search(ctx[-160:]) or len(rows) < 3 or len(rows) > 40:
            continue
        parsed = [_seg_row(r) for r in rows]
        t = None
        for i, (n, v) in enumerate(parsed):
            if v is not None and abs(v * u - rev) <= rev * 0.005:
                t = i
        if t is None:
            continue
        items = []
        for n, v in parsed[:t]:
            if v is None or not n or SEG_SKIP.search(n) or SEG_TIME.search(n):
                continue
            items.append([n, v * u])
        if not items or any(SEG_BADNAME.search(n) for n, _ in items):
            continue
        # 바로 아래 몇 줄의 합과 같은 줄(재화의공급 = 상품 + 제품 + 기타)은 묶음 → 뺀다
        keep = []
        for i, (n, v) in enumerate(items):
            acc, parent = 0.0, False
            for j in range(i + 1, len(items)):
                acc += items[j][1]
                if abs(acc - v) <= abs(v) * 0.002:
                    parent = True
                    break
                if abs(acc) > abs(v) * 1.01:
                    break
            if not parent:
                keep.append([n, v])
        items = keep
        pos = [[n, v] for n, v in items if v > 0]
        if len(pos) < 2 or any(SEG_GENERIC.search(n) for n, _ in pos):
            continue
        sm = sum(v for _, v in pos)
        if abs(sm - rev) > rev * 0.005 or max(v for _, v in pos) >= sm * 0.95:     # 합이 매출과 맞아야 (할인·장려금을 빼는 표는 안 쓴다 — 나눠 빼면 어림이 된다)
            continue
        region = sum(1 for n, _ in pos if SEG_REGION.search(n)) >= len(pos) * 0.6
        found.append((region, abs(sm - rev), pos))
    if not found:
        return []
    found.sort(key=lambda x: (x[0], x[1]))
    return found[0][2]


SEG_OTHER = re.compile(r"^기타\s*원천.*수익$|^기타수익원천|^그\s*밖의\s*원천")


def _sec_pick(parsed, rev, other):
    """표 하나를 머리줄(금액 없는 줄·'내수/수출:')과 합계 줄로 나눈 묶음들 중, 항목 합이 매출과 맞는 묶음 → [[이름, 원], ...]
    합이 '고객과의 계약 수익'이고 매출 = 그것 + 기타 원천 수익이면 그 줄을 '기타 수익'으로 더한다 (둘 다 표에 적힌 숫자 — 어림 없음)"""
    secs, cur = [], []
    for n, v in parsed:
        if v is None or not n:
            if cur:
                secs.append(cur)
            cur = []
            continue
        if SEG_SKIP.search(n) or SEG_GENERIC.search(n):
            if cur:
                secs.append(cur)
            cur = []
            continue
        cur.append([n, v])
    if cur:
        secs.append(cur)
    out = []
    for sec in secs:
        if any(SEG_TIME.search(n) for n, _ in sec) or any(SEG_BADNAME.search(n) for n, _ in sec) or any(SEG_OTHER.search(n) for n, _ in sec):
            continue
        pos = [x for x in sec if x[1] > 0]
        if len(pos) < 2 or len(pos) != len(sec):
            continue
        sm = sum(v for _, v in pos)
        d0, d1 = abs(sm - rev), (abs(sm + other - rev) if other else None)
        if d1 is not None and d1 <= rev * 0.005 and d1 < d0:
            items = pos + [["기타 수익", other]]
        elif d0 <= rev * 0.005:
            items = pos
        else:
            continue
        if max(v for _, v in items) >= sum(v for _, v in items) * 0.95:
            continue
        out.append(items)
    return out


def _seg_sections(tables, rev):
    """주석 매출 표가 '내수/수출 · 주요 서비스 · 지역' 처럼 묶음으로 나뉘고 합계 줄이 묶음마다(또는 없이) 있는 경우 (놀유니버스·티맵모빌리티)"""
    if not rev or rev <= 0:
        return []
    other = None
    for rows, u, ctx in tables:
        for r in rows:
            n, v = _seg_row(r)
            if n and v and SEG_OTHER.search(n) and 0 < v * u < rev * 0.2:
                other = v * u
                break
        if other:
            break
    found = []
    for rows, u, ctx in tables:
        if SEG_BADCTX.search(ctx[-160:]) or len(rows) < 3 or len(rows) > 45:
            continue
        parsed = [(n, None if v is None else v * u) for n, v in (_seg_row(r) for r in rows)]
        for items in _sec_pick(parsed, rev, other):
            region = sum(1 for n, _ in items if SEG_REGION.search(n)) >= len(items) * 0.6
            found.append((region, -len(items), items))
    if not found:
        return []
    found.sort(key=lambda x: (x[0], x[1]))
    return found[0][2]


def _seg_cols(tables, rev):
    """매출 구분이 열로 놓인 표 (레진엔터테인먼트: 구분 | 웹툰 | MD | 기타 | 합계 — 줄은 '컨텐츠의 제공 · 국내 · 국외')
    맨 끝 열 '합계'가 매출과 같고(0.5%) 앞 열들의 합이 그 합계와 맞는(0.2%) 줄 → [[열 이름, 원], ...]"""
    if not rev or rev <= 0:
        return []
    for rows, u, ctx in tables:
        if SEG_BADCTX.search(ctx[-160:]) or len(rows) < 2 or len(rows) > 45:
            continue
        head = None
        for r in rows:
            cells = [c.strip() for c in r[1:] if c.strip()]
            if len(cells) >= 3 and all(P.num(c) is None for c in cells) and re.search(r"^(합\s*계|계|총\s*계)$", cells[-1]):
                head = [re.sub(r"\s+", "", c) for c in cells]
                continue
            if not head:
                continue
            vals = [c.strip() for c in r[1:] if c.strip()]
            nums = [0.0 if c in ("-", "－") else P.num(c) for c in vals]
            if len(nums) != len(head) or any(x is None for x in nums):
                continue
            # 단위가 표 첫 줄('(단위: 천원)')에만 있어 표 앞 글에서 못 읽은 경우 — 합계 칸이 매출과 맞는 단위로
            uu = next((x for x in (u, 1000.0, 1.0, 1e6) if abs(nums[-1] * x - rev) <= rev * 0.005), None)
            if uu is None or abs(sum(nums[:-1]) - nums[-1]) > abs(nums[-1]) * 0.002:
                continue
            items = [[n, v * uu] for n, v in zip(head[:-1], nums[:-1]) if v and v > 0]
            if len(items) < 2 or any(SEG_BADNAME.search(n) or SEG_GENERIC.search(n) or SEG_TIME.search(n) for n, _ in items):
                continue
            if any(re.search(r"Inc\.?$|Ltd|Corp|주식회사|㈜|\(주\)|코리아$|홀딩스$", n, re.I) for n, _ in items):
                continue                              # 회사(종속기업)별 열 — 매출 구분이 아니다 (신세계푸드)
            if max(v for _, v in items) >= sum(v for _, v in items) * 0.95:
                continue
            return items
    return []


def seg_bad(segs):
    """합만 우연히 매출과 맞은 재무상태표·투자·회사별 표 (두나무 종속기업투자주식 · 신세계푸드 종속회사별)"""
    return bool(segs) and any(SEG_BADNAME.search(n) or re.search(r"투자주식|지분|종속기업|관계기업|Inc\.?$|Ltd|Corp|주식회사|㈜|코리아$", n, re.I) for n, _ in segs)


def note_segs(tables, rev):
    """주석 매출 표 세 가지 읽기 (맨 아래 합계 · 묶음 · 열) — 합이 rev(원)와 맞는 것만"""
    for f in (_seg_note, _seg_sections, _seg_cols):
        sg = _segments(f(tables, rev), rev)
        if sg and not seg_bad(sg):
            return sg
    return []


def _block(rows, start_rx, end_rx, u, total):
    """손익계산서 안에서 start 줄 다음부터 end 줄 전까지의 세부 줄들 (예전 회계기준 보고서는 세부를 표 안에 적는다)
    → 합이 total(원)과 3% 안으로 맞으면 [[이름, 원], ...]"""
    if not total or total <= 0:
        return []
    # 과목 아래 당기·전기가 각각 두 칸인 비교표. 당기에 '-'만 있을 때
    # 전기 금액이 당기로 당겨지지 않게 열을 먼저 분리한다.
    paired = any(len(h) == 3 and h[0] == "과목" and "(당)" in h[1] and "(전)" in h[2]
                 for h in rows[:4])
    on, out = False, []
    for r in rows:
        if not r:
            continue
        n = re.sub(r"^[\(（]?\d{1,2}[\)）.]\s*", "", P.acct(r[0])).strip()
        n = re.sub(r"<주석[0-9]+(?:,[0-9]+)*>$", "", n)
        if not on:
            if start_rx.match(n):
                on = True
            continue
        if end_rx.match(n):
            break
        v = P.first_amount(r[:3] if paired and len(r) == 5 else r)
        if v is None or not n or TOTAL_RX.match(n) or re.search(r"기초|기말|당기.*(매입|제조)|타계정|대체", n):
            continue
        out.append([n, v * u])
    out = [x for x in out if x[1] > 0]
    s = sum(v for _, v in out)
    return out if len(out) >= 2 and abs(s - total) <= total * 0.03 else []


def _first_block(grab, tables, start_rx, end_rx, u, total):
    """손익계산서 표에서 먼저, 없으면 주석 표들(영업수익·영업비용 주석 등)에서 같은 방식으로"""
    got = _block(grab, start_rx, end_rx, u, total)
    if got:
        return got
    for rows, tu, ctx in tables:
        got = _block(rows, start_rx, end_rx, tu, total)
        if got:
            return got
    return []


def _group(items, total, label_rest):
    """판관비 세부 → 묶음 상위 3 + 나머지"""
    cat, other = {}, 0.0
    for n, v in items:
        k = next((c for c, rx in CAT if re.search(rx, n)), None)
        if k:
            cat[k] = cat.get(k, 0) + v
        else:
            other += v
    s = sum(cat.values()) + other
    if not s:
        return []
    if sum(cat.values()) < s * 0.5:               # 묶음에 안 드는 항목이 대부분(선수단운영비·경기진행비 …) → 원래 이름 그대로 큰 3개
        top = sorted(items, key=lambda x: -x[1])[:3]
        k = total / s
        out = [[n, v * k] for n, v in top]
        rest = total - sum(v for _, v in out)
        if rest > total * 0.02:
            out.append([label_rest, rest])
        return out if len(out) >= 2 else []
    k = total / s if s else 1
    top = sorted(cat.items(), key=lambda x: -x[1])[:3]
    out = [[c, v * k] for c, v in top if v > 0]
    rest = total - sum(v for _, v in out)
    if rest > total * 0.02:
        out.append([label_rest, rest])
    return out if len(out) >= 2 else []


def _segments(items, rev):
    """매출 구분(제품·상품·용역 …) → 큰 순서, 6개 넘으면 기타로"""
    nm = lambda n: re.sub(r"\(.*?\)", "", n).strip()      # noqa: E731
    merged = {}
    for n, v in items:
        merged[nm(n)] = merged.get(nm(n), 0) + v
    out = sorted(([k, v] for k, v in merged.items()), key=lambda x: -x[1])
    if len(out) > 6:
        out = out[:5] + [["기타", sum(v for _, v in out[5:])]]
    sm = sum(v for _, v in out)
    if sm <= 0:
        return []
    k = rev / sm
    return [[n, v * k] for n, v in out] if len(out) >= 2 else []


def _audit_costs_match(items, total):
    """비상장 감사보고서만 검사. 표시 최소 단위(0.1억원)의 반 이상 차이나면 세부 배분을 보류한다."""
    return bool(total and items and abs(sum(v for _, v in items) - total) < 5_000_000)


def flow(code):
    """가장 최근 감사보고서 한 해 → dict(rev, cogs, gross, sga, op, tax, ni, items, start, end, period, src) 원 단위"""
    global WHY
    WHY = ""
    by = A.list_reports([code], date.today().year - 2)
    if not by:
        WHY = "감사보고서 없음"
        return None
    per = sorted(by)[-1]
    want = any("연결" in r["report_nm"] or r["_kind"] == "A" for r in by[per])
    r = A.choose(by[per], want)
    doc = P.fetch_doc(r["rcept_no"])
    if not doc:
        WHY = "원문을 못 받음"
        return None
    tabs = list(re.finditer(r"<TABLE[^>]*>(.*?)</TABLE>", doc, re.S | re.I))
    rowsets = [P.rows_of(m.group(1)) for m in tabs]
    for i, rows in enumerate(rowsets):
        rev = A.pick2(rows, P.REV, False)
        if not rev:
            continue
        grab = rows + [x for nxt in rowsets[i + 1:i + 3] for x in nxt]      # 표가 둘로 나뉜 경우
        op, ni = A.pick2(grab, P.OP, True), A.pick2(grab, P.NI, True)
        if not op or not ni:
            continue
        cogs, gross = A.pick2(rows, COGS, True), A.pick2(rows, GROSS, True)
        sga, tax = A.pick2(grab, SGA, True), A.pick2(grab, TAX, False)
        before = doc[max(0, tabs[i].start() - 1500):tabs[i].start()]
        u = P.unit_of(before + doc[tabs[i].start():tabs[i].start() + 400])
        v = lambda x: None if not x or x[1] is None else x[1] * u      # noqa: E731
        d = {"rev": v(rev), "cogs": v(cogs), "gross": v(gross), "sga": v(sga), "op": v(op), "tax": v(tax), "ni": v(ni)}
        # 순이익 줄에 금액이 하나뿐이면(당기 칸이 비거나 못 읽어 전기 숫자를 집는 일) 세전이익 − 법인세로 — 둘 다 당기·전기 두 칸이 있을 때만
        # 순이익이 '세전이익 − 법인세'와 안 맞으면(다른 줄·전기 칸을 집은 것) 같은 표의 세전이익 − 법인세로
        pt = A.pick2(grab, PRETAX, True)
        if pt and pt[1] is not None and tax and tax[1] is not None and d["ni"] is not None and d["rev"]:
            calc = v(pt) - v(tax)
            if abs(calc - d["ni"]) > abs(d["rev"]) * 0.002:
                d["ni"], d["ni_from"] = calc, "세전이익-법인세"
        if d["cogs"] is not None and d["cogs"] < 0:
            d["cogs"] = -d["cogs"]
        if d["sga"] is not None and d["sga"] < 0:
            d["sga"] = -d["sga"]
        # 매출원가가 0·빈칸인데 매출총이익이 따로 있으면(또는 셋이 안 맞으면) 매출총이익 쪽을 믿는다 — 매출총이익 - 판관비 = 영업이익으로 확인
        if d["gross"] is not None and d["rev"] and d["sga"] is not None and abs(d["gross"] - d["sga"] - d["op"]) <= abs(d["rev"]) * 0.01 \
                and abs(d["rev"] - (d["cogs"] or 0) - d["gross"]) > abs(d["rev"]) * 0.01:
            d["cogs"] = d["rev"] - d["gross"]
        if d["gross"] is None and d["cogs"] is not None:
            d["gross"] = d["rev"] - d["cogs"]
        if d["cogs"] is None and d["gross"] is not None:
            d["cogs"] = d["rev"] - d["gross"]
        if not d["rev"] or d["rev"] <= 0:
            continue
        # 주석에서 매출 구분 · 판관비(또는 영업비용) 세부 — 합계가 손익계산서 숫자와 맞는 표만 쓴다
        tables = _tables(doc)
        gross = d["gross"] if d["gross"] is not None else d["rev"]
        opex = gross - d["op"]
        REVH = re.compile(r"^(매출액|영업수익|매출|수익\(매출액\))$")
        rv = _first_block(grab, tables, REVH, re.compile(r"^(매출원가|영업비용|매출총이익|영업원가)"), u, d["rev"]) or \
            _breakdown(tables, d["rev"], re.compile(r"^(매출액|영업수익|수익|매출)(합계)?$"), REV_KEEP, REV_DROP)
        d["segs"] = _segments([x for x in rv if not REV_DROP.search(x[0])], d["rev"])
        if not d["segs"]:
            d["segs"] = _segments(_seg_note(tables, d["rev"]), d["rev"])
        if not d["segs"]:
            d["segs"] = _segments(_seg_sections(tables, d["rev"]), d["rev"])
        if not d["segs"]:
            d["segs"] = _segments(_seg_cols(tables, d["rev"]), d["rev"])
        if seg_bad(d["segs"]):
            d["segs"] = []                            # 합만 우연히 매출과 맞은 재무상태표·투자 표 (두나무: 종속기업투자주식 + 관계기업투자주식)
        ref = d["sga"] if d["sga"] else opex
        det = _first_block(grab, tables, re.compile(r"^(판매비와관리비|판매비와일반관리비|판매관리비|영업비용)$"), re.compile(r"^(영업이익|영업손실|영업손익|영업이익\(손실\)|영업손실\(이익\))"), u, ref) or \
            (_breakdown(tables, ref, re.compile(r"^(판매비와관리비|판매비와일반관리비|영업비용)(합계)?$"), SGA_KEEP, SGA_DROP, min_rows=4) if ref and ref > 0 else [])
        # 특수관계자 거래 표처럼 합만 우연히 맞는 표(이름이 회사·관계자)는 버린다 — 비용 계정 같은 이름이 60% 이상이어야
        if det and sum(x for n, x in det if SGA_OK.search(n)) < sum(x for _, x in det) * 0.6:
            det = []
        # 환입 등 음수 항목을 뺀 합을 실제 판관비에 비례 배분하면 개별 비용이 왜곡된다.
        if not _audit_costs_match(det, ref):
            det = []
        d["items"] = _group(det, ref, "기타 판관비" if d["cogs"] is not None else "기타 영업비용")
        y, m = per
        end = date(y, m, calendar.monthrange(y, m)[1])
        py, pm = (y - 1, m)
        start = date(py, pm, calendar.monthrange(py, pm)[1]) + timedelta(days=1)    # 1년 전 결산일 다음 날
        d["start"], d["end"] = start.isoformat(), end.isoformat()
        d["period"] = "'%s년" % str(y)[2:]
        d["report"] = r["report_nm"]
        d["src"] = r["rcept_no"]
        return d
    WHY = "손익 표를 못 읽음"
    return None
