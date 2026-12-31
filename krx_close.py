#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""국내 '정규장(KRX) 종가' 바로잡기  (2026-11)

왜: 2025년 3월 넥스트레이드(NXT)가 열린 뒤 네이버 일별 시세의 종가는 저녁 8시 애프터마켓까지 포함한
    '마지막 체결가'다. 사람들이 아는 종가(증권사 앱·뉴스·전일 대비 기준)는 오후 3시 30분 KRX 정규장 종가.
    예) 실리콘투 2026-11-12: 네이버 일별 24,550 · KRX 종가 24,900 / 삼성전자 206,500 · 208,000

  python3 krx_close.py            빠진 날의 KRX 종가 받기 (공공데이터포털, 2025-03-04 ~ 어제) → data/krx/YYYYMMDD.json
  python3 krx_close.py --apply    받아 둔 값 + 오늘 네이버 정규장 시세로 data/chart/kr · data/anchor.json 바로 고치기
  python3 krx_close.py --show 257720   한 종목 비교만

다른 수집기는 krx_fix(code, rows) 로 네이버 일별 [(YYYYMMDD, 값)] 을 고친다.
네이버 값은 수정주가라 그 뒤 무상증자·분할이 있으면 KRX 원래 종가와 배수만큼 다르다 → 구간별 배수를 찾아 맞춘다.
키: 환경변수 DATA_GO_KEY 또는 datago_key.txt (받기에만 필요. 고치기는 키 없이 된다)
"""
import glob
import hashlib
import json
import source_capture as capture
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import date, datetime, timedelta, timezone
from functools import lru_cache
from pathlib import Path
from kr_session import closed_day

KST = timezone(timedelta(hours=9))
DIR = os.path.join("data", "krx")
NONE = os.path.join(DIR, "_none.json")        # 장이 안 열린 날 (다시 묻지 않게)
START = date(2025, 3, 4)                      # 넥스트레이드 첫날 — 그 전은 네이버 값이 곧 KRX 종가
# 금융위원회 주식시세정보 https://www.data.go.kr/data/15094808/openapi.do
URL = "https://apis.data.go.kr/1160100/GetStockSecuritiesInfoService_V3/getStockPriceInfo_V3"
POLL = "https://polling.finance.naver.com/api/realtime/domestic/stock/%s"
UA = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/124.0 Safari/537.36")


def log(*a):
    print(*a, flush=True)


# ---------------------------------------------------------------- 받아 둔 값

_KRX = [None]


def load():
    """{코드: {YYYYMMDD: KRX 종가}} — 받아 둔 파일 + 오늘 정규장 시세(있으면)"""
    if _KRX[0] is None:
        m = {}
        for f in sorted(glob.glob(os.path.join(DIR, "2*.json"))):
            d = os.path.basename(f)[:8]
            try:
                with open(f, encoding="utf-8") as stream:
                    data = json.load(stream)
                if data.get("naver"):  # 차트에서 만든 임시값을 같은 차트의 검증에 재사용하지 않는다.
                    continue
                c = data["c"]
            except Exception:                 # noqa: BLE001
                continue
            for k, v in c.items():
                m.setdefault(k, {})[d] = v
        _KRX[0] = m
    return _KRX[0]


def regular_quote(row, now):
    """현재 장의 종가는 마감 뒤에만, 장중에는 확인된 전일 가격만 반환한다."""
    try:
        if (row.get("marketSessionType") != "regularMarket" or
                (row.get("currencyType") or {}).get("code") != "KRW" or
                (row.get("tradeStopType") or {}).get("name") == "HALTED"):
            return None
        stamp = datetime.fromisoformat(row["localTradedAt"])
        if stamp.tzinfo is None:
            return None
        stamp = stamp.astimezone(KST)
        if stamp > now or stamp.weekday() >= 5:
            return None
        price = int(str(row.get("closePriceRaw") or row.get("closePrice")).replace(",", ""))
        change = row.get("compareToPreviousClosePriceRaw")
        if change is None:
            change = row.get("compareToPreviousClosePrice")
        prior = price - int(str(change).replace(",", "")) if change not in (None, "") else None
    except (KeyError, ValueError, TypeError, AttributeError):
        return None
    if price <= 0:
        return None
    closed = ((stamp.hour, stamp.minute) >= (15, 30) and
              (stamp.date() < now.date() or (now.hour, now.minute) >= (15, 40)))
    return stamp.strftime("%Y%m%d"), price if closed else None, prior if prior and prior > 0 else None


def add_today(codes):
    """네이버 실시간 시세의 정규장 종가(closePrice — 애프터마켓은 overMarketPriceInfo 로 따로 온다)를 더한다.
    전일 종가(closePrice − 전일 대비)도 같이 — 공공데이터포털은 하루 늦게 올라오니 어제 값은 이걸로 채운다."""
    m = load()
    n = 0
    codes = list(codes)
    for i in range(0, len(codes), 60):
        part = codes[i:i + 60]
        try:
            req = urllib.request.Request(POLL % ",".join(part), headers={"User-Agent": UA, "Accept": "application/json"})
            j = json.loads(urllib.request.urlopen(req, timeout=20).read().decode("utf-8", "replace"))
        except Exception as e:                # noqa: BLE001
            log("  정규장 시세 못 받음 (%s) — 건너뜀" % type(e).__name__)
            time.sleep(1)
            continue
        now = datetime.now(KST)
        if not isinstance(j, dict) or not isinstance(j.get("datas"), list):
            log("  정규장 시세 응답 형식 확인 필요")
            continue
        for x in j["datas"]:
            if not isinstance(x, dict) or x.get("itemCode") not in part:
                continue
            quote = regular_quote(x, now)
            if not quote:
                continue
            d, close, prior = quote
            mm = m.setdefault(x["itemCode"], {})
            if close:
                mm.setdefault(d, close)
                n += 1
            if prior:
                mm["prev:" + d] = prior
        time.sleep(0.25)
    log("  오늘 정규장 시세 %d종목" % n)
    return n


@lru_cache(maxsize=1)
def _reviewed_window():
    """검토 자료가 없으면 종전 판단을 유지한다."""
    path = Path(__file__).resolve().parent / "config" / "reviewed_kr_closes.json"
    try:
        review = json.loads(path.read_text(encoding="utf-8"))
        days = review["days"]
        if (len(days) == 12 and days == sorted(set(days))
                and isinstance(review["sha256"], dict)):
            return days, review["sha256"]
    except (OSError, ValueError, KeyError, TypeError):
        pass
    return [], {}


def _reviewed_days(code, rows, official):
    """2026년 12월 대조한 일봉과 정규장 종가가 모두 일치할 때만 원화 단위를 인정한다."""
    days, digests = _reviewed_window()
    if code not in digests:
        return set()
    selected = set(days)
    sample = [(d, v, official.get(d)) for d, v in rows if d in selected]
    if [d for d, _, _ in sample] != days:
        return set()
    from data_checks import positive
    if not all(positive(x) and x == int(x) for _, a, b in sample for x in (a, b)):
        return set()
    # 날짜·공급자 일봉·정규장 원본 중 한 값이라도 달라지면 적용하지 않는다.
    pairs = [(d, int(a), int(b)) for d, a, b in sample]
    digest = hashlib.sha256(json.dumps(pairs, separators=(",", ":")).encode("ascii")).hexdigest()
    return selected if digest == digests[code] else set()


def krx_fix(code, rows):
    """네이버 일별 [(YYYYMMDD, 값)] → 넥스트레이드 이후 날짜는 KRX 종가로 (수정주가 배수 반영)."""
    m = load().get(code)
    if not m or not rows:
        return rows
    s0 = START.strftime("%Y%m%d")
    km = dict(m)
    # 전일 종가: 오늘 시세의 '전 거래일' = rows 에서 그 날 바로 앞 날짜
    for k in [k for k in km if k.startswith("prev:")]:
        d = k[5:]
        before = [r[0] for r in rows if r[0] < d]
        # 휴장·정지나 응답 누락을 건너뛰어 전일 가격을 과거 날짜로 옮기지 않는다.
        prior = datetime.strptime(d, "%Y%m%d").date() - timedelta(days=1)
        while prior.weekday() >= 5:
            prior -= timedelta(days=1)
        if before and before[-1] == prior.strftime("%Y%m%d") and before[-1] not in km:
            km[before[-1]] = km[k]
    idx = [i for i, r in enumerate(rows) if r[0] >= s0 and r[0] in km and r[1] > 0]
    if not idx:
        return rows
    out = list(rows)
    reviewed = _reviewed_days(code, rows, m)
    f = 1.0                                   # 지금 구간의 배수 (KRX 원래 종가 ÷ 네이버 수정주가)
    for p in range(len(idx) - 1, -1, -1):
        i = idx[p]
        r = km[rows[i][0]] / rows[i][1]
        if abs(r / f - 1) > 0.015:
            nxt = sorted(km[rows[j][0]] / rows[j][1] for j in idx[max(0, p - 4):p + 1])
            med = nxt[len(nxt) // 2]
            # 시간외 등락이 사흘 이상 같은 방향이어도 가격 비율은 제각각이다.
            # 같은 비율이 반복될 때만 조정 단위가 바뀐 것으로 본다.
            support = sum(abs(v / med - 1) <= 0.001 for v in nxt)
            # 병합·감자로 거래를 다시 시작한 다음 날, 그날만 애프터마켓 값이 섞여 있으면 앞 날짜(옛 배수)들이
            # 중앙값이 돼 그날까지 옛 배수로 바꾸려다 15% 넘게 어긋나 그대로 남았다 (021040 12/18 2,320원 → 2,380원).
            # 그날 비율이 새 배수보다 지금 배수에 더 가까우면 그날은 지금 구간이다.
            if abs(med / f - 1) > 0.015 and support >= 3 and abs(r / med - 1) < abs(r / f - 1):
                f = med
        # 두 원문이 같은 가격인 날은 추정 배율로 다시 바꾸지 않는다.
        if r == 1:
            out[i] = rows[i]
            if f != 1 and sum(km[rows[j][0]] == rows[j][1]
                              for j in idx[max(0, p - 4):p + 1]) >= 3:
                f = 1.0
            continue
        # 다른 날짜의 배율 계산은 바꾸지 않고 확인된 날짜의 출력만 교체한다.
        if rows[i][0] in reviewed:
            out[i] = (rows[i][0], m[rows[i][0]])
            continue
        v = km[rows[i][0]] / f
        if abs(v / rows[i][1] - 1) < 0.15:    # 애프터마켓 차이는 보통 몇 % — 그 이상이면 다른 문제라 두고 본다
            out[i] = (rows[i][0], round(v) if f == 1.0 else round(v, 2))
    # 빅텐츠의 공급자 수정주가는 정지 직전 1,552원, 거래소는 2,345원.
    # 2026-08-20 변경상장(200원 → 500원). 과거 수정주가의 단위도 함께 맞춘다.
    # https://m.stock.naver.com/api/stock/210120/disclosure/108125649
    # https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20261008900935
    if (code == "210120" and rows[-1][0] >= "20261008" and rows[-1][1] == 2345
            and m.get("20251230") == 1154 and m.get("20260819") == 930
            and m.get("20260820") == 1992 and m.get("20261008") == 2345):
        original = dict(rows)
        # 거래 재개 전일의 두 수정 기준(1,991원과 930×2.5원)이 확인될 때만.
        # 이미 환산한 일봉은 다시 곱하지 않는다. 이후 다른 기업행위가 생기면 제외.
        if (original.get("20260819") == 1991 and original.get("20260820") == 1992
                and original.get("20261008") == 1552 and original.get("20251230") == 2470
                and all(v == 2345 for day, v in rows if day > "20261008")):
            for i, (day, price) in enumerate(rows):
                if day < s0:
                    out[i] = (day, round(price * (930 * 2.5) / 1991, 2))
                elif day <= "20261008" and day in m:
                    out[i] = (day, m[day] * 2.5 if day < "20260820" else m[day])
    return out


# ---------------------------------------------------------------- 받기 (공공데이터포털)

def get_key():
    k = os.environ.get("DATA_GO_KEY", "").strip()
    if not k and os.path.exists("datago_key.txt"):
        k = open("datago_key.txt", encoding="utf-8").read().strip()
    if not k:
        sys.exit("!! 공공데이터포털 키가 없습니다 (DATA_GO_KEY 또는 datago_key.txt)")
    return urllib.parse.unquote(k)


def error_kind(exc):
    # 예외 본문이나 URL에는 인증 정보가 포함될 수 있다.
    if isinstance(exc, urllib.error.HTTPError):
        return "HTTP %d" % exc.code
    if isinstance(exc, urllib.error.URLError):
        return "URLError/" + type(exc.reason).__name__
    return type(exc).__name__


# 공공데이터포털의 공개 오류 코드만 남긴다. URL·키·응답 본문은 로그에 쓰지 않는다.
PORTAL_ERRORS = {
    "INVALID_REQUEST_PARAMETER_ERROR": "10", "NO_OPENAPI_SERVICE_ERROR": "12",
    "SERVICE_KEY_IS_NULL": "20", "PERMISSION_DENIED": "20", "SERVICE_ACCESS_DENIED_ERROR": "20",
    "LIMITED_NUMBER_OF_SERVICE_REQUESTS_EXCEEDS_ERROR": "22",
    "LIMITED_NUMBER_OF_SERVICE_REQUESTS_PER_SECOND_EXCEEDS_ERROR": "23",
    "BLACKLIST_IP_ACCESS_ERROR": "29", "SERVICE_KEY_IS_NOT_REGISTERED_ERROR": "30",
    "DEADLINE_HAS_EXPIRED_ERROR": "31",
}


def portal_reason(raw):
    text = raw[:8192].decode("utf-8", "replace")
    for name, code in PORTAL_ERRORS.items():
        if name in text:
            return " · 포털 " + code + " " + name
    match = re.search(r'(?:returnReasonCode|resultCode)(?:>\s*|"\s*:\s*"?)([0-9]{1,4})(?=[\s<",}])', text)
    return " · 포털 " + match[1] if match else ""


def stock_rows(key, d, calls=None):
    """정규장 종가와 시총이 같은 일자의 완전한 주식시세 V3 응답을 사용한다."""
    out, page, expected = {}, 1, None
    while True:
        q = urllib.parse.urlencode({"serviceKey": key, "resultType": "json", "basDt": d.strftime("%Y%m%d"),
                                    "numOfRows": 1000, "pageNo": page})
        j = None
        for wait in (5, 15, 30, 60, None):
            try:
                if calls is not None:
                    calls[0] += 1
                capture.meter('fsc','attempt' if wait == 5 else 'retry')
                raw = urllib.request.urlopen(URL + "?" + q, timeout=40).read()
                j = json.loads(raw.decode("utf-8", "replace"))
                break
            except Exception as e:            # noqa: BLE001
                reason = ""
                if isinstance(e, urllib.error.HTTPError):
                    try:
                        reason = portal_reason(e.read(8192))
                    except (OSError, ValueError, AttributeError):
                        pass
                elif isinstance(e, json.JSONDecodeError):
                    reason = portal_reason(raw)
                limited = getattr(e, 'code', None) == 429 or reason.startswith(" · 포털 22")
                capture.meter('fsc', 'limited' if limited else 'failure')
                if (limited or wait is None or (isinstance(e, urllib.error.HTTPError) and e.code in (400, 401, 403, 404))
                        or re.match(r" · 포털 (10|12|20|22|29|30|31)\b", reason)):
                    raise RuntimeError("공공데이터포털 응답 이상 " + error_kind(e) + reason) from None
                time.sleep(wait)
        try:
            response = j.get("response", j)
            status = str(response["header"]["resultCode"])
            if status not in ("00", "0"):
                capture.meter('fsc','limited' if status in ('22','429') else 'failure')
                safe = status if re.fullmatch(r"[0-9]{1,4}", status) else "기타"
                raise RuntimeError("공공데이터포털 응답 코드 " + safe)
            body = response["body"]
            total = int(body["totalCount"])
            if (total < 0 or int(body.get("pageNo", page)) != page
                    or (expected is not None and expected != total)):
                raise ValueError
            expected = total
            items = (body["items"] or {}).get("item") or []
            if isinstance(items, dict):
                items = [items]
            if not isinstance(items, list) or (not items and total):
                raise ValueError
            for r in items:
                code, price = r["srtnCd"], int(str(r["clpr"]))
                if (r["basDt"] != d.strftime("%Y%m%d") or not re.fullmatch(r"[A-Z0-9]{6}", code)
                        or code in out or price <= 0):
                    raise ValueError
                out[code] = r
            if len(out) > total:
                raise ValueError
        except (KeyError, ValueError, TypeError, AttributeError):
            capture.meter('fsc','failure')
            raise RuntimeError("공공데이터포털 상태·기준일·수량·종가 확인 필요") from None
        if len(out) == total:
            if not out:
                capture.meter('fsc','empty')
            else:
                capture.prices(d, out)
            return out
        page += 1
        time.sleep(0.3)


def day_close(key, d):
    return {code: int(row["clpr"]) for code, row in stock_rows(key, d).items()}


def sufficient_coverage(prices, provisional):
    """응답 totalCount 자체가 줄어든 경우에도 대규모 누락을 막는다."""
    if len(prices) < 1500:
        return False
    # 신규·정지·상폐 종목을 감안해 같은 날짜의 임시본 대비 5% 초과 누락은 보류한다.
    # 소규모 표본은 시장 전체를 대표하지 않으므로 비교에 사용하지 않는다.
    return len(provisional) < 1500 or len(prices.keys() & provisional.keys()) * 100 >= 95 * len(provisional)


def recovered_prices(code, daily, recovered):
    """회수한 날 중 기존 임시본과 일치하는 미조정 가격만 반영한다."""
    candidates = {}
    for stamp, old in daily:
        day = str(stamp)
        if day not in recovered:
            continue
        provisional, official = recovered[day]
        price = official.get(code)
        if (price and old == provisional.get(code) and price != old
                and abs(price - old) <= old * 0.05):
            candidates[day] = (old, price)
    if not candidates:
        return {}
    fixed = dict(krx_fix(code, [(str(d), v) for d, v in daily]))
    return {day: pair for day, pair in candidates.items() if fixed.get(day) == pair[1]}


def sync_recovered(recovered, folder=Path("data/chart/kr"), anchor=Path("data/anchor.json")):
    """예비 실행에서 공식 파일만 고치고 차트를 건너뛰는 문제를 막는다."""
    from market_integrity import chart_issue, save_json_files
    if not recovered or not folder.is_dir():
        return
    with anchor.open(encoding="utf-8") as f:
        data = json.load(f)
    items = data["kr"]["items"]
    updated, points = {}, 0
    actions_path = Path("verified_actions.json")
    actions = json.loads(actions_path.read_text(encoding="utf-8")) if actions_path.exists() else {}
    for code in sorted(set().union(*(old.keys() & new.keys() for old, new in recovered.values()))):
        if not re.fullmatch(r"[A-Z0-9]{6}", code):
            continue
        path = folder / (code + ".json")
        if not path.is_file():
            continue
        chart = json.loads(path.read_text(encoding="utf-8"))
        if not chart.get("d") or chart_issue("kr", chart):
            continue
        changes = recovered_prices(code, chart["d"], recovered)
        for action in actions.get(code, []):
            changes = {d: pair for d, pair in changes.items() if d >= action["first_trade"]}
        # 주봉이나 기준점에 다른 수정 단위가 있으면 그 날짜는 건너뛴다.
        refs = [v for v in items.get(code, {}).values() if isinstance(v, dict) and v.get("d")]
        for day, value in chart.get("w", []):
            if str(day) in changes and value != changes[str(day)][0]:
                del changes[str(day)]
        for ref in refs:
            day = ref["d"].replace("-", "")
            if day in changes and ref.get("v") != changes[day][0]:
                del changes[day]
        if not changes:
            continue
        for key in ("d", "w"):
            for row in chart.get(key, []):
                if str(row[0]) in changes:
                    row[1] = changes[str(row[0])][1]
        if chart_issue("kr", chart):
            raise ValueError("정규장 반영 후 차트 점검 실패 " + code)
        updated[path] = chart
        for ref in refs:
            day = ref["d"].replace("-", "")
            if day in changes:
                ref["v"] = changes[day][1]
                points += 1
    log("정규장 재수집 반영 · 차트 %d종목 · 기준점 %d개" % (len(updated), points))
    if points:
        updated[anchor] = data
    save_json_files(updated)


def release_day(trading_day, closed):
    """금융위 주식시세는 다음 영업일 오후 1시 이후 제공된다 (공공데이터 15094808)."""
    day = trading_day + timedelta(days=1)
    while day.weekday() >= 5 or day.strftime("%Y%m%d") in closed:
        day += timedelta(days=1)
    return day


def fetch(retry=False, defer_stopgap=False):
    key = get_key()
    os.makedirs(DIR, exist_ok=True)
    try:
        with open(NONE, encoding="utf-8") as stream:
            none = set(json.load(stream))
    except Exception:                         # noqa: BLE001
        none = set()
    now = datetime.now(KST)
    today = now.date()
    # 예비 실행에서는 이미 차트로 채운 임시 파일만 교체한다.
    d, got, failures = today, 0, 0
    recovered, blocked = {}, 0
    while d > START:
        d -= timedelta(days=1)
        ds = d.strftime("%Y%m%d")
        fp = os.path.join(DIR, ds + ".json")
        temporary = os.path.exists(fp) and is_stopgap(fp)
        if d.weekday() >= 5 or (not temporary and (retry or ds in none or os.path.exists(fp))):
            continue
        release = release_day(d, none)
        if today < release or (today == release and now.hour < 13):
            log("::notice::%s 정규장 공개 대기 (%s 13시 이후 KST) — 요청 생략" % (ds, release))
            continue
        try:
            c = day_close(key, d)
        except RuntimeError as e:
            log("::warning::%s 못 받음 — 다음에 다시 (%s)" % (ds, e))
            # 한 날짜가 막혀도 다른 날을 확인하되 공급처 장애가 길어지면 멈춘다.
            failures += 1
            blocked += 1
            if failures >= 3:
                log("::warning::정규장 종가 연속 3일 요청 실패 — 다음 실행에서 재시도")
                break
            continue
        failures = 0
        provisional = {}
        if c and temporary:
            with open(fp, encoding="utf-8") as stream:
                provisional = json.load(stream)["c"]
        if c and not sufficient_coverage(c, provisional):
            blocked += 1
            log("::warning::%s 정규장 종목 부족 — 수신 %d · 임시본 %d · 공통 %d · 교체 보류" %
                (ds, len(c), len(provisional), len(c.keys() & provisional.keys())))
        elif c:
            none.discard(ds)
            with open(fp + ".tmp", "w", encoding="utf-8") as f:
                json.dump({"c": c}, f, separators=(",", ":"), sort_keys=True)
            os.replace(fp + ".tmp", fp)
            if temporary:
                recovered[ds] = provisional, c
                common = c.keys() & provisional.keys()
                changed = sum(c[k] != provisional[k] for k in common)
                log("%s 정규장 임시본 교체 · 공통 %d · 가격 차이 %d · 임시본에만 존재 %d" %
                    (ds, len(common), changed, len(provisional) - len(common)))
            got += 1
        elif temporary:
            blocked += 1
            log("::warning::%s 정규장 원본 0건 — 임시본 유지" % ds)
        elif (today - d).days > 5:
            none.add(ds)
        time.sleep(0.2)
    with open(NONE, "w") as f:
        json.dump(sorted(none), f)
    log("KRX 종가: 새로 받은 날 %d · 모두 %d일" % (got, len(glob.glob(os.path.join(DIR, "2*.json")))))
    if got:
        _KRX[0] = None
    if not retry and not defer_stopgap:
        stopgap(none)
    elif retry and recovered:
        sync_recovered(recovered)
    if blocked:
        log("::warning::정규장 수신 보류 %d일 · 정상 수신 %d일" % (blocked, got))
    return 1 if blocked and not got else 0


def is_stopgap(fp):
    try:
        with open(fp, encoding="utf-8") as stream:
            return bool(json.load(stream).get("naver"))
    except Exception:                         # noqa: BLE001
        return False


def supplement_stopgap(ds, prices):
    """늦게 복구된 일봉은 임시본의 빈 종목에만 추가한다. 확정본은 건드리지 않는다."""
    from data_checks import positive
    fp = os.path.join(DIR, ds + ".json")
    if not is_stopgap(fp):
        return 0
    with open(fp, encoding="utf-8") as stream:
        data = json.load(stream)
    current = data.get("c")
    if not isinstance(current, dict) or data.get("naver") != 1:
        return 0
    new = {code: v for code, v in prices.items() if code not in current and positive(v)}
    if new:
        current.update(new)
        with open(fp + ".tmp", "w", encoding="utf-8") as stream:
            json.dump(data, stream, separators=(",", ":"), sort_keys=True, allow_nan=False)
        os.replace(fp + ".tmp", fp)
    return len(new)


def stopgap(none):
    """공공데이터포털이 며칠째 안 올라올 때(2026-12 첫 주처럼) — 그 사이 날은 네이버 일별 종가(data/chart/kr)로 임시 파일을 만든다.
    상승·하락 종목 수, 신고가·신저가, 공모주 성적표가 며칠씩 멈추지 않게. {"naver": 1} 표시가 붙어 있어 KRX 값이 올라오면 다음 실행에서 바꿔 쓴다."""
    have = sorted(os.path.basename(f)[:-5] for f in glob.glob(os.path.join(DIR, "2*.json")))
    if not have:
        return
    # 마감 전 실행에서 남은 구버전 일봉을 당일 종가로 복제하지 않는다.
    from data_checks import positive
    last = closed_day(datetime.now(KST))
    try:
        with open("data/anchor.json", encoding="utf-8") as stream:
            kr = json.load(stream)["kr"]
        checked = date.fromisoformat(kr["close_checked"])
        if checked.isoformat() != kr["asof"] or checked > last:
            return
        items = kr["items"]
        allowed = (set(items) | set(kr.get("young", []))) - set(kr.get("close_unverified", []))
    except (OSError, ValueError, KeyError, AttributeError, TypeError):
        log("::notice::마감 후 차트 확인 전 — 임시 종가 보충 보류")
        return
    ceiling = int(checked.strftime("%Y%m%d"))
    known = set(have)
    pending = {d for d in have[-15:] if is_stopgap(os.path.join(DIR, d + ".json"))}
    by = {}
    for f in glob.glob(os.path.join("data", "chart", "kr", "*.json")):
        try:
            with open(f, encoding="utf-8") as stream:
                d = json.load(stream).get("d") or []
        except Exception:                     # noqa: BLE001
            continue
        code = os.path.basename(f)[:-5]
        for row in d[-15:]:
            if not isinstance(row, list) or len(row) != 2:
                continue
            a, b = row
            if type(a) is not int or a > ceiling or not positive(b):
                continue
            if a == ceiling:
                if code not in allowed:
                    continue
                if code in items:
                    value = items[code].get("now") or {}
                    if value.get("d") != kr["asof"] or value.get("v") != b:
                        continue
            if (str(a) not in known or str(a) in pending) and str(a) >= START.strftime("%Y%m%d"):
                by.setdefault(str(a), {})[code] = int(b) if float(b).is_integer() else b
    n = 0
    for ds in sorted(by):
        if ds in pending:
            added = supplement_stopgap(ds, by[ds])
            if added:
                log("임시 종가 누락 보충 %s · %d종목" % (ds, added))
            continue
        if len(by[ds]) < 1500:      # 거의 전 종목이 있는 날만 (장이 열린 날)
            continue
        # 종가 응답 0건으로 휴장 목록에 들어갔더라도 시장 전체에 실제 일봉이 있으면 재검토한다.
        if ds in none:
            log("::warning::%s 휴장 목록과 일봉 충돌 — 임시본 재확인" % ds)
        with open(os.path.join(DIR, ds + ".json"), "w", encoding="utf-8") as f:
            json.dump({"c": by[ds], "naver": 1}, f, separators=(",", ":"), sort_keys=True)
        n += 1
    if n:
        log("::notice::KRX 종가가 아직 안 올라온 %d일은 네이버 일별 종가로 임시로 채움 — KRX 값이 오면 바꿔 씀" % n)


# ---------------------------------------------------------------- 이미 만든 파일 고치기

def apply():
    codes = [os.path.basename(f)[:-5] for f in glob.glob(os.path.join("data", "chart", "kr", "*.json"))]
    add_today(codes)
    n_chart = 0
    for code in codes:
        p = os.path.join("data", "chart", "kr", code + ".json")
        j = json.load(open(p, encoding="utf-8"))
        rows = sorted({str(a): b for a, b in j["w"] + j["d"]}.items())
        fixed = dict(krx_fix(code, rows))
        if fixed != dict(rows):
            num = lambda v: int(v) if float(v).is_integer() else v       # noqa: E731
            j["d"] = [[a, num(fixed[str(a)])] for a, _ in j["d"]]
            j["w"] = [[a, num(fixed[str(a)])] for a, _ in j["w"]]
            with open(p, "w", encoding="utf-8") as f:
                json.dump(j, f, separators=(",", ":"))
            n_chart += 1
    pa = os.path.join("data", "anchor.json")
    a = json.load(open(pa, encoding="utf-8"))
    n_anc = 0
    for code, it in (a.get("kr", {}).get("items") or {}).items():
        pts = {k: v for k, v in it.items() if isinstance(v, dict) and v.get("d")}
        if not pts:
            continue
        cp = os.path.join("data", "chart", "kr", code + ".json")
        ctx = {}
        if os.path.exists(cp):                # 배수(수정주가) 판단에 앞뒤 값이 필요해 차트 값과 같이 넣는다
            cj = json.load(open(cp, encoding="utf-8"))
            ctx = {str(x): y for x, y in cj["w"] + cj["d"]}
        for v in pts.values():
            ctx[v["d"].replace("-", "")] = ctx.get(v["d"].replace("-", ""), v["v"])
        fixed = dict(krx_fix(code, sorted(ctx.items())))
        for v in pts.values():
            nv = fixed.get(v["d"].replace("-", ""))
            if nv and nv != v["v"]:
                v["v"] = float(nv)
                n_anc += 1
    with open(pa, "w", encoding="utf-8") as f:
        json.dump(a, f, ensure_ascii=False, separators=(",", ":"))
    log("고침: 차트 %d종목 · 기준점 %d곳" % (n_chart, n_anc))


def show(code):
    add_today([code])
    p = os.path.join("data", "chart", "kr", code + ".json")
    j = json.load(open(p, encoding="utf-8"))
    rows = [(str(a), b) for a, b in j["d"]]
    for (d, v), (_, w) in list(zip(rows, krx_fix(code, rows)))[-12:]:
        log(d, v, "→", w, "" if v == w else "*")


if __name__ == "__main__":
    if "--stopgap-only" in sys.argv:
        # 휴장 목록은 충돌 경고용이다. 원자료 조회가 실패해 목록이 없어도 게시를 막지 않는다.
        try:
            with open(NONE, encoding="utf-8") as stream:
                holidays = set(json.load(stream))
        except (OSError, ValueError, TypeError):
            holidays = set()
        stopgap(holidays)
    elif "--apply" in sys.argv:
        apply()
    elif "--show" in sys.argv:
        show(sys.argv[-1])
    else:
        sys.exit(fetch(retry="--retry" in sys.argv, defer_stopgap="--defer-stopgap" in sys.argv))
