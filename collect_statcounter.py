#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""StatCounter Global Stats 월별 점유율 -> data/statcounter/{지표}_{지역}.json

StatCounter 자료는 CC BY-SA 3.0 — 카드에 'StatCounter' 출처(링크)를 밝혀야 한다.
점유율 = StatCounter 를 단 웹사이트들의 방문(페이지뷰) 비중 · 이용자 수나 매출이 아니다.

받는 것 (지역: 세계 ww · 한국 KR · 미국 US):
  search_engine 검색 · ai_chatbot AI 챗봇 · vendor 휴대폰 제조사 · mobile_os 모바일 OS
  browser 브라우저 · social_media 소셜 · platform 모바일/데스크톱/태블릿
"""
import csv
import io
import json
import os
import sys
import time
import urllib.parse
import urllib.request
from datetime import date

OUT = os.path.join("data", "statcounter")
UA = "Mozilla/5.0 (fincard personal project; heecheoldo@gmail.com)"
REG = {"ww": ("Worldwide", "ww"), "KR": ("South Korea", "KR"), "US": ("United States Of America", "US")}
# (파일 키, statType_hidden, statType 이름, device_hidden, device 이름)
ALL_DEV = ("desktop+mobile+tablet+console", "Desktop & Mobile & Tablet & Console")
STATS = [
    ("search", "search_engine", "Search Engine", ) + ALL_DEV,
    ("ai", "ai_chatbot", "AI Chatbot", ) + ALL_DEV,
    ("vendor", "vendor", "Device Vendor", "mobile", "Mobile"),
    ("mobileos", "os", "Operating System", "mobile", "Mobile"),
    ("browser", "browser", "Browser", ) + ALL_DEV,
    ("social", "social_media", "Social Media", ) + ALL_DEV,
    ("platform", "comparison", "Desktop vs Mobile vs Tablet vs Console", "desktop+mobile+tablet+console", "Desktop & Mobile & Tablet & Console"),
]


def url(st, reg, frm, to):
    _, hid, name, dh, dn = st
    q = {"device": dn, "device_hidden": dh, "multi-device": "true", "statType_hidden": hid, "region_hidden": REG[reg][1],
         "granularity": "monthly", "statType": name, "region": REG[reg][0], "fromInt": frm, "toInt": to,
         "fromMonthYear": frm[:4] + "-" + frm[4:], "toMonthYear": to[:4] + "-" + to[4:], "csv": "1"}
    return "https://gs.statcounter.com/chart.php?" + urllib.parse.urlencode(q)


def get(u):
    req = urllib.request.Request(u, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read().decode("utf-8", "replace")


def parse(text):
    rows = list(csv.reader(io.StringIO(text)))
    if len(rows) < 3 or rows[0][0].lower() != "date":
        return None
    names = rows[0][1:]
    ser = {n: [] for n in names}
    months = []
    body = sorted((r for r in rows[1:] if r and len(r) >= 2 and r[0][:7]), key=lambda r: r[0][:7])   # 달 순서 (AI 챗봇은 거꾸로 온다)
    if not body:
        return None
    for r in body:
        months.append(r[0][:7])
        for n, v in zip(names, r[1:]):
            try:
                ser[n].append(round(float(v), 2))
            except ValueError:
                ser[n].append(None)
    return months, ser


def main():
    today = date.today()
    last = date(today.year, today.month, 1)
    y, m = (last.year, last.month - 1) if last.month > 1 else (last.year - 1, 12)
    to = "%d%02d" % (y, m)                     # 지난달까지 (이번 달은 아직 덜 찼다)
    frm = "%d01" % (y - 10)
    os.makedirs(OUT, exist_ok=True)
    try:                                       # 이번에 못 받은 항목은 예전 기록을 그대로 둔다
        old = json.load(open(os.path.join(OUT, "index.json"), encoding="utf-8")).get("items", {})
    except Exception:                          # noqa: BLE001
        old = {}
    idx = {"updated": today.isoformat(), "to": to[:4] + "-" + to[4:], "src": "StatCounter Global Stats (CC BY-SA 3.0)",
           "link": "https://gs.statcounter.com/", "items": dict(old)}
    for st in STATS:
        for reg in REG:
            key = "%s_%s" % (st[0], reg)
            try:
                t = get(url(st, reg, frm, to))
            except Exception as e:                # noqa: BLE001
                print("  !", key, e)
                continue
            p = parse(t)
            if p and not any(v for vs in p[1].values() for v in vs if v):
                p = None
            if not p:
                print("  ! %s 표 아님: %s" % (key, t[:120].replace("\n", " ")))
                continue
            months, ser = p
            last_v = {n: v[-1] for n, v in ser.items() if v and v[-1] is not None}
            top = sorted(last_v, key=lambda n: -last_v[n])[:6]
            print("  %s %s~%s %d개 · 최근 %s" % (key, months[0], months[-1], len(ser), ", ".join("%s %.1f" % (n, last_v[n]) for n in top)))
            json.dump({"key": key, "stat": st[0], "region": reg, "months": months, "series": ser,
                       "src": idx["src"], "link": idx["link"]},
                      open(os.path.join(OUT, key + ".json"), "w", encoding="utf-8"), ensure_ascii=False)
            idx["items"][key] = {"from": months[0], "to": months[-1], "n": len(ser)}
            time.sleep(1.5)
    json.dump(idx, open(os.path.join(OUT, "index.json"), "w", encoding="utf-8"), ensure_ascii=False)
    got = sum(1 for k, v in idx["items"].items() if v.get("to") == idx["to"])
    print("끝:", got, "/", len(STATS) * len(REG), "최신")
    return 0 if got else 1                     # 하나도 못 받으면 실패로 알린다


if __name__ == "__main__":
    sys.exit(main())
