"""SEC 보관 공시에서 확인한 기간 중복·다른 계정 사용의 오프라인 회귀 검사."""
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import collect_us as us
from data_checks import financial_issue


def fact(start, end, amount, form="10-Q", filed="2026-02-15", accn=""):
    return dict(start=start, end=end, val=round(amount * 1_000_000), form=form, filed=filed, accn=accn)


def facts(**groups):
    return {"facts": {"us-gaap": {tag: {"units": {"USD": rows}} for tag, rows in groups.items()}}}


def replay(cik, doc):
    with (patch.object(us, "fetch_facts", return_value=doc), patch.object(us, "patch_recent_filings"),
          patch.object(us, "log")):
        result, error = us.collect_one("TEST", dict(cik=cik, name="Test"))
    assert not error, error
    return result


class Statements(unittest.TestCase):
    def test_duplicate_week_end(self):
        # WAT 10-K 0001193125-26-062604와 52주 기준의 비교분기
        rows = [fact("2025-01-01", "2025-03-29", 662),
                fact("2025-01-01", "2025-03-31", 661.705, "10-K"),
                fact("2025-03-30", "2025-06-28", 771),
                fact("2025-04-01", "2025-06-30", 771.332, "10-K"),
                fact("2025-07-01", "2025-09-30", 799.887, "10-K"),
                fact("2025-10-01", "2025-12-31", 932.362, "10-K")]
        for seq in (rows, rows[::-1]):
            q = us.quarter_series(facts(Revenues=seq), "rev")
            self.assertEqual([q[2025, i] for i in range(1, 5)],
                             [661705000, 771332000, 799887000, 932362000])
        self.assertEqual(us.quarter_slot("2026-01-03", 12), (2025, 4))
        self.assertEqual(us.quarter_slot("2026-07-04", 6), (2026, 4))

    def test_fedex_transition(self):
        rows = [fact("2025-06-01", "2026-05-31", 94720, "10-K"),
                fact("2025-06-01", "2025-08-31", 22244),
                fact("2025-07-01", "2025-09-30", 20432),
                fact("2025-09-01", "2025-11-30", 23469),
                fact("2025-12-01", "2026-02-28", 24000),
                fact("2026-07-01", "2026-09-30", 22855)]
        d = replay("0001048911", facts(Revenues=rows))
        self.assertEqual([r["rev"] for r in d["quarterly"]], [22244, 23469, 24000, 25007])
        self.assertEqual(d["interim"][0]["rev"], 22855)
        self.assertFalse(financial_issue(d, d))
        self.assertTrue(financial_issue(dict(d, interim=[]), d))
        self.assertTrue(financial_issue(dict(d, interim=d["interim"] * 2), d))

    def test_ferguson_comparatives(self):
        change = us.CALENDAR_CHANGES[2011641]
        self.assertIsNone(us.quarter_slot("2025-03-31", 12, change))
        self.assertEqual(us.quarter_slot("2025-04-30", 12, change), (2025, 3))
        self.assertEqual(us.quarter_slot("2026-03-31", 7, change), (2026, 1))

    def test_other_issuer_attachment(self):
        wrong = fact("2025-01-01", "2025-12-31", 5121, "8-K", "2026-03-25", "0001193125-26-124163")
        own = fact("2025-01-01", "2025-12-31", 2474.615, "10-K")
        d = replay("0000078128", facts(Revenues=[own], RevenueFromContractWithCustomerExcludingAssessedTax=[wrong]))
        self.assertEqual(d["annual"][-1]["rev"], 2474.6)

    def test_no_investment_fund_profit(self):
        def annual(v):
            return [fact("2025-01-01", "2025-12-31", v, "10-K")]
        d = replay("0001137774", facts(Revenues=annual(60774), NetIncomeLoss=annual(3576),
                   IncomeLossFromContinuingOperationsIncludingPortionAttributableToNoncontrollingInterest=annual(83094)))
        row = d["annual"][-1]
        self.assertEqual((row["rev"], row["op"], row["ni"]), (60774, None, 3576))

    def test_lease_is_not_total_revenue(self):
        rows = [fact("2025-01-01", "2025-12-31", 4309.234, "10-K"),
                fact("2025-01-01", "2025-03-31", 1074.167),
                fact("2025-04-01", "2025-06-30", 1065.444),
                fact("2025-07-01", "2025-09-30", 1058.096),
                fact("2025-01-01", "2025-09-30", 3197.707)]
        lease = [fact("2025-10-01", "2025-12-31", 3.6, "10-K")]
        d = replay("0000089089", facts(Revenues=rows, OperatingLeaseLeaseIncome=lease))
        self.assertEqual(d["quarterly"][-1]["rev"], 1111.5)

    def test_net_income_attributable_to_parent(self):
        # HCI 10-K 0001193125-26-076743. 4분기 ProfitLoss는 비지배지분을 포함한다.
        rows = [fact("2025-01-01", "2025-12-31", 299.005, "10-K"),
                fact("2025-01-01", "2025-03-31", 69.684),
                fact("2025-04-01", "2025-06-30", 66.160),
                fact("2025-07-01", "2025-09-30", 65.507),
                fact("2025-01-01", "2025-09-30", 201.351)]
        doc = facts(NetIncomeLoss=rows, ProfitLoss=[fact("2025-10-01", "2025-12-31", 107.998, "10-K")])
        us.QTAG.clear()
        q = dict(ni=us.quarter_series(doc, "ni"), rev={})
        a = dict(ni=us.annual_series(doc, "ni"))
        us.reconcile_fourth_quarter(doc, us.fiscal_periods(doc), a, q)
        self.assertEqual(q["ni"][2025, 4], 97654000)

    def test_real_operating_income_not_suppressed(self):
        # 가상 경계 사례. 정식 계정이 새로 생기면 0도 유효하다.
        d = replay("0001137774", facts(
            Revenues=[fact("2027-01-01", "2027-12-31", 1000, "10-K")],
            OperatingIncomeLoss=[fact("2027-01-01", "2027-12-31", 0, "10-K")]))
        self.assertEqual(d["annual"][0]["op"], 0)


if __name__ == "__main__":
    unittest.main()
