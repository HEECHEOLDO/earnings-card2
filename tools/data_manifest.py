"""금융망 접속 없이 기존 데이터와 확장 조각의 실제 범위·파일 지문을 만든다."""

from collections import Counter, defaultdict
from datetime import date, datetime, timezone, timedelta
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from source_inbox import read, write, cap
from data_checks import comparable_return, positive

META = Path("data/metadata")
NEW = ("fundamentals", "shares", "disclosures", "profile", "ohlcv")
PARTS = {
    "earnings_kr": ("[0-9]?????.json", "금융감독원 OpenDART", "kr"),
    "earnings_us": ("us/{ticker}.json", "SEC·기업공시", "us"),
    "unlisted": ("unlisted/{corp}.json", "OpenDART", "unlisted"),
    "holders": ("holders/{code}.json", "OpenDART", "holders"),
    "flow": ("flow/{code}.json", "OpenDART·SEC", None),
    "krx": ("krx/{YYYYMMDD}.json", "금융위 V3 · 임시 네이버", None),
    "daily_kr": ("chart/kr/{code}.json", "네이버 수정주가·정규장 보완", "chart_kr"),
    "daily_us": ("chart/us/{ticker}.json", "개별 src", "chart_us"),
    "seg": ("seg/{file}.json", "기업공시", None),
    "assets_raw": ("assets/raw/{file}.json", "각 파일 notice", None),
    "statcounter": ("statcounter/{file}.json", "Statcounter", None),
    "wiseapp": ("wiseapp/{file}.json", "Wiseapp", None),
}
for key in NEW:
    PARTS[key] = (
        key + "/{year}/" + ("{YYYY-MM-DD}" if key == "ohlcv" else "{corp_suffix}") + ".json",
        "금융위원회 주식시세정보 V3" if key == "ohlcv" else "금융감독원 OpenDART",
        None,
    )
SOURCES = {
    "screen": "국내 실적·시세",
    "cash": "OpenDART",
    "extra_kr": "국내 실적",
    "anchor": "국내외 차트",
    "splits": "DART·수집기 검산",
    "health": "check_health.py",
    "updates": "make_updates.py",
    "usage": "수집기 계측",
    "mapping": "OpenDART corpCode",
    "breadth": "저장 종가 집계",
    "earn_q": "국내 실적",
    "index": "각 수집기 목록",
}
CHECKS = {"returns": "returns", "mcap": "mcap", "mcap_us": "mcap_us", "rank": "rank", "fx": "fx"}


def group(p):
    folder, stem = p.parent.as_posix(), p.stem
    if stem.startswith("_") or stem == "index":
        return str(p)
    if folder == "data" and re.fullmatch("[0-9][A-Z0-9]{5}", stem):
        return "earnings_kr"
    if folder == "data/flow" and stem.isdigit() and len(stem) != 6:
        return "flow"
    for k, (pat, _, _) in PARTS.items():
        if k != "earnings_kr" and folder == "data/" + pat.rsplit("/", 1)[0].replace(
            "{year}", p.parent.name
        ):
            return k
    return str(p)


def iso(x):
    s = str(x)
    try:
        if re.fullmatch("[12][0-9]{7}", s):
            return cap.stamp(s)
        if re.match(r"^\d{4}-\d\d-\d\d", s):
            return date.fromisoformat(s[:10]).isoformat()
    except ValueError:
        pass


def return_basis(code, chart, start, end, snapshots):
    """조정된 일봉과 원시 종가를 같은 것으로 간주하지 않는다."""
    daily = dict(chart["d"])
    for stamp in (end, start):
        if stamp not in snapshots:
            snapshots[stamp] = read(Path("data/krx", str(stamp) + ".json"), {})
        source = snapshots[stamp]
        raw = (source.get("c") or {}).get(code)
        if not positive(raw) or source.get("naver"):
            return "pending"
    if any(snapshots[t]["c"][code] != daily[t] for t in (start, end)):
        return "basis_review"
    return "same_closes"


def check_kr_return(code, item, chart, by_date, alerts, snapshots):
    """같은 날짜 일봉으로만 검산한다. 방향 역전·10%p 초과는 상태 점검과 같은 기준."""
    match = comparable_return(item, chart)
    if not match:
        return
    start, end, stored, calculated = match
    period = iso(start) + "/" + iso(end)
    counts = by_date.setdefault(period, Counter(compared=0, rounded_match=0))
    counts["compared"] += 1
    if abs(stored - calculated) <= 0.005000001:
        counts["rounded_match"] += 1
    if stored * calculated < 0 or abs(stored - calculated) > 10:
        status = return_basis(code, chart, start, end, snapshots)
        alerts[status].append(code)


def rank_dates(payload, status):
    """미국·환율 갱신으로 국내 순위가 최신으로 보이지 않게 한다."""
    cols = payload.get("cols") or {}
    current = cols.get("now") or {}
    kr = iso(current.get("date"))
    us = iso(current.get("us_date"))
    history = [iso(col.get("date")) for col in cols.values()]
    # 상태 점검 후 집계 파일이 먼저 바뀌면 이전 점검의 지연 판정을 옮기지 않는다.
    delayed = None
    if kr and iso(status.get("last")) == kr and status.get("status") in ("ok", "warn", "bad"):
        delayed = status["status"] != "ok"
    return dict(
        asof=kr, market_asof={"kr": kr, "us": us}, delayed=delayed,
        first=min(filter(None, history), default=None),
        last=max(filter(None, history), default=None),
    )


def observations(tip, now):
    """확인한 공시 번호와 당시 커밋을 잇는다. 접수시각은 공시번호에서 만들지 않는다."""
    target = META / "receipt_index.json"
    ledger = read(target, {"schema": 1, "versions": {}})
    for kind, field in [("flow", "src"), ("holders", "rcept_no")]:
        for p in sorted(Path("data", kind).glob("[0-9]?????.json")):
            raw = p.read_bytes()
            row = json.loads(raw)
            rn = row.get(field)
            if not re.fullmatch("[0-9]{14}", str(rn)) or (kind == "flow" and row.get("code") != p.stem):
                continue
            end = iso(row.get("end") if kind == "flow" else row.get("asof"))
            if not end:
                continue
            key = kind + "/" + p.stem
            versions = ledger["versions"].setdefault(key, [])
            digest = sha256(raw).hexdigest()
            if versions and versions[-1]["sha256"] == digest:
                continue
            versions.append(dict(receipt=rn, end=end, observed=now, commit=tip, sha256=digest))
    write(target, ledger)


def build():
    now = datetime.now(timezone.utc).replace(microsecond=0).isoformat()
    tip = subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip()
    observations(tip, now)
    health_report = read(Path("data/health.json"))
    checks = {s["key"]: s for s in health_report["sources"]}
    checks_on = health_report["checked"]
    latest = read(META / "usage.json", {}).get("last_runs_48h", {})
    producers = {
        "earnings_kr": "collect",
        "earnings_us": "collect_us",
        "cash": "collect_cash",
        "flow": "collect_flow",
        "holders": "collect_holders",
        "daily_kr": "collect_anchor_kr",
        "krx": "collect_anchor_kr",
        "returns": "collect_prices",
        "unlisted": "collect_unlisted",
        "rank": "collect_rank",
        "investor": "collect_market",
        "breadth": "collect_market",
        "health": "health",
        "screen": "collect",
        "extra_kr": "collect",
        "emp": "collect_emp",
    }
    kr_returns = {code: item for code, item in read(Path("data/returns.json"))["items"].items()
                  if item.get("market") == "KR"}
    comparisons = {}
    alerts = {name: [] for name in ("pending", "basis_review", "same_closes")}
    snapshots = {}
    targets = {}
    for k, idx in [("earnings_kr", "index"), ("earnings_us", "us/index"), ("unlisted", "unlisted/index")]:
        targets[k] = {x["code"] for x in read(Path("data/" + idx + ".json"))["companies"]}
    for k, idx in [("holders", "holders/index"), ("flow", "flow/index"), ("daily_us", "chart/us_list")]:
        targets[k] = set(read(Path("data/" + idx + ".json"))["items"])
    targets["daily_kr"] = {p.stem for p in Path("data/chart/kr").glob("*.json")}
    groups = defaultdict(list)
    for p in sorted(Path("data").rglob("*")):
        if not p.is_file() or p.suffix not in (".json", ".txt") or p.name == "anchor_kr_cache.json":
            continue
        if META in p.parents and p.name not in ("usage.json", "receipt_index.json"):
            continue
        groups[group(p)].append(p)
    for k in NEW:
        groups[k]
    out = []
    for k, paths in sorted(groups.items()):
        pat, source, health = PARTS.get(k, ("", None, CHECKS.get(Path(k).stem)))
        one = not pat
        pat = "data/" + pat if pat else k
        fields = set()
        recorded = set()
        files = {}
        dates = []
        updated = []
        entities = set()
        ann, qua, weekly, provisional, confirmed, valid = [], [], [], [], [], []
        quality = Counter()
        for p in paths:
            raw = p.read_bytes()
            files[str(p)] = sha256(raw).hexdigest()
            d = json.loads(raw) if p.suffix == ".json" else {}
            if not isinstance(d, dict):
                continue
            if len(d) <= 80 and not any(re.fullmatch(r"\d{5,}", t) for t in d):
                fields.update(t for t in d if re.fullmatch(r"[a-zA-Z_][a-zA-Z0-9_]{0,36}", t))
            if one:
                source = SOURCES.get(p.stem)
                for s in ("source", "src"):
                    if isinstance(d.get(s), str) and cap.public_text(d[s]):
                        source = d[s]
            u = iso(d.get("updated") or d.get("checked") or d.get("observed"))
            if u:
                updated.append(u)
            if k in ("earnings_kr", "holders", "flow") and re.fullmatch("[0-9][A-Z0-9]{5}", p.stem):
                recorded.add(p.stem)
            asof = iso(d.get("asof") or d.get("price_asof") or d.get("end"))
            if asof and p.stem != "cash":
                dates.append(asof)
            if k in ("earnings_kr", "earnings_us", "unlisted"):
                if d.get("code") != p.stem:
                    raise ValueError("종목코드 불일치 " + str(p))
                for r in d.get("annual", []):
                    ann.append(str(r["p"]))
                    if k == "earnings_kr":
                        quality["annual_fs"] += bool(r.get("fs"))
                        quality["annual_receipt"] += bool(r.get("receipt"))
                for r in d.get("quarterly", []):
                    qua.append(str(r["y"]) + "Q" + str(r["q"]))
                    if k == "earnings_kr":
                        quality["quarter_fs"] += bool(r.get("fs"))
                        quality["quarter_receipt"] += bool(r.get("receipt"))
                if d.get("annual") or d.get("quarterly"):
                    entities.add(p.stem)
            elif k == "krx":
                day = iso(p.stem)
                if not day or not d.get("c"):
                    raise ValueError("거래일 누락")
                dates.append(day)
                (provisional if d.get("naver") else confirmed).append(day)
                entities.update(d["c"])
                valid.append(len(d["c"]))
            elif k in ("flow", "holders", "seg"):
                if k != "flow" or d.get("code") == p.stem:
                    entities.add(p.stem)
            elif k in NEW:
                if k == "ohlcv":
                    dates.append(d["day"])
                    entities.update(d["items"])
                    quality["target_rows"] += d["target"]
                    quality["valid_rows"] += len(d["items"])
                    if sha256(Path(d["close_path"]).read_bytes()).hexdigest() != d["close_sha256"]:
                        quality["changed_close"] += 1
                else:
                    for versions in d["versions"].values():
                        for row in versions:
                            fact = row["data"]
                            entities.add(fact["corp"])
                            updated.append(iso(row["observed"]))
                            ad = fact.get("period_end") or fact.get("filed") or fact.get("end")
                            if ad:
                                dates.append(ad)
            elif "d" in d and isinstance(d["d"], list):
                if k == "daily_kr" and p.stem in kr_returns:
                    check_kr_return(p.stem, kr_returns[p.stem], d, comparisons, alerts, snapshots)
                for name, t in [("d", dates), ("w", weekly)]:
                    rows = d.get(name) or []
                    if rows:
                        t.extend([iso(rows[0][0]), iso(rows[-1][0])])
                if d["d"]:
                    entities.add(p.stem)
                else:
                    quality["empty_series"] += 1
            elif k in (
                "data/cash.json",
                "data/returns.json",
                "data/monthly_us.json",
                "data/mcap.json",
                "data/mcap_us.json",
            ):
                items = d.get("items", d.get("stocks", {}))
                entities.update(items)
                if p.stem == "returns":
                    ann.extend(y for it in items.values() for y in it["years"])
                if p.stem == "cash":
                    dates.extend(iso(it.get("end")) for it in items.values())
            elif p.stem == "screen":
                fields.update(d["fields"])
                entities.update(row[0] for row in d["rows"])
            elif p.stem == "anchor":
                entities.update(d["kr"]["items"])
                dates.append(iso(d["kr"]["asof"]))
            elif p.stem == "splits":
                entities.update(d)
                ann.extend(str(y) for it in d.values() for y in it)
            elif p.stem in ("breadth", "investor"):
                for name in ("days", "KOSPI", "KOSDAQ"):
                    dates.extend(iso(r[0]) for r in d.get(name, []))
            elif p.stem == "receipt_index":
                source = "OpenDART · 기존 flow 및 holders의 공시 식별자"
                for key, versions in d["versions"].items():
                    entities.add(key.split("/")[-1])
                    dates.extend(r["end"] for r in versions)
                    updated.extend(iso(r["observed"]) for r in versions)
            elif p.stem == "mapping":
                entities.update(d["versions"])
            elif "companies" in d:
                entities.update(x["code"] for x in d["companies"])
        dates = sorted(x for x in dates if x)
        weekly = sorted(x for x in weekly if x)
        if k == "krx":
            closed = set(read(Path("data/krx/_none.json")))
            first, last = map(date.fromisoformat, (dates[0], dates[-1]))
            gaps = []
            while first <= last:
                if (
                    first.weekday() < 5
                    and first.strftime("%Y%m%d") not in closed
                    and first.isoformat() not in dates
                ):
                    gaps.append(first.isoformat())
                first += timedelta(days=1)
            quality.update({"weekday_gaps_to_review": len(gaps)})
        count = len(entities) if entities or k in NEW else None
        target = len(targets[k]) if k in targets else None
        matched = len(targets[k] & entities) if target is not None else None
        status = checks.get(health, {})
        fingerprint = sha256(json.dumps(files, sort_keys=True).encode()).hexdigest()
        dataset = Path(k).stem if one else k
        if one and dataset in ("index", "_checked", "_failed"):
            dataset = "_".join(Path(k).with_suffix("").parts[1:])
        state = status.get("status")
        obj = dict(
            name=dataset,
            path=pat,
            schema_version=1,
            data_version=fingerprint,
            files=len(files),
            source=source or "수집기 경로 참조",
            fields=sorted(fields),
            updated=max(updated, default=None),
            asof=max(dates, default=None),
            first=min(dates, default=None),
            last=max(dates, default=None),
            subjects=count,
            target=target,
            collected=matched if matched is not None else count,
            missing=target - matched if target is not None else None,
            coverage=round(matched / target, 6) if target else None,
            provisional=bool(provisional) if k == "krx" else (False if k == "ohlcv" and files else None),
            official=(not provisional if k == "krx" else True if k == "ohlcv" and files else None),
            success=None,
            error=(state in ("error", "bad") if state in ("ok", "error", "bad") else None),
            delayed=None,
            health=state,
            checks=dict(quality),
        )
        writer = producers.get(dataset)
        if pat.startswith("data/econ/"):
            writer = "collect_econ"
        run = latest.get(writer)
        if run:
            obj["run"] = run["id"]
            if run["conclusion"] in ("failure", "timed_out"):
                obj.update(success=False, error=True)
            elif run["conclusion"] == "success" and run["observed"]:
                obj["success"] = True
        if k == "krx" and provisional and confirmed:
            obj["delayed"] = bool([d for d in provisional if d < max(confirmed)])
        if recorded:
            obj["kr_files"] = len(recorded)
        if k == "data/metadata/receipt_index.json":
            obj["checks"]["references"] = len(d["versions"])
        if k == "data/rank.json":
            obj.update(rank_dates(d, status))
        if k == "data/cash.json":
            obj["asof"] = iso(d["asof"])
        if k == "data/metadata/usage.json":
            obj["error"] = bool(d["review"])
        if k == "krx" and len(gaps):
            obj["error"] = True
        if k == "ohlcv" and (quality.get("changed_close") or 0):
            obj.update(error=True, official=None)
        if ann:
            obj["years"] = [min(ann), max(ann), len(ann)]
        if qua:
            obj["quarters"] = [min(qua), max(qua), len(qua)]
        if weekly:
            obj["weeks"] = [weekly[0], weekly[-1]]
        if k == "krx":
            obj.update(
                provisional_dates=provisional,
                confirmed_days=len(confirmed),
                gaps=gaps,
                last_confirmed=max(confirmed, default=None),
                rows=sum(valid),
            )
        if not files:
            obj.update(data_version=None, state="pending")
        elif one:
            obj["sha256"] = next(iter(files.values()))
        else:
            index = META / "files" / (k + ".json")
            write(index, files)
            obj["index"] = str(index)
        out.append(obj)
    if len(set(r["name"] for r in out)) != len(out):
        raise ValueError("목록 이름 중복")
    if sum(r["files"] for r in out) < 1000:
        raise ValueError("자료 불완전")
    current = read(META / "manifest.json", {})
    # returns.json과 연동되는 일봉을 모두 읽은 뒤에 합산한다.
    for dataset in out:
        if dataset["path"] == "data/returns.json":
            count = sum(r["compared"] for r in comparisons.values())
            dataset["kr_reconciliation"] = dict(
                total=len(kr_returns), compared=count, not_compared=len(kr_returns) - count,
                rounded_match=sum(r["rounded_match"] for r in comparisons.values()),
                by_period=comparisons, alerts=alerts,
            )
        if dataset["name"] in ("daily_kr", "daily_us", "returns"):
            markets = {"daily_kr": ["KR"], "daily_us": ["US"], "returns": ["KR", "US"]}[dataset["name"]]
            kind = "returns_behind" if dataset["name"] == "returns" else "chart_behind"
            groups = health_report.get("market_dates", {})
            if all(m in groups for m in markets):
                late = sum(groups[m]["counts"].get(kind, 0) for m in markets)
                dataset["checks"]["behind_counterpart"] = late
                if late:
                    dataset.update(delayed=True, success=None if dataset["success"] else dataset["success"])
        if dataset["name"] == "daily_kr":
            kr = read(Path("data/anchor.json"))["kr"]
            dataset["close_checked"] = iso(kr.get("close_checked"))
    if current and any(
        r["files"] and r["path"] not in {v["path"] for v in out} for r in current["datasets"]
    ):
        raise ValueError("데이터셋 소실 확인 필요")
    for dataset in out:
        status = dataset.get("health")
        if status in ("warn", "bad") and dataset.get("success"):
            dataset["success"] = None
    if current.get("datasets") != out or current.get("checked_at_kst") != checks_on:
        write(
            META / "manifest.json",
            dict(
                schema_version=1, generated_at=now, base_commit=tip, checked_at_kst=checks_on, datasets=out
            ),
        )
    print("데이터셋", len(out), "파일", sum(r["files"] for r in out))


if __name__ == "__main__":
    build()
