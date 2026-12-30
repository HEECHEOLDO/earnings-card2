"""공개 수주 원문 합계와 금액 단위 및 구분축 회귀 시험."""
from pathlib import Path
import sys
import json
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from flow_extras import orders, regional
from collect_flow import scaled


class Orders(unittest.TestCase):
    def setUp(self):
        self.end = "2026-09-30"
        self.table = [
            ["품목", "수주일자", "납기", "수주총액", "기납품액", "수주잔고"],
            ["금액"]*3, ["조선해양", "~2026.09.30", "-", "587,324", "238,300", "349,024"],
            ["토건", "~2026.09.30", "-", "15,810", "14,027", "1,783"],
            ["합계", "603,134", "252,327", "350,807"],
        ]
        self.tabs = [(self.table, 1, "다. 수주상황 (단위 : 억원)")]

    def test_actuals(self):
        approved = json.loads((ROOT / "config/reviewed_orders.json").read_text())
        for row in approved.values():
            total = row["total"] if "total" in row else row["opening"] + row["change"]
            self.assertEqual(total - row["delivered"], row["remaining"])
        result = orders(self.tabs, self.end)
        self.assertEqual(result["remaining"], approved["010140"]["remaining"])
        self.assertEqual(scaled(dict(orders=result), 1e8)["orders"], result)
        self.assertEqual(scaled(dict(regions=[["국내", 1e8]]), 1e8)["regions"][0][1], 1)

    def test_exclusion(self):
        self.assertIsNone(orders(self.tabs, "2026-06-30"))
        self.assertIsNone(orders(self.tabs*2, self.end))
        self.assertIsNone(orders([(self.table, 1, "수주상황 (단위 : 달러)")], self.end))
        self.table[2][-1] = "349,025"
        self.assertIsNone(orders(self.tabs, self.end))
        self.table.pop()
        self.assertIsNone(orders(self.tabs, self.end))

    def test_dimensions(self):
        per = ("2026-07-01", self.end)
        ctx = {m: dict(start=per[0], end=per[1], dims=[("Geography", m)]) for m in ("a","b")}
        facts = [("Revenue", "a", 2013), ("Revenue", "b", 264)]
        def run():
            return regional(ctx, facts, {"Revenue"}, per, 2277, dict(a="내수", b="수출"), lambda d: False, None)
        self.assertEqual(run(), [["내수", 2013], ["수출", 264]])
        facts.append(facts[0])
        self.assertIsNone(run())
        facts.pop()
        ctx["b"]["end"] = "2026-06-30"
        self.assertIsNone(run())


if __name__ == "__main__":
    unittest.main()
