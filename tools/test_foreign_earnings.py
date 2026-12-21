"""공시 열·통화·기간 처리. 원격 수집 없이 실행한다."""
from datetime import date, timedelta
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import collect as C
import collect_flow as F
from data_checks import financial_issue
import foreign_earnings as fx


def quotes():
    first = date(2024, 1, 1)
    return {first + timedelta(days=i): dict(KRW=1200, JPY=120, CNY=6, GBP=0.6)
            for i in range(1100)}


def report(src, value, unit="JPY"):
    return dict(currency=unit, fs="CFS", src=src, balance={}, dividend={},
                income={k: value for k in fx.INCOME})


class FilingTest(unittest.TestCase):
    def test_ytd(self):
        rows = [dict(sj_div="IS", currency="KRW", rcept_no="20261130001517",
                     account_id=key, thstrm_amount="100000000", thstrm_add_amount=amount)
                for key, amount in [("ifrs-full_Revenue", "200000000"),
                                    ("dart_OperatingIncomeLoss", "0"),
                                    ("ifrs-full_ProfitLoss", "-100000000")]]
        self.assertEqual(C.reported_ytd(rows), dict(src="20261130001517", rev=2, op=0, ni=-1))
        rows[1].pop("thstrm_add_amount")
        self.assertIsNone(C.reported_ytd(rows))
        rows[1].update(thstrm_add_amount="0", rcept_no="20261130001518")
        self.assertIsNone(C.reported_ytd(rows))

    def test_off_cycle(self):
        # 2월 결산의 마지막 분기는 전년 11월 누적과 같은 사업연도다.
        r = report("20260528000907", 500000000)
        prev = report("20260101000001", 100000000)
        prev["cum"] = {k: 350000000 for k in fx.INCOME}
        reports = {(2026, 2): r, (2025, 11): prev}
        a, q = fx.assemble("950170", reports, quotes())
        self.assertEqual((a[0]["rev"], q[-1]["rev"], q[-1]["q"], q[-1]["end_month"]), (50, 15, 1, 2))
        prev["fs"] = "OFS"
        self.assertEqual(len(fx.assemble("950170", reports, quotes())[1]), 1)
        r = report("20260923000617", 772351, "GBP")
        _, q = fx.assemble("950250", {(2026, 7): r}, quotes())
        self.assertEqual((q[0]["fq"], q[0]["rev"]), (1, 15.4))

    def test_missing_rate_and_currency(self):
        with self.assertRaises(ValueError):
            fx.rates({}, "JPY", *fx.bounds(2026, 2, 3))
        with self.assertRaises(ValueError):
            fx.assemble("950170", {(2026, 2): report("20260528000907", 1, "GBP")}, quotes())
        with self.assertRaises(ValueError):
            fx.assemble("950170", {(2026, 3): report("20260528000907", 1)}, quotes())

    def test_period_average(self):
        daily = quotes()
        daily[date(2026, 2, 27)]["KRW"] = 2400
        daily.pop(date(2026, 2, 28))
        average, close = fx.rates(daily, "JPY", *fx.bounds(2026, 2, 12))
        self.assertEqual(close, 20)
        self.assertAlmostEqual(average, 10 + 10 / 364)

    def test_flow(self):
        v = dict(start="2026-06-01", end="2026-08-31", rev=200000000, op=0, ni=-100000000,
                 cum_segs=[["다른 기간", 10]])
        with patch.object(fx, "daily", quotes):
            flow = F.converted_flow(v, "JPY", "JPY")
            self.assertEqual((flow["rev"], flow["op"], flow["ni"]), (2e9, 0, -1e9))
            self.assertNotIn("cum_segs", flow)
            with self.assertRaises(ValueError):
                F.converted_flow(v, "KRW", "JPY")

    def test_data_guard(self):
        row = dict(y=2026, q=3, rev=10, ytd=dict(src="20261130001517", rev=24, op=0, ni=-1))
        self.assertFalse(financial_issue(dict(quarterly=[row]), {}))
        for change in [dict(q=4), dict(rev=30), dict(ytd=dict(row["ytd"], ni=None))]:
            self.assertTrue(financial_issue(dict(quarterly=[dict(row, **change)]), {}))
        self.assertTrue(financial_issue(dict(code="950170", report_currency="JPY", fy_end=3), {}))

    def test_api_path(self):
        def fetch(corp, year, tag, native):
            self.assertEqual(native, "GBP")
            if year != 2026 or tag not in ("11011", "11013"):
                return None
            return [dict(sj_div="IS", currency="GBP", fs_div="CFS",
                         rcept_no="20260923000617" if tag == "11013" else "20260819000383",
                         account_id=k, thstrm_amount=str(v))
                    for k, v in [("ifrs-full_Revenue", 772351), ("dart_OperatingIncomeLoss", 0),
                                 ("ifrs-full_ProfitLoss", -1000000)]]
        with patch.object(fx, "daily", quotes), patch.object(C, "api_get", return_value={"acc_mt": "04"}), \
                patch.object(C, "fetch_fs", fetch), patch.object(C, "fetch_dividend", return_value={}):
            a, q = fx.collect(C, "950250", "test", 2026)
            self.assertEqual((a[0]["op"], q[0]["ni"], q[0]["end_month"]), (0, -20, 7))


if __name__ == "__main__":
    unittest.main()
