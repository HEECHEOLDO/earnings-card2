"""유튜브 광고 문맥이 XBRL 인스턴스에 어떻게 적혀 있는지 본다 (시험)"""
import os, re, sys
sys.argv = ['x']; sys.path.insert(0, os.getcwd())
import collect_us as U
from collect_flow import _us_files
sub = U.get_json(U.SEC_SUBMIT % "0001652044")
rc = sub["filings"]["recent"]
i = rc["form"].index("10-Q")
t = _us_files(1652044, rc["accessionNumber"][i])[0]
print("길이", len(t), rc["accessionNumber"][i])
for m in list(re.finditer(r"YouTube", t))[:6]:
    print("---", t[max(0, m.start() - 600):m.start() + 200].replace("\n", " "))
k = t.find("RevenueFromContractWithCustomerExcludingAssessedTax")
print("=== 사실", t[k - 100:k + 300])
