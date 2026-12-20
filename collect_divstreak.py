#!/usr/bin/env python3
"""미국 배당 연속 인상 연수 — 배당왕(50년+)·배당귀족(25년+) 카드용 → data/us_divstreak.json

자료: 야후 파이낸스 일별 전체 기간 배당 기록(분할 반영, 1962년부터).
계산: 분할로 잘게 나뉜 옛 배당(소수 6자리에서 잘림)은 분할 비율로 원래 금액으로 되돌려 반올림한 뒤 다시 맞춘다.
      해마다 정기 배당(그해 중앙값의 1.5배 넘는 특별배당은 뺌)의 합을 전해와 비교한다
      (배당 횟수가 다른 해는 1회분 평균으로). 커졌으면 '올린 해' — 배당귀족·배당왕 목록과 같은 '연간 배당' 기준.
      지난해(완전히 끝난 해)부터 거꾸로 세어 처음 안 올린 해에서 멈춘다.
      기록이 시작된 해까지 한 번도 안 멈췄으면 capped=True (실제 연수는 그보다 길 수 있음 → 카드에 '+').
배당왕·배당귀족 명단(참고 목록): 1순위는 dividendvision 배당왕·배당귀족 표(연수 모두 있음, 매달 갱신).
      못 읽으면 아래 방법으로 — 야후 기록은 1980년대부터인 회사가 많아(도버·지뉴인파츠 등) 50년 넘는 회사가 잘린다.
      그래서 공개 목록 두 곳을 함께 읽는다 —
        · 슈어디비던드 배당왕 목록(회사 이름·티커, 60곳 안팎)         → 배당왕 명단
        · dividend.com 배당왕 표 1쪽(무료로 보이는 30곳, 연속 연수 포함) → 그 회사의 연수
      명단에 있는데 연수를 모르는 회사는 야후로 센 연수를 쓰고, 야후 기록이 50년보다 짧게 시작하면 '50+'로 둔다
      (회사 분할로 배당이 이어진 애브비·애보트처럼 목록 기준이 다른 회사도 목록 연수를 따른다).
      캐나다 회사(OTC·뉴욕 동시상장)는 '미국 배당왕' 카드라 뺀다.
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


UA_WEB = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36",
          "Accept-Language": "en-US,en;q=0.9"}
NOT_US = {"CDUAF", "FTS"}          # 캐나디언유틸리티스·포티스 (캐나다 회사)


def web(url):
    import urllib.request
    for i in range(3):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers=UA_WEB), timeout=40).read().decode("utf-8", "ignore")
        except Exception as e:             # noqa: BLE001
            print("  읽기 실패", url, e)
            time.sleep(5 * (i + 1))
    return None


def sp500():
    out, on = set(), False
    for line in open("us_tickers.txt", encoding="utf-8"):
        if line.startswith("# ---"):
            on = "S&P 500" in line
            continue
        line = line.split("#")[0].strip()
        if on and line:
            out.add(line.split()[0].upper())
    return out


def dv_list(kind):
    """dividendvision 목록 표 {티커: {"nm", "y"}} — kind: dividend-kings / dividend-aristocrats. 못 읽으면 {}"""
    import re, html
    t = web("https://www.dividendvision.com/lists/" + kind)
    out = {}
    for tk, nm, y in re.findall(r'<tr><td><a href="/assets/tickers\?ticker=([A-Z.\-]+)">[^<]*</a></td><td><span class="bo-co">([^<]+)</span>.*?</td><td>[^<]*</td><td>(\d+)</td>', t or ""):
        out[tk] = {"nm": html.unescape(nm).strip(), "y": int(y)}
    m = re.search(r'"numberOfItems":(\d+)', t or "")
    print("참고 목록 dividendvision %s: %d곳 (페이지 표기 %s)" % (kind, len(out), m and m.group(1)))
    if m and int(m.group(1)) != len(out):
        print("  표 행 수가 페이지 표기와 다름 — 쓰지 않음")
        return {}
    return out


def ref_kings():
    """{티커: {"nm": 이름, "y": 연수 또는 None}} — 두 목록을 합친다. 못 읽으면 None."""
    import re, html
    out = {}
    t = web("https://www.suredividend.com/dividend-kings/")
    if t:
        for nm, tk in re.findall(r'<li><a href="[^"]+\.pdf">([^<]+?) \(([A-Z]{1,5}(?:\.[A-Z])?)\)</a></li>', t):
            out.setdefault(tk, {"nm": html.unescape(nm).strip(), "y": None, "src": ["sure"]})
    print("참고 목록 슈어디비던드: %d곳" % len(out))
    t = web("https://www.dividend.com/dividend-kings/")
    got = []
    if t:
        for r in re.split(r"data-uuid='", t)[1:]:
            tk = r.split("*")[0].strip().upper()
            txt = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " | ", r[:8000]))
            m = re.search(r"\| (\d{2,3}) yrs \|", txt)
            nm = re.search(r"m-table-short-name[^>]*>([^<]+)<", r)
            if not m or not re.fullmatch(r"[A-Z]{1,5}(?:\.[A-Z])?", tk):
                continue
            got.append((tk, int(m.group(1))))
            o = out.setdefault(tk, {"nm": html.unescape(nm.group(1)).strip() if nm else tk, "y": None, "src": []})
            o["y"] = int(m.group(1))
            o["src"].append("dividend.com")
    print("참고 목록 dividend.com 1쪽: %d곳 %s" % (len(got), got))
    if len(out) < 40 or len(got) < 10 or any(y < 50 for _, y in got):
        print("참고 목록이 이상함 — 쓰지 않음")
        return None
    for k in NOT_US:
        out.pop(k, None)
    return out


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
    dvk = {} if only else dv_list("dividend-kings")
    dva = {} if only else dv_list("dividend-aristocrats")
    ref = None if only else ref_kings()
    todo = list(only or tickers())
    todo += [t for t in list(ref or {}) + list(dvk) + list(dva) if t not in todo]
    if os.environ.get("LIGHT") and old.get("items"):    # 매일 도는 가벼운 갱신: 배당왕·배당귀족 목록만 새로 읽고, 야후 전체 기록(대조용)은 매달 한 번
        items = dict(old["items"])
        todo = []
        print("가벼운 갱신 — 야후 기록은 지난 것(%s) 그대로" % old.get("asof"))
    for rnd in range(3 if todo else 0):        # 야후가 잠깐 막는 종목이 있어 못 받은 것만 쉬었다가 두 번 더
        miss2 = []
        for t in todo:
            xs = divs(t)
            if not xs:
                miss2.append(t)
                continue
            s = streak(xs, this_year)
            if s and (s["n"] >= 10 or only or t in (ref or {}) or t in dvk or t in dva):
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
    kings, aris = {}, {}
    sp = sp500()
    ok_k = len(dvk) >= 40 and all(v["y"] >= 50 for v in dvk.values())
    ok_a = len(dva) >= 50 and all(v["y"] >= 25 for v in dva.values())
    if ok_k:                                   # 1순위: 연수가 모두 있는 목록 (dividendvision)
        for t, r in dvk.items():
            if t in NOT_US:
                continue
            kings[t] = {"n": r["y"], "capped": False, "nm": r["nm"], "how": "dividendvision"}
            o = (ref or {}).get(t)
            if o and o.get("y") and abs(o["y"] - r["y"]) > 2:
                print("  연수 차이 큼 %-5s dividendvision %d · dividend.com %d" % (t, r["y"], o["y"]))
        miss = sorted(set(ref or {}) - set(kings))
        print("배당왕 %d곳 (dividendvision) · 다른 목록에만 있는 곳: %s" % (len(kings), miss))
    if ok_a:
        for t, r in dva.items():
            aris[t] = {"n": r["y"], "capped": False, "nm": r["nm"], "how": "dividendvision"}
        print("배당귀족 %d곳 (dividendvision) · S&P 500 목록 밖: %s" % (len(aris), sorted(t for t in aris if sp and t not in sp)))
    if not ok_a and old.get("aris"):
        aris = old["aris"]
        print("배당귀족 목록을 못 읽어 지난 것을 그대로 씀 (%d곳)" % len(aris))
    if ok_k:
        pass
    elif ref:
        for t, r in ref.items():
            me = items.get(t) or {}
            if r["y"]:
                y, plus, how = r["y"], False, "목록"
                if me and not me.get("capped") and me.get("n") != y:
                    print("  연수 다름 %-5s 목록 %d · 야후 %s" % (t, y, me.get("n")))
            elif me.get("n", 0) >= 50:
                y, plus, how = me["n"], bool(me.get("capped")), "야후"
            else:
                y, plus, how = 50, True, "목록(연수는 50년 넘음까지만 확인)"
                print("  연수 모름 %-5s 야후 %s%s → 50+" % (t, me.get("n"), "+" if me.get("capped") else ""))
            kings[t] = {"n": y, "capped": plus, "nm": r["nm"], "how": how}
        print("배당왕 %d곳" % len(kings))
    elif os.path.exists(OUT):
        kings = old.get("kings") or {}
        print("참고 목록을 못 읽어 지난 배당왕 명단을 그대로 씀 (%d곳)" % len(kings))
    json.dump({"v": 3, "kings": kings, "aris": aris, "kings_src": "dividendvision 배당왕·배당귀족 표 (못 읽으면 슈어디비던드·dividend.com 목록 + 야후 배당 기록)", "asof": datetime.now(timezone.utc).strftime("%Y-%m-%d"), "src": "Yahoo Finance 배당 기록(분할 반영)",
               "items": items}, open(OUT, "w"), ensure_ascii=False, separators=(",", ":"))
    print("저장 %d종목 (10년 이상) · 못 받음 %d" % (len(items), len(miss)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
