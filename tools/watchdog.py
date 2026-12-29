"""수집 지킴이 — 예약 실행이 빠졌거나, 실패했거나, 돌았는데 자료가 안 바뀐 수집을 찾아 다시 돌린다.
(2026-12-15: 미국 시가총액 예약이 12-12 뒤로 한 번도 안 돌아 카드가 12월 11일에 멈춰 있었다)

  python3 tools/watchdog.py          → 다시 돌릴 워크플로 파일 이름을 한 줄씩 (사유는 stderr)
  python3 tools/watchdog.py --json   → data/watchdog.json 에 쓸 점검 결과

한 워크플로를 하루(한국 날짜)에 지킴이가 3번 넘게 다시 돌리지는 않는다 — 휴장일처럼 새 자료가 원래 없는 날 끝없이 돌지 않게.
"""
import glob, json, os, re, subprocess, sys
from datetime import datetime, timedelta, timezone

try:
    from croniter import croniter
except ImportError:                         # 로컬 시험용
    croniter = None

KST = timezone(timedelta(hours=9))
NOW = datetime.now(timezone.utc)
TODAY_KST = NOW.astimezone(KST).date()
GRACE = timedelta(minutes=100)              # 예약 시각에서 이만큼 지나도 실행이 없으면 '빠짐'
SKIP = {"watchdog.yml"}
MAX_PER_DAY = 3


def jl(p):
    try:
        return json.load(open(p, encoding="utf-8"))
    except Exception:                       # noqa: BLE001
        return {}


def gh(args):
    r = subprocess.run(["gh"] + args, capture_output=True, text=True)
    return r.stdout if r.returncode == 0 else ""


def runs(wf, n=40):
    out = gh(["run", "list", "--branch", "main", "-w", wf, "-L", str(n), "--json", "status,conclusion,event,createdAt,databaseId"])
    try:
        rs = json.loads(out)
        if not isinstance(rs, list):
            return None
        for r in rs:
            if not all(k in r for k in ("status", "event", "conclusion", "createdAt")):
                return None
            r["t"] = datetime.strptime(r["createdAt"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
    except (ValueError, TypeError, KeyError):
        return None
    return rs


def day(s):
    try:
        return datetime.strptime(str(s)[:10], "%Y-%m-%d").date()
    except Exception:                       # noqa: BLE001
        return None


def last_weekday(d):
    while d.weekday() >= 5:
        d -= timedelta(days=1)
    return d


# 돌았는데도 자료 날짜가 그대로면 다시 — 자료 날짜로 확인할 수 있는 것
def data_stale():
    now_kst = NOW.astimezone(KST)
    out = {}
    us_due = last_weekday((now_kst - timedelta(hours=8)).date() - timedelta(days=1))
    us = day(jl("data/mcap_us.json").get("asof"))
    if us is None or us < us_due:
        out["collect_us_mcap.yml"] = "미국 시가총액 %s 기준 (있어야 할 날 %s)" % (us, us_due)
    kr_due = last_weekday((now_kst - timedelta(hours=18)).date())
    kr = day(jl("data/mcap.json").get("asof"))
    if kr is None or kr < kr_due:
        out["collect_mcap.yml"] = "국내 시가총액 %s 기준 (있어야 할 날 %s)" % (kr, kr_due)
    g = day(jl("data/rank_global.json").get("updated"))
    if g is None or g < (now_kst - timedelta(hours=9)).date():
        out["collect_global_rank.yml"] = "전 세계 자산 순위 %s (있어야 할 날 %s)" % (g, (now_kst - timedelta(hours=9)).date())
    return out


def main():
    want, report = {}, []
    stale = data_stale()
    for f in sorted(glob.glob(".github/workflows/*.yml")):
        wf = os.path.basename(f)
        if wf in SKIP:
            continue
        with open(f, encoding="utf-8") as stream:
            txt = stream.read()
        crons = re.findall(r"cron:\s*['\"]([^'\"]+)['\"]", txt)
        if not crons:
            continue
        rs = runs(wf)
        if rs is None:
            # API 장애를 예약 누락으로 오인해 수십 개의 작업을 재실행하지 않는다.
            print("::warning::%s 실행 목록 조회 실패 — 재실행 보류" % wf, file=sys.stderr)
            report.append(dict(workflow=wf, status="unknown"))
            continue
        busy = any(r["status"] != "completed" for r in rs)
        mine_today = sum(1 for r in rs if r["event"] == "workflow_dispatch" and r["t"].astimezone(KST).date() == TODAY_KST)
        why = None
        # 1) 예약 시각이 지났는데 그 뒤로 실행이 하나도 없다
        if croniter:
            prev = max(croniter(c, NOW - GRACE).get_prev(datetime) for c in crons).replace(tzinfo=timezone.utc)
            if not any(r["t"] >= prev - timedelta(minutes=5) for r in rs):
                why = "예약 실행 빠짐 (%s UTC 예정)" % prev.strftime("%m-%d %H:%M")
        # 2) 마지막 실행이 실패했다
        done = [r for r in rs if r["status"] == "completed"]
        if not why and done and done[0]["conclusion"] in ("failure", "timed_out", "startup_failure"):
            why = "마지막 실행 실패 (%s)" % done[0]["createdAt"]
        # 2-1) 두 번 연달아 취소 — 대개 시간 제한에 걸린 것 (2026-12-16~19 미국 주가: 나스닥 무응답으로 매번 1시간 넘김)
        if not why and len(done) >= 2 and all(r["conclusion"] == "cancelled" for r in done[:2]):
            why = "연달아 취소됨 — 시간 제한에 걸리는지 확인 필요 (%s)" % done[0]["createdAt"]
        # 3) 돌았는데 자료가 안 바뀌었다
        if not why and wf in stale:
            why = stale[wf]
        st = "ok"
        if why:
            if busy:
                st = "running"
            elif mine_today >= MAX_PER_DAY:
                st = "gave_up"
            else:
                # 예약 지연 직후 수동 재실행과 겹치지 않게 이번 주기에는 한 번만.
                recent = any(r["event"] == "workflow_dispatch" and
                             NOW - r["t"] < GRACE for r in rs)
                if recent:
                    st = "cooldown"
                else:
                    st = "rerun"
                    want[wf] = why
        report.append({"workflow": wf, "status": st, "why": why or "", "reruns_today": mine_today,
                       "last": done[0]["createdAt"] if done else None,
                       "last_ok": next((r["createdAt"] for r in done if r["conclusion"] == "success"), None)})
    return want, report


if __name__ == "__main__":
    want, report = main()
    if "--json" in sys.argv:
        succeeded = {r["workflow"]: r["last_ok"] for r in report
                     if r["status"] == "ok" and r["last_ok"] and r["last"] == r["last_ok"]}
        bad = [r for r in report if r["status"] == "gave_up"]
        json.dump({"checked": NOW.astimezone(KST).strftime("%Y-%m-%d %H:%M"), "rerun": [r for r in report if r["status"] == "rerun"],
                   "succeeded": succeeded, "cooldown": [r for r in report if r["status"] == "cooldown"],
                   "unknown": [r for r in report if r["status"] == "unknown"], "gave_up": bad, "running": [r for r in report if r["status"] == "running"], "total": len(report)},
                  open("data/watchdog.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    for w, why in want.items():
        print(w)
        print("  다시 돌림: %s — %s" % (w, why), file=sys.stderr)
    for r in report:
        if r["status"] == "gave_up":
            print("::warning::%s 오늘 %d번 다시 돌렸는데도 안 됨 — %s" % (r["workflow"], r["reruns_today"], r["why"]), file=sys.stderr)
