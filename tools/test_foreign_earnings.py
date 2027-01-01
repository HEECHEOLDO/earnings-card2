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


class OtherCurrencyTest(unittest.TestCase):
    """달러 외 외화 공시(위안·홍콩달러)도 원화로 바꾸고, 예전 미환산 행만 근거가 있을 때 교체한다."""

    def blob(self):
        import io
        import zipfile
        days = [date(2020, 1, 1) + timedelta(days=i) for i in range(366)]
        text = "Date,USD,HKD,KRW,\n" + "".join(
            "%s,1.1,%s,%s,\n" % (d.isoformat(), "N/A" if d == date(2020, 5, 5) else "8.5",
                                 1292 if d.month < 7 else 1326) for d in reversed(days))
        out = io.BytesIO()
        with zipfile.ZipFile(out, "w") as z:
            z.writestr("eurofxref-hist.csv", text)
        return out.getvalue()

    def test_cross_rate_average(self):
        table = fx.cross_rates(self.blob(), "HKD")
        self.assertNotIn(date(2020, 5, 5), table)
        with patch.object(fx, "_ecb_zip", self.blob):
            fx.yearly_average.cache_clear()
            avg = fx.yearly_average("HKD", 2020)
        first = sum(1 for d in table if d.month < 7)
        self.assertAlmostEqual(avg, (first * 1292 + (len(table) - first) * 1326) / 8.5 / len(table))
        for bad in ("CNY", "KRW", "EUR"):
            with self.assertRaises(ValueError):
                fx.cross_rates(self.blob(), bad)
        with self.assertRaises(ValueError):
            fx.rates(table, "HKD", date(2019, 1, 1), date(2019, 12, 31))
        fx.yearly_average.cache_clear()

    def test_fetch_and_rows(self):
        rows = [dict(sj_div="IS", currency="HKD", account_id="ifrs-full_Revenue", rcept_no="20210318001249",
                     thstrm_amount="742445216", frmtrm_amount="700000000")]
        res = {"status": "000", "list": rows}
        rate = {2020: 152.0, 2019: 148.0}
        C._fs_cache.clear()
        with patch.object(C, "api_get", return_value=res), \
                patch.object(fx, "yearly_average", lambda ccy, y: rate[y]):
            fs = C.fetch_fs("01416235", 2020, "11011")
            self.assertEqual((fs[0]["ccy"], fs[0]["converted"], fs[0]["currency"]), ("HKD", True, "KRW"))
            self.assertAlmostEqual(float(fs[0]["thstrm_amount"]), 742445216 * 152.0)
            self.assertAlmostEqual(float(fs[0]["frmtrm_amount"]), 700000000 * 148.0)
            self.assertEqual(C.native_fx(fs, 2020), {"ccy": "HKD", "fx": 152.0})
            self.assertEqual(C.native_fx([dict(fs[0], ccy=None)], 2020), {})
        C._fs_cache.clear()
        mixed = [dict(rows[0], currency="USD"), dict(rows[0], currency="CNY")]
        with patch.object(C, "api_get", return_value={"status": "000", "list": mixed}):
            with self.assertRaises(ValueError):
                C.fetch_fs("01416235", 2020, "11011")
        C._fs_cache.clear()

    def test_replace_unconverted(self):
        # 글로벌에스엠 2023년 DART 원금액(위안) 602,118,826 · 19,571,603 · 18,719,193 을 그대로 억 원으로 적은 예전 행
        old_row = dict(p=2023, fs="CFS", rev=6.0, op=0.2, ni=0.2)
        new_row = dict(p=2023, fs="CFS", rev=1110.3, op=36.1, ni=34.5, ccy="CNY", fx=184.4)
        old, new = dict(annual=[old_row]), dict(annual=[new_row])
        self.assertFalse(financial_issue(new, old))
        self.assertTrue(financial_issue(dict(annual=[dict(new_row, ccy=None)]), old))
        self.assertTrue(financial_issue(dict(annual=[dict(new_row, fx=18.44)]), old))
        self.assertTrue(financial_issue(dict(annual=[dict(new_row, ni=80.0)]), old))
        self.assertTrue(financial_issue(dict(annual=[new_row]), dict(annual=[dict(old_row, ccy="CNY")])))
        self.assertTrue(financial_issue(dict(annual=[dict(new_row, op=None)]), old))


if __name__ == "__main__":
    unittest.main()
