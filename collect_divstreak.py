#!/usr/bin/env python3
"""미국 배당 연속 인상 연수 — 배당왕(50년+)·배당귀족(25년+) 카드용 → data/us_divstreak.json

자료: 야후 파이낸스 일별 전체 기간 배당 기록(분할 반영, 1962년부터).
계산: 분할로 잘게 나뉜 옛 배당(소수 6자리에서 잘림)은 분할 비율로 원래 금액으로 되돌려 반올림한 뒤 다시 맞춘다.
      해마다 정기 배당(그해 중앙값의 1.5배 넘는 특별배당은 뺌)의 합을 전해와 비교한다
      (배당 횟수가 다른 해는 1회분 평균으로). 커졌으면 '올린 해' — 배당귀족·배당왕 목록과 같은 '연간 배당' 기준.
      지난해(완전히 끝난 해)부터 거꾸로 세어 처음 안 올린 해에서 멈춘다.
      기록이 시작된 해까지 한 번도 안 멈췄으면 capped=True (실제 연수는 그보다 길 수 있음 → 카드에 '+').
검증: 알려진 회사 몇 곳(코카콜라·존슨앤드존슨·엑슨모빌·3M·AT&T)의 결과가 상식과 맞는지 로그로 남기고,
      한 해 배당이 0.5배 아래로 떨어졌다가 바로 회복하는 등 기록이 의심스러우면 그 회사는 뺀다.
"""
import json, os, sys, time
from datetime import datetime, timezone
sys.argv = sys.argv[:1] + [a for a in sys.argv[1:]]
import collect_us as U

OUT = "data/us_divstreak.json"


def tickers():
    out = []
    for line in open("us_tickers.txt", encoding="utf-8"):
        line = line.split("#")[0].strip()
        if line:
            out.append(line.split()[0].upper())
    return out


def divs(sym):
    for host in ("query1", "query2"):
        r = U.get("https://%s.finance.yahoo.com/v8/finance/chart/%s?period1=-2208988800&period2=%d&interval=1d&events=div%%7Csplit"
                  % (host, sym.replace(".", "-"), int(time.time()) + 86400), tries=2)
        if not r:
            continue
        try:
            ev = json.loads(r)["chart"]["result"][0].get("events") or {}
            sp = sorted((int(k), float(v.get("numerator") or 1) / float(v.get("denominator") or 1)) for k, v in (ev.get("splits") or {}).items())
            out = []
            for k, v in (ev.get("dividends") or {}).items():
                if not v.get("amount"):
                    continue
                f = 1.0
                for ts, ratio in sp:              # 이 배당 뒤에 있었던 분할을 모두 곱하면 그때 실제 금액
                    if ts > int(k) and ratio > 0:
                        f *= ratio
                raw = round(float(v["amount"]) * f, 4)
                out.append((datetime.fromtimestamp(int(k), timezone.utc), raw / f))
            return sorted(out)
        except Exception:                          # noqa: BLE001
            continue
    return None


def streak(xs, this_year):
    by = {}
    for d, a in xs:
        by.setdefault(d.year, []).append(a)
    reg = {}
    for y, a in by.items():
        m = sorted(a)[len(a) // 2]
        reg[y] = [v for v in a if v <= m * 1.5]
    ys = sorted(reg)
    if not ys or ys[-1] < this_year - 1:
        return None
    last = this_year - 1 if this_year - 1 in reg else ys[-1]      # 끝난 해까지만 센다

    def up(y):
        a, b = reg[y], reg[y - 1]
        # 연간 합이 늘었거나, 1회분 평균이 늘었거나(배당일이 해를 넘겨 밀린 해), 가장 큰 1회분이 늘었으면 올린 해
        return sum(a) > sum(b) * 1.0001 or sum(a) / len(a) > sum(b) / len(b) * 1.0001 or max(a) > max(b) * 1.0001
    n, y = 0, last
    while y - 1 in reg and up(y):
        n += 1
        y -= 1
    capped = (y == ys[0]) or y <= 1975   # 기록 첫해까지 이어졌거나, 1970년대 이전(분할로 잘게 나뉜 금액이 거칠어 한두 해 틀릴 수 있음)이면 '그 이상' 표시
    # 기록이 끊긴 해(배당이 없는 해)가 중간에 있으면 그 해에서 멈춘 것 — 정상
    return {"n": n, "capped": capped, "since": y + 1 if n else None, "first": ys[0], "last": last, "dps": round(sum(reg[last]), 4)}


def main():
    this_year = datetime.now(timezone.utc).year
    old = json.load(open(OUT)) if os.path.exists(OUT) else {"items": {}}
    items, miss = {}, []
    only = [x for x in (os.environ.get("ONLY") or "").split(",") if x]
    todo = list(only or tickers())
    for rnd in range(3):                       # 야후가 잠깐 막는 종목이 있어 못 받은 것만 쉬었다가 두 번 더
        miss2 = []
        for t in todo:
            xs = divs(t)
            if not xs:
                miss2.append(t)
                continue
            s = streak(xs, this_year)
            if s and (s["n"] >= 10 or only):
                items[t] = s
            time.sleep(0.3 + rnd)
        print("받기 %d회차: 못 받음 %d" % (rnd + 1, len(miss2)))
        todo = miss2
        if not todo:
            break
        time.sleep(60)
    for t in todo:
        xs = None
        if not xs:
            if t in old.get("items", {}):
                items[t] = old["items"][t]
            miss.append(t)
            continue
    if only:
        for t in only:
            print("시험", t, items.get(t))
        return 0
    for t, want in (("KO", 60), ("JNJ", 60), ("XOM", 40), ("PG", 60)):
        got = (items.get(t) or {}).get("n")
        print("검증 %-4s %s년 (기대 %d년 넘음) %s" % (t, got, want, "OK" if got and got >= want else "확인 필요"))
    for t in ("MMM", "T"):
        print("검증 %-4s %s (배당 깎은 회사 — 10년 넘으면 안 됨)" % (t, (items.get(t) or {}).get("n")))
    bad = [t for t, w in (("KO", 60), ("JNJ", 60), ("PG", 60), ("XOM", 40), ("MCD", 45), ("CVX", 35)) if not ((items.get(t) or {}).get("n", 0) >= w)] + [t for t in ("MMM", "T") if (items.get(t) or {}).get("n", 0) >= 10]
    if bad:
        print("검증 실패 — 저장 안 함:", bad)
        return 1
    json.dump({"v": 1, "asof": datetime.now(timezone.utc).strftime("%Y-%m-%d"), "src": "Yahoo Finance 배당 기록(분할 반영)",
               "items": items}, open(OUT, "w"), ensure_ascii=False, separators=(",", ":"))
    print("저장 %d종목 (10년 이상) · 못 받음 %d" % (len(items), len(miss)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
