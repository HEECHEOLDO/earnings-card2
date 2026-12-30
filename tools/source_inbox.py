"""main에서 생성된 확장 산출물만 읽는 단일 작성자. 외부 금융 API를 호출하지 않는다."""

from collections import Counter, defaultdict
from datetime import date, datetime, timedelta, timezone
import hashlib
import io
import json
from pathlib import Path
import re
import subprocess
import sys
import zipfile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import source_capture as cap
from tools import history_archive

KST = timezone(timedelta(hours=9))
REPO = "HEECHEOLDO/earnings-card2"
LIMITS = {"dart": 20000, "fsc": 10000, "bls": 25}
# 기본 설정의 합계(하루 일괄 상한 아님). 미계측 필수 작업이 있으면 신규 호출을 허용하지 않는다.
RESERVE = {"dart": 12000 + 3000 + 2500 + 1500 + 1000 + 5000 + 4500 + 60}
LEDGER = Path("data/metadata/usage.json")
MAX_ZIP = 24 * 1024**2


def safety(limit, used, remaining, required, complete):
    """공급자 잔여량, 필수 예산, 시점별 전체 계측을 모두 알 때만 선택 호출 여유를 산정."""
    if (
        not complete
        or None in (limit, used, remaining, required)
        or min(limit, used, remaining, required) < 0
    ):
        return 0
    used = max(used, limit - remaining)
    room = max(0, limit * 90 // 100 - used - required)
    return room // 2 if used * 10 >= 8 * limit else room


def read(path, default=None):
    return json.loads(path.read_bytes()) if path.is_file() else default


def write(path, d):
    b = (
        json.dumps(d, ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False) + "\n"
    ).encode()
    if len(b) >= 20 * 1024**2:
        raise ValueError("분할 저장 필요")
    if not path.exists() or path.read_bytes() != b:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.with_suffix(".tmp").write_bytes(b)
        path.with_suffix(".tmp").replace(path)


def valid(test):
    if not test:
        raise ValueError("산출물 확인 필요")


def check_item(kind, b):
    corp, code = b["corp"], b["code"]
    valid(re.fullmatch("[0-9]{8}", corp) and (code is None or re.fullmatch("[0-9][A-Z0-9]{5}", code)))
    keys = {"corp", "code"}
    if kind == "profile":
        valid(
            set(b) == keys | {"corp_name", "corp_cls", "induty_code", "acc_mt"}
            and cap.public_text(b["corp_name"])
        )
        valid(
            re.fullmatch("[0-9]{0,8}", b["induty_code"] or "")
            and b["corp_cls"] in ("Y", "K", "N", "E", None)
        )
        valid(b["acc_mt"] is None or re.fullmatch("0[1-9]|1[0-2]", b["acc_mt"]))
        return
    keys.add("receipt")
    valid(re.fullmatch("[0-9]{14}", b["receipt"]))
    if kind == "shares":
        valid(
            set(b) == keys | {"end", "kind", "issued", "treasury", "float"}
            and b["kind"] in ("보통주", "우선주")
        )
        if b["end"]:
            date.fromisoformat(b["end"])
        valid(
            all(
                v is None or type(v) is int and 0 <= v <= b["issued"]
                for v in [b["issued"], b["treasury"], b["float"]]
            )
        )
        valid(
            b["issued"] is not None
            and (None in (b["treasury"], b["float"]) or b["issued"] - b["treasury"] == b["float"])
        )
    elif kind == "disclosures":
        valid(set(b) == keys | {"filed", "title", "events", "correction"} and cap.public_text(b["title"]))
        valid(b["events"] and all(e in cap.EVENTS for e in b["events"]) and type(b["correction"]) is bool)
        valid(date.fromisoformat(b["filed"]).isoformat() == b["filed"])
    else:
        valid(kind == "fundamentals" and set(b) == keys | {"year", "report", "fs", "currency", "values"})
        valid(
            re.fullmatch("20[0-9]{2}", b["year"])
            and b["report"] in cap.REPORTS
            and b["fs"] in ("CFS", "OFS")
            and re.fullmatch("[A-Z]{3}", b["currency"])
        )
        valid(b["values"])
        for span, row in b["values"].items():
            valid(row)
            for key, n in row.items():
                valid(key in cap.FIELD_GROUP)
                group = cap.FIELD_GROUP[key]
                spans = (
                    ["instant"]
                    if group == "BS"
                    else ["annual"]
                    if b["report"] == "11011"
                    else (["ytd"] if group == "CF" else ["quarter", "ytd"])
                )
                valid(span in spans and (n is None or cap.clean_number(n) == n))


def check_day(b):
    day = date.fromisoformat(b["day"])
    valid(type(b["target"]) is int)
    valid(set(b) == {"items", "target", "day"} and 1500 <= len(b["items"]) <= b["target"] <= 10000)
    path = Path("data/krx") / (day.strftime("%Y%m%d") + ".json")
    official = read(path, {})
    if official.get("naver") or not official.get("c"):
        return None
    if len(official["c"]) != b["target"]:
        raise ValueError("공식 기준일의 종목 수가 다름")
    for code, row in b["items"].items():
        valid(re.fullmatch("[A-Z0-9]{6}", code) and len(row) == 10 and official["c"].get(code) == row[0])
        keys = [
            "clpr",
            "mkp",
            "hipr",
            "lopr",
            "trqu",
            "trPrc",
            "lstgStCnt",
            "mrktTotAmt",
            "mrktCtg",
            "isinCd",
        ]
        valid(cap.price_values(dict(zip(keys, row))) == row[1:])
    return {
        "day": b["day"],
        "target": b["target"],
        "columns": cap.COLUMNS,
        "close_path": str(path),
        "close_sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
        "source": "금융위원회 주식시세정보 V3 · 한국거래소",
        "currency": "KRW",
        "adjusted": False,
        "official": True,
        "items": {k: v[1:] for k, v in b["items"].items()},
    }


def gh(path):
    return subprocess.check_output(
        ["gh", "api", "repos/" + REPO + "/actions/" + path], timeout=60, stderr=subprocess.DEVNULL
    )


def artifacts(cut):
    for p in range(1, 11):
        rows = json.loads(gh("artifacts?per_page=100&page=" + str(p)))["artifacts"]
        for a in rows:
            m = re.fullmatch(r"source-v1-([a-z0-9_]+)(?:-(?:kr|us))?-(\d+)", a["name"])
            src = a.get("workflow_run") or {}
            if (
                m
                and not a["expired"]
                and a["created_at"] >= cut
                and src.get("head_branch") == "main"
                and src.get("head_repository_id") == src.get("repository_id")
            ):
                yield a, m[1]
        if len(rows) < 100 or rows[-1]["created_at"] < cut:
            return
    raise RuntimeError("산출물 목록 페이지 초과")


def download(a, job):
    run = json.loads(gh("runs/" + str(int(a["workflow_run"]["id"]))))
    valid(
        run["event"] in ("schedule", "workflow_dispatch", "push")
        and run["head_branch"] == "main"
        and run["head_repository"]["full_name"] == REPO
        and run["path"] == ".github/workflows/" + job + ".yml"
    )
    valid(a["size_in_bytes"] <= MAX_ZIP)
    buf = gh("artifacts/" + str(int(a["id"])) + "/zip")
    valid(len(buf) <= MAX_ZIP and a.get("digest") == "sha256:" + hashlib.sha256(buf).hexdigest())
    with zipfile.ZipFile(io.BytesIO(buf)) as z:
        valid(0 < len(z.infolist()) <= 200 and sum(i.file_size for i in z.infolist()) <= 128 * 1024**2)
        for i in z.infolist():
            valid(re.fullmatch(r"part-\d+\.jsonl", i.filename))
            with z.open(i) as file:
                for line in file:
                    valid(len(line) < 3000000)
                    yield json.loads(line)


class Inbox:
    def __init__(self):
        self.files = {}
        self.state = read(LEDGER, {"schema": 1, "artifacts": {}})
        self.review = Counter()
        self.period = {}
        for p in Path("data/flow").glob("[0-9]?????.json"):
            row = read(p)
            if re.fullmatch("[0-9]{14}", str(row.get("src", ""))):
                a, b = row.get("start"), row.get("end")
                if a and b and a <= b and p.stem == row.get("code"):
                    self.period[p.stem, row["src"]] = (a, b)

    def store(self, path, key, record, when, source):
        if path not in self.files:
            self.files[path] = read(path, {"schema": 1, "source": source, "versions": {}})
        versions = self.files[path]["versions"].setdefault(key, [])
        if not versions or (
            versions[-1]["data"] != record
            and not any(v["data"] == record and v["observed"] == when for v in versions)
        ):
            if versions and when < versions[-1]["observed"] and any(v["data"] == record for v in versions):
                return
            versions.append({"observed": when, "data": record})
            versions.sort(key=lambda v: v["observed"])

    def accept(self, when, kind, b):
        day = when[:10]
        if kind == "identity":
            valid(b and len(b) < 20000)
            path = Path("data/profile/mapping.json")
            for corp, code in b.items():
                valid(re.fullmatch("[0-9]{8}", corp) and re.fullmatch("[0-9][A-Z0-9]{5}", code))
                self.store(path, corp, code, when, "금융감독원 OpenDART corpCode")
            return
        if kind == "ohlcv":
            d = check_day(b)
            if not d:
                self.review["unmatched_close"] += 1
                return
            if len(d["items"]) < d["target"]:
                self.review["price_rows_held"] += d["target"] - len(d["items"])
            path = Path("data/ohlcv") / b["day"][:4] / (b["day"] + ".json")
            prior = read(path)
            if prior and not prior["items"].keys() <= d["items"].keys():
                self.review["shrunk"] += 1
                return
            if prior and {k: v for k, v in prior.items() if k not in ("observed", "schema")} == d:
                return
            if prior and (
                prior["close_sha256"] != d["close_sha256"]
                or any(d["items"][k] != v for k, v in prior["items"].items())
            ):
                self.review["changed_official"] += 1
                return
            write(path, dict(d, observed=when, schema=1))
            return
        check_item(kind, b)
        corp = b["corp"]
        year = b.get("year") or b.get("filed", day)[:4]
        key = corp + ":" + b.get("receipt", "")
        if kind == "profile":
            key = corp
        if kind == "fundamentals":
            key += ":" + b["report"] + ":" + b["fs"]
            start, end = self.period.get((b["code"], b["receipt"]), (None, None))
            if start and end:
                days = (date.fromisoformat(end) - date.fromisoformat(start)).days
                if days < 0 or days > 380:
                    raise ValueError
                quarter = start if 75 <= days <= 105 and b["report"] != "11011" else None
                annual = start if days >= 330 and b["report"] == "11011" else None
            else:
                annual = quarter = None
            b = dict(b, period_end=end, quarter_start=quarter, period_start=annual)
        if kind == "shares":
            key += ":" + b["kind"]
            year = b["receipt"][:4]
        if kind == "disclosures":
            b = dict(
                b,
                url="https://dart.fss.or.kr/dsaf001/main.do?rcpNo=" + b["receipt"],
                filed_time=None,
                effective=None,
                amount=None,
                quantity=None,
            )
        path = Path("data") / kind / year / (corp[-2:] + ".json")
        self.store(path, key, b, when, "금융감독원 OpenDART")

    def consume(self, aid, job, created, rows):
        if aid in self.state["artifacts"]:
            return
        totals = defaultdict(Counter)
        for raw in rows:
            try:
                when, kind, b = raw
                dt = datetime.fromisoformat(when)
                valid(dt.utcoffset() == timedelta(0) and dt.isoformat(timespec="seconds") == when)
                if kind == "review":
                    self.review["capture"] += 1
                elif kind == "history":
                    valid(isinstance(b,list) and len(b)==3 and (job=="collect_us")== (b[0]=="US"))
                    history_archive.merge(self,when,b)
                elif kind == "usage":
                    provider, script, event = b
                    valid(
                        provider in cap.PROVIDERS
                        and re.fullmatch("[A-Za-z0-9_]{1,40}", script)
                        and event in ("attempt", "retry", "hit", "failure", "limited", "empty")
                    )
                    key = dt.astimezone(KST).date().isoformat() + "/" + provider + "/" + script
                    totals[key][event] += 1
                else:
                    self.accept(when, kind, b)
            except (StopIteration, KeyError, ValueError, TypeError, IndexError, AttributeError):
                self.review["invalid"] += 1
        self.state["artifacts"][aid] = {"job": job, "created": created, "counts": dict(totals)}

    def check_runs(self, now):
        # 취소나 강제 종료로 계측물이 없었던 실행을 0회로 계산하지 않는다.
        known = {a.get("run") for a in self.state["artifacts"].values()}
        jobs = {p.name for p in Path(".github/workflows").glob("*.yml") if "source-v1-" in p.read_text()}
        missing = {}
        latest = {}
        since = (now - timedelta(days=2)).strftime("%Y-%m-%dT%H:%M:%SZ")
        for page in range(1, 6):
            runs = json.loads(
                gh("runs?branch=main&per_page=100&created=%3E%3D" + since + "&page=" + str(page))
            )["workflow_runs"]
            for r in runs:
                name = Path(r["path"]).name
                attempt = str(int(r["id"])) + "-" + str(int(r["run_attempt"]))
                if name in jobs and r["status"] == "completed":
                    latest.setdefault(
                        Path(name).stem,
                        dict(
                            id=int(r["id"]),
                            conclusion=r["conclusion"],
                            updated=r["updated_at"],
                            observed=attempt in known,
                        ),
                    )
                if name in jobs and r["status"] == "completed" and attempt not in known:
                    missing[attempt] = [name, r["conclusion"]]
            if len(runs) < 100:
                break
        self.state["unobserved_48h"] = missing
        self.state["last_runs_48h"] = latest

    def finish(self, now):
        for path, obj in self.files.items():
            write(path, obj)
        history_archive.publish_index(self.files, read, write)
        cut = (now - timedelta(days=35)).isoformat()[:10]
        self.state["artifacts"] = {k: v for k, v in self.state["artifacts"].items() if v["created"] >= cut}
        totals = defaultdict(Counter)
        for a in self.state["artifacts"].values():
            for key, v in a["counts"].items():
                day, provider, script = key.split("/")
                totals[day + "/" + provider].update(v)
        for key, row in totals.items():
            row["calls"] = row["attempt"] + row["retry"]
        self.state.update(
            updated=now.isoformat(timespec="seconds"),
            daily=dict(totals),
            review=dict(self.review),
            policies={
                k: dict(
                    reference_limit=LIMITS.get(k),
                    reserved=RESERVE.get(k),
                    reset=None,
                    remaining=None,
                    complete=False,
                    extra=safety(LIMITS.get(k), None, None, RESERVE.get(k), False),
                )
                for k in cap.PROVIDERS
            },
        )
        write(LEDGER, self.state)


def main():
    now = datetime.now(timezone.utc)
    inbox = Inbox()
    cut = (now - timedelta(days=7)).strftime("%Y-%m-%dT%H:%M:%SZ")
    new = [(a, j) for a, j in artifacts(cut) if str(a["id"]) not in inbox.state["artifacts"]]
    for a, job in sorted(new, key=lambda x: x[0]["created_at"])[:120]:
        try:
            inbox.consume(str(a["id"]), job, a["created_at"], download(a, job))
            record = inbox.state["artifacts"][str(a["id"])]
            record["run"] = str(int(a["workflow_run"]["id"])) + "-" + a["name"].split("-")[-1]
        except (ValueError, subprocess.SubprocessError, zipfile.BadZipFile, KeyError):
            inbox.review["retry_artifact"] += 1
    history_archive.snapshots(inbox, now.isoformat(timespec="seconds"))
    inbox.check_runs(now)
    if len(new) > 120:
        inbox.review["deferred"] = len(new) - 120
    if inbox.review:
        print("::warning::확장 항목 검토 필요", dict(inbox.review))
    inbox.finish(now)


if __name__ == "__main__":
    main()
