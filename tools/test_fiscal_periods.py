"""공시 기간과 차트 종료일의 오프라인 회귀 검사."""
import sys
import unittest
from datetime import date
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import collect as C
from check_health import confirmed_delisting


class PeriodTest(unittest.TestCase):
    def test_filing_date(self):
        self.assertEqual(C.fy_end_from("20260331003871", "YEAR", 2025), 12)
        self.assertEqual(C.fy_end_from("20260617000470", "YEAR", 2026), 3)
        self.assertIsNone(C.fy_end_from("20251218000270", "YEAR", 2024))

    def quarters(self, reports):
        def fetch(_, year, code):
            item = reports.get((year, code))
            return [{"rcept_no": item[0], "amount": item[1]}] if item else None

        def amount(rows, kind, cumulative, prior=False):
            return None if prior else rows[0]["amount"]

        with patch.object(C, "fetch_fs", fetch), patch.object(C, "pick_account", amount), \
                patch.object(C, "log"), patch.dict(C.LAST_FY_END):
            return C.collect_quarterly("test", 2026, [2025, 2024])

    def test_november_close(self):
        with patch.object(C, "fetch_fs", return_value=[{"rcept_no": "20260213002543"}]), \
                patch.object(C, "pick_account", return_value=100000000), \
                patch.object(C, "log"), patch.dict(C.LAST_FY_END):
            q = C.collect_quarterly("00164706", 2026, [2025])
            self.assertEqual(C.LAST_FY_END["00164706"], 11)
            self.assertEqual([r["end_month"] for r in q], [2, 5, 8, 11])

    def test_september_to_december(self):
        full = dict(p=2025, rev=278.1, end_month=9, source="DART", transition={"receipt": "20260320000001"})
        old = dict(annual=[full], quarterly=[dict(y=2025, q=4, rev=35.2)])
        new = [dict(y=2026, q=1, rev=88.4)]
        a, q = C.merge_seed_transition(old, [dict(p=2025, rev=35.2)], new)
        self.assertEqual(a, [full])
        self.assertEqual([r["rev"] for r in q], [35.2, 88.4])
        with self.assertRaises(ValueError):
            C.merge_seed_transition(dict(annual=[]), [dict(p=2025)], new)
        with patch.object(C, "fetch_fs", return_value=[{"rcept_no": "20250512"}]), \
                patch.object(C, "pick_account", return_value=100000000), \
                patch.object(C, "log"), patch.dict(C.LAST_FY_END):
            rows = C.collect_quarterly("00867478", 2027, [2025, 2026])
            self.assertEqual([(r["y"],r["q"]) for r in rows], [(2026, i) for i in (1,2,3,4)])

    def test_march(self):
        # 3S의 2025년 3월 결산액에서 같은 사업연도의 9개월 누적만 뺀다.
        reports = {(2025, C.REPRT["YEAR"]): ("20250618000208", 29022184967),
                   (2025, C.REPRT["Q3"]): ("20260212001257", 21253626700)}
        self.assertFalse(any(r["q"] == 1 for r in self.quarters(reports)))
        reports[2024, C.REPRT["Q3"]] = ("20250214002307", 18306974740)
        q, = [r for r in self.quarters(reports) if r["q"] == 1]
        self.assertEqual((q["y"], q["fq"], q["rev"]), (2025, 4, 107.2))

    def test_other_boundaries(self):
        for prev, curr, fq in (("Q1", "HALF", 2), ("HALF", "Q3", 3)):
            rows = self.quarters({(2024, C.REPRT[prev]): ("20250214", 800000000),
                                  (2025, C.REPRT[curr]): ("20250515", 1100000000)})
            self.assertEqual([(r["fq"], r["rev"]) for r in rows if r["q"] == 1], [(fq, 3.0)])

    def test_insurer_standalone(self):
        # 한화생명 반기보고서의 3개월 열과 누적 열이 구분되어 있다.
        row = dict(rcept_no="20250828001120", account_id="ifrs-full_InsuranceRevenue")
        amounts = {"op": (240704000000, 612062000000), "ni": (165765000000, 461492000000)}

        def pick(rows, kind, cumulative, prior=False):
            return None if prior or kind == "rev" else amounts[kind][int(cumulative)]

        with patch.object(C, "fetch_fs", lambda c, y, t: [row] if t == C.REPRT["HALF"] else None), \
                patch.object(C, "pick_account", pick), patch.object(C, "log"), patch.dict(C.LAST_FY_END):
            q, = C.collect_quarterly("test", 2025, [2025])
        self.assertEqual((q["q"], q["rev"], q["op"], q["ni"]), (2, None, 2407.0, 1657.7))

    def test_delisted(self):
        record = dict(name="에코볼트", delisted="2026-11-17", last="2026-11-16", source="공시")
        last, ref = date(2026, 11, 16), date(2026, 12, 18)
        self.assertTrue(confirmed_delisting(record, "에코볼트", last, ref))
        self.assertFalse(confirmed_delisting(record, "다른 회사", last, ref))
        self.assertFalse(confirmed_delisting(record, "에코볼트", date(2026, 11, 13), ref))
        self.assertFalse(confirmed_delisting(record, "에코볼트", last, last))


if __name__ == "__main__":
    unittest.main()
