"""수집 안전장치의 오프라인 회귀 점검. 실행: python3 -I tools/test_data_checks.py"""
from datetime import date
from pathlib import Path
from unittest.mock import patch
import copy
import json
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import collect as C
import collect_anchor as A
import collect_holders as H
import collect_prices as R
import data_checks as Q


class Checks(unittest.TestCase):
    def test_distinct_reports(self):
        a = dict(rcept_no="20250414001082", stlm_dt="2025-01-31")
        b = dict(rcept_no="20250611000555", stlm_dt="20250331")
        self.assertEqual(H.select_report([b, a, b], ""), ("2025-03-31", b["rcept_no"], [b, b]))
        self.assertIsNone(H.select_report([a, dict(b, stlm_dt="")], "2025-12-31"))
        self.assertIsNone(H.select_report([dict(a, stlm_dt="2025-12-31")], ""))

    def test_major_only(self):
        m = dict(n="이태용", sh=975226, pct=27.91)
        d = dict(major=[m, dict(n="기타 주주", sh=2081842, pct=59.57)])
        self.assertTrue(Q.holder_issue(d))
        self.assertEqual(H.clean(d)["major"], [m])
        self.assertFalse(Q.holder_issue(d))
        self.assertTrue(Q.holder_issue(dict(major=[m, m])))
        self.assertTrue(Q.holder_issue(dict(major=[m, dict(n="합산 오류", pct=80)])))

    def test_fx(self):
        rows = [dict(currency="USD", thstrm_amount="10", frmtrm_amount="5"),
                dict(currency="KRW", thstrm_amount="10")]
        original = copy.deepcopy(rows)
        with patch.object(C, "_FX_AVG", {2025: 1400}):
            with self.assertRaises(ValueError):
                C.to_krw(rows, 2025)
        self.assertEqual(original, rows)
        with patch.object(C, "_FX_AVG", {2025: 1400, 2024: 1300}):
            C.to_krw(rows, 2025)
            C.to_krw(rows, 2025)
        self.assertEqual(float(rows[0]["thstrm_amount"]), 14000)
        self.assertEqual(float(rows[0]["frmtrm_amount"]), 6500)
        self.assertEqual(rows[1], original[1])

    def test_annual(self):
        ds = dict(annual=[dict(p=2025, rev=1293.47)],
                  quarterly=[dict(y=2025, q=i, rev=v) for i, v in enumerate([304.8,327.9,325.8,334.3],1)])
        self.assertFalse(Q.annual_issues(ds))
        bad = dict(ds, annual=[dict(p=2025,rev=1.3)])
        self.assertEqual(Q.annual_issues(bad), {2025:"단위"})
        self.assertTrue(Q.financial_issue(bad, {}))
        self.assertTrue(Q.financial_issue(dict(annual=ds["annual"]*2), {}))
        self.assertTrue(Q.financial_issue(dict(annual=ds["annual"]), ds))
        self.assertTrue(Q.financial_issue(dict(annual=[dict(p=i,rev=v) for i,v in enumerate([10,11,10,10000])]), {}))

    def test_events(self):
        rows = [("20251230",342),("20260108",342),("20260109",3420),("20261217",1050)]
        expected = [(t,3420) for t,v in rows[:3]] + rows[3:]
        for r in (rows, expected):
            self.assertEqual(Q.adjust_events("266170", r, A.actions()), expected)
        self.assertEqual(Q.adjust_events("122630", rows, A.actions()), rows)
        self.assertEqual(Q.adjust_events("266170", rows[:-2]+rows[-1:], A.actions()), rows[:-2]+rows[-1:])

    def test_monthly_reverse_split(self):
        # 네이버 월봉의 첫 시가와 종가. 기말 수익률은 마지막 월봉 종가에 따라 바뀐다.
        rows = [["날짜","시가","고가","저가","종가"],["20251230",300,345,255,342],
                ["20260130",3420,4255,2400,2990],["20261221",0,0,0,1050]]
        for start in (342,3420):
            rows[1][-1] = start
            with patch.object(R, "get_text", return_value=(json.dumps(rows),None)):
                self.assertEqual(R.from_naver("266170")[0]["2026"], -69.3)
        with patch.object(R, "get_text", return_value=(json.dumps(rows[:-1]),None)):
            self.assertEqual(R.from_naver("266170")[0]["2026"], -12.57)

    def test_chart(self):
        for bad in [[], [[20250229,2]], [[20251230,0]], [[20251230,2]]*2]:
            self.assertFalse(Q.valid_chart(dict(d=bad)))
        rows = [("202612%d"%t, 1050) for t in range(10,19)]
        base = date(2026,12,18)
        with tempfile.TemporaryDirectory() as tmp, patch.object(A,"CHART_DIR",tmp), patch("fix_close.fix"):
            self.assertFalse(A.usable_chart("266170",base))
            self.assertTrue(A.write_chart("266170",rows,base))
            self.assertTrue(A.usable_chart("266170",base))
            self.assertFalse(A.write_chart("266170",rows[:-1],base))
            self.assertFalse(A.write_chart("266170",rows[-5:],base))
            self.assertFalse(A.usable_chart("266170",date(2027,1,10)))
            self.assertEqual(len(json.loads((Path(tmp)/"266170.json").read_text())["d"]),9)

    def test_returns(self):
        chart = {"d":[[20251230,7590],[20261217,5940]]}
        item = dict(years={"2025":0.0,"2026":5.14},asof="2026-12-17")
        prices = dict(chart["d"])
        run = lambda a,b: R.crosscheck_kr("351020",copy.deepcopy(item),item,lambda *args:(a,b),chart)
        self.assertEqual(run(prices,{}),item)
        self.assertEqual(run(prices,{**prices,20261217:5941}),item)
        reviewed = run(prices,prices)
        self.assertEqual(reviewed["years"],{"2025":0.0,"2026":-21.74})
        self.assertEqual(R.crosscheck_kr("351020",copy.deepcopy(item),reviewed,None,{}),reviewed)
        self.assertEqual(R.crosscheck_kr("351020",dict(item,years={"2026":1}),reviewed,None,{}),reviewed)
        self.assertIsNone(Q.comparable_return(dict(item,asof="2026-12-18"),chart))
        later = dict(years={"2025":0,"2026":-11,"2027":1},asof="2027-01-05")
        self.assertEqual(R.crosscheck_kr("351020",later,reviewed,None,{})["years"]["2026"],-11)


if __name__ == "__main__":
    unittest.main()
