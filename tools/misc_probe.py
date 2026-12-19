"""시험 (출력만): 스페이스X SEC 영업이익·매출 전체 항목"""
import json, os, sys
sys.argv = ['x']
sys.path.insert(0, os.getcwd())
import collect_us as U
f = json.loads(U.get("https://data.sec.gov/api/xbrl/companyfacts/CIK0001181412.json"))
g = f["facts"]["us-gaap"]
for k in ("OperatingIncomeLoss", "RevenueFromContractWithCustomerExcludingAssessedTax", "NetIncomeLoss", "CostsAndExpenses", "OperatingExpenses"):
    for x in (g.get(k) or {}).get("units", {}).get("USD", []):
        print("##", k, x.get("form"), x.get("fy"), x.get("fp"), x.get("start"), x.get("end"), x.get("val"), x.get("accn"), x.get("filed"), flush=True)
