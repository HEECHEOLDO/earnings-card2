"""시험 (출력만, probe 가지에서만): SEC companyconcept 에서 영업이익(OperatingIncomeLoss)·세전이익 연간 값을 출력한다.
입력: CODES 환경 변수 — 미국 티커를 빈칸으로. CIK 는 data/us/<티커>.json 에서 읽는다.
"""
import os, json, time, urllib.request, ssl
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = {"User-Agent": "fincard personal project heecheoldo@gmail.com", "Accept": "application/json"}
CTX = ssl.create_default_context()
TAGS = ["OperatingIncomeLoss",
        "IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest",
        "IncomeLossFromContinuingOperationsBeforeIncomeTaxesMinorityInterestAndIncomeLossFromEquityMethodInvestments"]


def annual(cik, tag):
    u = "https://data.sec.gov/api/xbrl/companyconcept/CIK%010d/us-gaap/%s.json" % (int(cik), tag)
    try:
        b = urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=20, context=CTX).read()
    except Exception as e:  # noqa: BLE001
        return {"err": str(e)[:40]}
    d = json.loads(b)
    out = {}
    for r in (d.get("units") or {}).get("USD") or []:
        if r.get("form") not in ("10-K", "10-K/A") or not r.get("start") or not r.get("end"):
            continue
        days = (time.mktime(time.strptime(r["end"], "%Y-%m-%d")) - time.mktime(time.strptime(r["start"], "%Y-%m-%d"))) / 86400
        if 350 <= days <= 380:
            out[r["end"]] = [r["val"], r.get("filed"), r.get("fy")]
    return out


def one(t):
    try:
        d = json.load(open(os.path.join(ROOT, "data", "us", t + ".json"), encoding="utf-8"))
        cik = d.get("cik")
        cik = cik[0] if isinstance(cik, list) else cik
    except Exception:  # noqa: BLE001
        cik = None
    if not cik:
        print("## E sec %s cik 없음" % t, flush=True); return
    o = {}
    for tag in TAGS:
        o[tag[:24] + tag[-12:]] = annual(cik, tag)
        time.sleep(0.25)
    print("## V sec %s %s" % (t, json.dumps(o, separators=(",", ":"))), flush=True)


ts = os.environ.get("CODES", "").split()
with ThreadPoolExecutor(3) as ex:
    list(ex.map(one, ts))
