"""시험 경계는 임시 폴더. 수치는 기존 실적 파일에서 읽고 API 형식만 모의한다."""
from datetime import datetime,timezone
import hashlib,json,sys,tempfile,unittest
from unittest.mock import patch
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from tools import history_archive as ha,source_inbox as inbox
from history_capture import comparative,sec_history
import source_capture as cap
import collect_us

def data(path):
    return json.loads((ROOT/"data"/path).read_bytes())

class History(unittest.TestCase):
    def test_comparative(self):
        a=next(r for r in data("005930.json")["annual"] if r["p"]==2025)
        amounts=[int(round(a[k]*1e8)) for k in ["rev","op"]]
        fact=dict(year="2026",currency="KRW",receipt="20261116001482",fs="CFS",report="11014")
        row=dict(sj_div="IS",currency="KRW",account_id="ifrs-full_Revenue",
                 frmtrm_q_amount=str(amounts[0]),frmtrm_amount="0")
        self.assertEqual(comparative(fact,[row],cap.clean_number)[0]["values"],{"rev":amounts[0]})
        self.assertEqual(comparative(fact,[row,dict(row,frmtrm_q_amount="0")],cap.clean_number),[])
        self.assertEqual(comparative(fact,[dict(row,currency="USD")],cap.clean_number),[])
        self.assertEqual(comparative(fact,[dict(row,frmtrm_q_amount="")],cap.clean_number),[])
        self.assertEqual(comparative(fact,[dict(row,frmtrm_q_amount="0")],cap.clean_number)[0]["values"]["rev"],0)
        self.assertEqual(comparative(fact,[dict(row,sj_div="CF",account_id="ifrs-full_CashFlowsFromUsedInOperatingActivities")],cap.clean_number),[])
    def test_sec_and_inbox(self):
        c=data("us/AAPL.json")
        revenue=next(r["rev"] for r in c["annual"] if r["p"]==2025)
        unit=dict(end="2025-09-27",start="2024-09-29",form="10-K",filed="2025-10-31",fy=2025,fp="FY",
                  val=int(revenue*1e6),accn="0000320193-25-000079")
        facts={"cik":320193,"facts":{"us-gaap":{"Revenues":{"units":{"USD":[unit,dict(unit,end="2024-09-28",start="2023-10-01",val=0)]}}}}}
        self.assertEqual(sec_history(facts,1),[])
        rows=sec_history(facts,320193)
        self.assertEqual(rows[0]["values"]["rev"],unit["val"])
        self.assertEqual(rows[0]["t"],"2025Y")
        self.assertEqual(len(rows),1)
        for bad in [dict(rows[0],url="x"),dict(rows[0],values={"rev":True}),dict(rows[0],basis="OFS")]:
            with self.assertRaises(ValueError):ha.check("US","0000320193",[bad])
        with tempfile.TemporaryDirectory() as root,patch.object(ha,"BASE",Path(root)/"history"),patch.object(inbox,"LEDGER",Path(root)/"usage.json"):
            obj=inbox.Inbox()
            when="2026-12-29T00:00:00+00:00"
            for n in range(2):
                obj.consume(str(n),"collect_us",when,[[when,"history",["US","0000320193",rows]]])
            obj.finish(datetime.now(timezone.utc))
            target=ha.BASE/"US/0000320193.json"
            self.assertEqual(inbox.read(ha.BASE/"index.json")["files"]["US/0000320193.json"],hashlib.sha256(target.read_bytes()).hexdigest())
            self.assertEqual(len(next(iter(inbox.read(target)["versions"].values()))),1)
            with patch.object(cap,"_known_history",return_value=inbox.read(target)["versions"]),patch.object(cap,"emit") as emit:
                cap._send_history("US","0000320193",rows)
                emit.assert_not_called()
    def test_same_request(self):
        with patch.object(collect_us,"fetch_facts",return_value=None) as f:
            self.assertEqual(collect_us.collect_one("AAPL",{"cik":"0000320193","name":"AAPL"})[0],None)
            self.assertEqual(f.call_count,1)
if __name__=="__main__":unittest.main()
