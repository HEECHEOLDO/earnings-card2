#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""시총 순위 탭(rank.html)용 — 해마다 연말 시가총액 순위를 모은다.

  python3 collect_rank.py            빠진 연도 채우기 + '현재' 갱신
  python3 collect_rank.py --force    연말 자료도 전부 다시 받기
  python3 collect_rank.py --show     받아 둔 것 보기 (호출 0회)

출처: 공공데이터포털 '금융위원회_주식시세정보' (2020년 말부터, 날짜 하나에 전 종목 시가총액)
키:   환경변수 DATA_GO_KEY (GitHub 비밀값) 또는 datago_key.txt — Encoding·Decoding 키 다 된다.
결과: data/rank.json
  cols  { "2020": {...}, "2021": {...}, ..., "now": {...} }
        각 칸: date(그 해 마지막 거래일), kospi·kosdaq·all = [[코드, 이름, 시총(억)], ...] 상위 30
연말 자료는 한 번 받으면 다시 받지 않는다(바뀌지 않으니까). 매일은 '현재' 한 칸만 받는다.
1월이 되면 지난해 연말이 저절로 한 칸 늘어난다.
2010~2019(KRX)·1990년대(CSV)는 나중에 같은 파일에 칸을 더한다 (src 로 구분).
"""
import json
import os
import re
import sys
import time
import urllib.parse
from datetime import date, datetime, timedelta, timezone

from krx_close import stock_rows

KST = timezone(timedelta(hours=9))
OUT = os.path.join("data", "rank.json")
START = 2020            # 공공데이터포털 자료가 있는 첫 해
TOP = 50                # 칸마다 몇 위까지 적을지 (시가총액 탭 과거 연도 TOP 50 까지)
# 시가총액 탭과 같은 기준 — 우선주·스팩은 뺀다
BAD = re.compile(r"(우|우B|\d우[BC]?|우\(전환\)|스팩\d*호?|MF)$|기업인수목적|우선$|\(\d?우[A-C]?\)|\d신$|뮤추얼")


def ordinary(code):
    """보통주만 — 우선주·신주는 코드 끝자리가 0이 아니다 (005935 삼성전자우, 005931 삼성전자1신)"""
    return code[-1:] == "0"


def tidy(name):
    """'데 이 콤' · '유    공' 처럼 글자마다 띄운 옛 이름을 붙인다"""
    t = name.split()
    return "".join(t) if len(t) > 1 and all(len(x) == 1 for x in t) else " ".join(t)
CALLS = [0]


def log(*a):
    print(*a, flush=True)


def get_key():
    k = os.environ.get("DATA_GO_KEY", "").strip()
    if not k and os.path.exists("datago_key.txt"):
        k = open("datago_key.txt", encoding="utf-8").read().strip()
    if not k:
        sys.exit("!! 공공데이터포털 키가 없습니다 (DATA_GO_KEY 또는 datago_key.txt)")
    return urllib.parse.unquote(k)


def day_rows(key, d):
    """그날 전 종목 [(코드, 이름, 시장, 시총원)] — 장이 안 열린 날이면 []"""
    rows = stock_rows(key, d, CALLS)
    if not rows:
        return []
    out = []
    try:
        for code, row in rows.items():
            cap = int(str(row["mrktTotAmt"]))
            name, market = row["itmsNm"], row["mrktCtg"]
            if not isinstance(name, str) or not name.strip() or not isinstance(market, str) or cap < 0:
                raise ValueError
            out.append((code, name, market, cap))
    except (KeyError, ValueError, TypeError):
        raise RuntimeError("주식시세 종목·시장·시가총액 형식 확인 필요") from None
    # HTTP 성공이라도 한 시장이 사라진 응답으로 기존 순위를 바꾸지 않는다.
    ranked = column(d, out)
    if len(rows) < 1500 or min(len(ranked["kospi"]), len(ranked["kosdaq"])) < TOP:
        raise RuntimeError("시가총액 순위 종목 부족")
    return out


def last_trading(key, d, back=10):
    """d 부터 거꾸로, 자료가 있는 첫 날"""
    for _ in range(back):
        rows = day_rows(key, d)
        if rows:
            return d, rows
        d -= timedelta(days=1)
        time.sleep(0.3)
    return None, []


def column(d, rows):
    keep = [(c, tidy(n), m, cap) for c, n, m, cap in rows
            if m in ("KOSPI", "KOSDAQ") and cap > 0 and ordinary(c) and not BAD.search(n)]

    def top(ms):
        rs = sorted((r for r in keep if r[2] in ms), key=lambda r: -r[3])[:TOP]
        return [[c, n, round(cap / 1e8)] for c, n, _, cap in rs]
    return {"date": d.isoformat(), "src": "datago",
            "kospi": top(("KOSPI",)), "kosdaq": top(("KOSDAQ",)), "all": top(("KOSPI", "KOSDAQ"))}


def ready_current(data, target):
    """같은 날짜의 금융위 국내 두 시장과 통합 순위가 모두 온전한 경우에만 재사용한다."""
    now = data["cols"].get("now")
    if (not isinstance(now, dict) or now.get("date") != target.isoformat()
            or now.get("src") != "datago" or data.get("unit") != "억원" or data.get("top") != TOP):
        return False
    combined = {}
    for market in ("kospi", "kosdaq", "all"):
        rows = now.get(market)
        if not isinstance(rows, list) or len(rows) != TOP:
            return False
        previous, seen = None, set()
        for row in rows:
            if not isinstance(row, list) or len(row) != 3:
                return False
            code, name, cap = row
            if (not isinstance(code, str) or not re.fullmatch(r"[0-9][A-Z0-9]{4}0", code)
                    or code in seen or not isinstance(name, str) or not name.strip()
                    or type(cap) is not int or cap <= 0 or (previous is not None and cap > previous)):
                return False
            seen.add(code)
            previous = cap
            if market == "all":
                if combined.get(code) != row:
                    return False
            elif code in combined:
                return False
            else:
                combined[code] = row
    # 억원 단위 반올림으로 동률일 때 순서가 달라도 허용한다.
    return [r[2] for r in now["all"]] == sorted((r[2] for r in combined.values()), reverse=True)[:TOP]


def show(j):
    log("받은 날 %s · 칸 %d개" % (j.get("updated"), len(j.get("cols", {}))))
    for k in sorted(j.get("cols", {}), key=lambda k: (k == "now", k)):
        c = j["cols"][k]
        log("  %-5s %s  코스피 1~3위: %s" % (k, c["date"], " · ".join(r[1] for r in c["kospi"][:3])))


def main():
    try:
        with open(OUT, encoding="utf-8") as stream:
            j = json.load(stream)
    except FileNotFoundError:
        j = {"cols": {}}
    if "--show" in sys.argv:
        return show(j)
    force = "--force" in sys.argv
    cols = j.setdefault("cols", {})
    today = datetime.now(KST).date()

    target = today - timedelta(days=1)
    while target.weekday() >= 5:
        target -= timedelta(days=1)
    # 지킴이가 먼저 게시한 뒤 지연된 정기 작업이 같은 자료를 다시 받는 경우.
    # 명시적 실행과 --force는 정정 확인을 위해 그대로 허용한다.
    reuse = not force and os.getenv("GITHUB_EVENT_NAME") == "schedule" and ready_current(j, target)
    key = None
    changed = False
    for y in range(START, today.year):         # 지난 해들의 연말
        if str(y) in cols and not force:
            continue
        try:
            key = key or get_key()
            d, rows = last_trading(key, date(y, 12, 31))
        except RuntimeError as e:
            log("::warning::%d 연말 자료를 이번엔 못 받았습니다 — 다음에 다시 (%s)" % (y, e))
            continue
        if not rows:
            log("  ! %d 연말 자료를 못 찾았습니다" % y)
            continue
        annual = cols.setdefault(str(y), {})
        fresh = column(d, rows)
        if any(annual.get(k) != v for k, v in fresh.items()):
            annual.update(fresh)
            changed = True
        log("  %d  %s  코스피 1위 %s" % (y, d, cols[str(y)]["kospi"][0][1]))

    if reuse:
        log("국내 순위 %s 확인 · 현재 요청만 생략" % target)
    else:
        # 현재 — 공공데이터포털은 하루 늦게 올라온다. 어제부터 거꾸로 찾는다.
        try:
            d, rows = last_trading(key or get_key(), target)
        except RuntimeError as e:
            log("::warning::공공데이터포털이 응답하지 않아 오늘은 건너뜁니다 — '현재'는 지난 자료 그대로 (%s)" % e)
            d, rows = None, []
        if rows and d.isoformat() < ((cols.get("now") or {}).get("date") or ""):
            log("::warning::현재 순위보다 오래된 응답 — 기존 자료 유지")
            rows = []
        if rows:
            # 같은 파일에 미국 순위·환율도 있으므로 국내 칸만 갱신한다.
            current = cols.setdefault("now", {})
            fresh = column(d, rows)
            if any(current.get(k) != v for k, v in fresh.items()):
                current.update(fresh)
                changed = True
            log("  현재 %s  코스피 1위 %s" % (d, cols["now"]["kospi"][0][1]))
        else:
            log("  ! 최근 자료를 못 찾아 '현재'는 그대로 둡니다")
            if not changed:
                log("::error::국내 순위 수신 실패 · 기존 기준일 유지")
                return 1
    if not changed:
        log("국내 순위 변경 없음 · 같은 기준일과 값 확인")
        return 0
    j.update({"updated": today.isoformat(), "unit": "억원",
              "source": "공공데이터포털 금융위원회_주식시세정보", "top": TOP})
    os.makedirs(os.path.dirname(OUT) or ".", exist_ok=True)
    with open(OUT + ".tmp", "w", encoding="utf-8") as f:
        json.dump(j, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(OUT + ".tmp", OUT)
    log("저장 %s · 칸 %d개 · 호출 %d회" % (OUT, len(cols), CALLS[0]))


if __name__ == "__main__":
    sys.exit(main())
