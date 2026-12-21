"""검증한 공시·거래소 자료의 최소 필드를 보존한 오프라인 회귀 검사."""
from datetime import date
from pathlib import Path
import subprocess
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import collect_market as market
import collect_us as us


def company(**fields):
    return {"facts": {"us-gaap": {k: {"units": {"USD": v}} for k, v in fields.items()}}}


class FiscalPeriods(unittest.TestCase):
    def test_june_year_end(self):
        # MSFT 10-K 0001193125-26-323660, 10-Q 0001193125-26-436133
        closing = dict(form="10-K", filed="2026-07-29", end="2026-06-30", val=442387000000)
        next_q = dict(form="10-Q", filed="2026-10-28", end="2026-09-30", val=470509000000)
        facts = company(StockholdersEquity=[closing, next_q],
                        NetIncomeLoss=[dict(closing, start="2025-07-01", val=133749000000)])
        self.assertEqual(us.annual_series(facts, "equity"), {2026: closing["val"]})
        self.assertEqual(us.annual_series(company(StockholdersEquity=[next_q]), "equity"), {})

    def test_ttm_and_restatement(self):
        # AMZN 10-K 0001018724-26-000004, 10-Q 0001018724-26-000040
        year = dict(form="10-K", start="2025-01-01", end="2025-12-31", filed="2026-02-06", val=77670000000)
        ttm = dict(form="10-Q", start="2024-10-01", end="2025-09-30", filed="2026-10-30", val=76482000000)
        facts = company(NetIncomeLoss=[year, ttm])
        self.assertEqual(us.annual_series(facts, "ni"), {2025: year["val"]})
        self.assertEqual(us.annual_cands_of_tag(facts, "NetIncomeLoss", 2025), [(year["filed"], year["val"])])
        # 같은 기간의 정정 공시만 허용하는 가상 경계 사례
        restated = dict(year, form="10-K/A", filed="2026-11-30", val=1)
        self.assertEqual(us.annual_series(company(NetIncomeLoss=[year, ttm, restated]), "ni"), {2025: 1})
        self.assertEqual(us.fy_of("2026-01-03"), 2025)


class Offers(unittest.TestCase):
    def test_offer_and_missing_adjustment(self):
        # 삼진식품 DART 확정 공모가 7,600원. 과거 희망 하단 6,700원 재사용 금지.
        row = dict(code="0013V0", name="삼진식품", list=20251222, d1=19210)
        old = dict(updated="20261218", items=[dict(row, prc=6700)])
        # 수정공모가만 0으로 만든 시험용 행이다. 실제 삼진식품 수정공모가는 7,600원이다.
        cells = ["삼진식품", "", "2025-12-22", "7,600", "0", "", "", "19,210"] + [""]*9 + ["4,420", ""]
        html = ('최근거래일 (2026-12-21) 전체 <em>1</em>건 <a title="수정공모가"></a>'
                '<tbody><tr><td>' + '</td><td>'.join(cells) + '</td></tr></tbody>')
        day, total, rows = market.parse_offers(html)
        self.assertEqual(total, 1)
        item = market.match_offers([row], old, day, rows)["items"][0]
        self.assertEqual((item["prc"], item["adjusted"]), (7600, 0))
        for wrong in ([], rows * 2, [cells[:7] + ["0"] + cells[8:]]):
            with self.assertRaises(ValueError):
                market.match_offers([row], old, day, wrong)
        with self.assertRaises(ValueError):
            market.match_offers([row], old, date(2026, 12, 17), rows)
        with self.assertRaises(ValueError):
            market.parse_offers(html.replace("<td>0</td>", ""))

    def test_fixed_periods(self):
        subprocess.run([sys.executable, "-I", str(ROOT/"tools/studies/build.py")], check=True)


if __name__ == "__main__":
    unittest.main()
