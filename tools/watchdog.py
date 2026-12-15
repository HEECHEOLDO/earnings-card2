"""수집 지킴이 — 깃허브 예약 실행이 빠져 자료가 멈췄으면, 다시 돌려야 할 워크플로 파일 이름을 한 줄씩 출력한다.
(2026-12-15: 미국 시가총액 예약이 12-12 뒤로 한 번도 안 돌아 카드가 12월 11일에 멈춰 있었다)
워크플로에서: for w in $(python3 tools/watchdog.py); do gh workflow run "$w"; done
"""
import json
from datetime import datetime, timedelta, timezone

KST = timezone(timedelta(hours=9))
NOW = datetime.now(KST)


def jl(p):
    try:
        return json.load(open(p, encoding="utf-8"))
    except Exception:                       # noqa: BLE001
        return {}


def last_weekday(d):
    while d.weekday() >= 5:
        d -= timedelta(days=1)
    return d


def day(s):
    try:
        return datetime.strptime(str(s)[:10], "%Y-%m-%d").date()
    except Exception:                       # noqa: BLE001
        return None


out = []
# 미국 시가총액 — 미국 장은 한국 시각 아침 6시쯤 끝난다. 08시가 지나면 '어제(한국 날짜)'까지의 마지막 평일 종가가 있어야 한다.
us_due = last_weekday((NOW - timedelta(hours=8)).date() - timedelta(days=1))
us = day(jl("data/mcap_us.json").get("asof"))
if us is None or us < us_due:
    out.append(("collect_us_mcap.yml", "미국 시총 %s < %s" % (us, us_due)))
# 국내 시가총액 — 장 마감 뒤(18시) 오늘 평일 종가
kr_due = last_weekday((NOW - timedelta(hours=18)).date())
kr = day(jl("data/mcap.json").get("asof"))
if kr is None or kr < kr_due:
    out.append(("collect_mcap.yml", "국내 시총 %s < %s" % (kr, kr_due)))

import sys
for w, why in out:
    print(w)
    print("  다시 돌림:", why, file=sys.stderr)
