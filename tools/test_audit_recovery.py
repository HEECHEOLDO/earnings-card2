"""같은 접수 번호로 저장된 0·공란 복구와 결산일 경계를 재현한다."""
import datetime
import runpy
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import collect_audit as audit
import collect_unlisted as unlisted


def statement(current, previous=None, unit="원", consolidated=False):
    def cells(amount, prior):
        return "<td>%s</td>" % amount + ("<td>%s</td>" % prior if previous else "")
    return ("<p>%s손익계산서 (단위 : %s)</p><table>"
            "<tr><th>과목</th><th>주석</th>%s</tr>"
            "<tr><td>매출액</td><td>24</td>%s</tr>"
            "<tr><td>영업이익</td><td></td>%s</tr>"
            "<tr><td>당기순이익</td><td></td>%s</tr></table>") % (
                "연결" if consolidated else "", unit, cells("당기", "전기"),
                cells(current, previous), cells("100,000,000", "100,000,000"),
                cells("50,000,000", "50,000,000"))


class Recovery(unittest.TestCase):
    def test_metadata_has_same_owner_in_both_jobs(self):
        company = dict(code="01547845", name="당근", sector="플랫폼", brand="당근마켓, 당근페이")
        old = dict(company, source="audit", annual=[dict(p=2025)])
        alternate = dict(company, name="당근마켓", brand="당근마켓", sector="플랫폼·앱")
        with patch.object(unlisted, "load_list", return_value=[company]), \
             patch.object(unlisted, "jload", return_value=old), \
             patch.object(unlisted, "jsave") as write:
            self.assertEqual(audit.sync_meta([alternate]), 0)
            write.assert_not_called()


    def test_revenue_with_angle_bracket_note(self):
        # 현진홀딩스 2025.12 손익계산서의 매출액 행
        doc = statement("5,128,499,875", "6,466,604,246")
        for note in ("12", "12,18"):
            label = "I. 매출액 &lt;주석%s&gt;" % note
            cur, prev, _ = audit.parse(doc.replace("매출액", label))
            self.assertEqual((cur["rev"], prev["rev"]), (5128499875, 6466604246))
        for label in ("매출액 &lt;주석참조&gt;", "매출액 &lt;주석12&gt;증가율", "부문매출액 &lt;주석12&gt;"):
            self.assertIsNone(audit.parse(doc.replace("매출액", label))[0])

    def test_notes_and_no_prior_year(self):
        cur, prev, _ = audit.parse(statement("2,537,308,500"))
        self.assertEqual(cur["rev"], 2537308500)
        self.assertIsNone(prev["rev"])
        self.assertIsNone(audit.parse(statement("-"))[0])

    def test_currency_and_scope(self):
        curr = statement("2,537,308,500")
        later = statement("3,000,000,000", "2,537,308,500")
        self.assertEqual(audit.reconcile_pair(curr, later, False),
                         dict(rev=25.4, op=1, ni=.5))
        for doc in (later.replace("원", "EUR"), later.replace("원", "달러"),
                    later.replace("원", "미상"), later.replace("손익", "연결 손익"),
                    later.replace("2,537,308,500", "2,537,308,501"), curr):
            self.assertIsNone(audit.reconcile_pair(curr, doc, False))
        self.assertIsNone(audit.parse(statement("100,000,000", unit="EUR"))[0])

    def test_empty_current_is_not_prior_or_note(self):
        for header, cells in [
            (["당기", "전기"], ["-", "1,000,000"]),
            (["제2(당)기", "제1(전)기"], ["", "", "", "1,000,000"]),
        ]:
            rows = [["과목", "주석", *header], ["매출액", "14", *cells]]
            self.assertIsNone(audit.pick2(rows, ["매출액"], False))
        self.assertEqual(audit.pick2([["과목", "주석", "당기", "전기"],
                                     ["매출액", "14", "0", "1,000,000"]], ["매출액"], False),
                         ("매출액", 0, 1000000))

    def test_unit_closest_to_the_statement(self):
        doc = "<p>단위 : 백만원</p>" + statement("100,000,000")
        self.assertEqual(audit.parse(doc, require_krw=True)[0]["rev"], 100000000)

    def test_receipts_and_amounts_must_still_match(self):
        (code, a, b), nums = next(iter(unlisted._REVIEWED.items()))
        obj = dict(code=code, reports={"2018":a,"2019":b})
        row = dict(p=2018, rev=nums[0], op=nums[1], ni=nums[2])
        self.assertFalse(unlisted.held_year(obj, row))
        self.assertTrue(unlisted.held_year(obj, dict(row, rev=0)))
        self.assertTrue(unlisted.held_year(dict(obj, reports={}), row))
        self.assertTrue(unlisted.held_year(dict(obj, code="00364625"), dict(row, p=2025)))

    def test_cached_zero_rechecked_without_overwriting_valid_results(self):
        item = dict(code="00000000", name="검사", codes=["00000000"], sector="", brand="")
        old = dict(source="audit", reports={"2021":"one", "2022":"two"}, annual=[
            dict(p=2021, rev=0, op=1, ni=.5, _cfs=False, period_start="2021-06-01"), dict(p=2022, rev=30, op=1, ni=.5, _cfs=False)])
        docs = {(y,12):[dict(report_nm="감사보고서",rcept_dt=str(y),rcept_no=r,_kind="F")]
                for y,r in [(2021,"one"),(2022,"two")]}
        with patch.object(audit, "list_reports", return_value=docs), patch.object(audit, "BUDGET", 30), \
                patch.object(audit.P, "fetch_doc", side_effect=[statement("2,537,308,500"),
                    statement("3,000,000,000","2,537,308,500")]) as fetch:
            restored, _ = audit.collect_one(item, old)
            self.assertEqual(restored["annual"][0]["rev"], 25.4)
            self.assertEqual(restored["annual"][0]["period_start"], "2021-06-01")
            self.assertEqual(restored, audit.collect_one(item, restored)[0])
            self.assertEqual(fetch.call_count, 2)
        with patch.object(audit, "list_reports", return_value=docs), patch.object(audit, "BUDGET", 0), \
                patch.object(audit.P, "fetch_doc") as fetch:
            self.assertEqual(audit.collect_one(item, old)[0]["annual"][0]["rev"], 0)
            fetch.assert_not_called()
        with patch.object(audit, "list_reports", return_value=docs), patch.object(audit, "BUDGET", 30), \
                patch.object(audit.P, "fetch_doc") as fetch:
            suspect = dict(old, reports=dict(old["reports"], **{"2020": "전기:one"}))
            self.assertEqual(audit.collect_one(item, suspect)[0]["annual"][0]["rev"], 0)
            fetch.assert_not_called()


class Review(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with patch("glob.glob", return_value=[]), patch.object(Path, "read_text", return_value=""):
            cls.rules = runpy.run_path(str(ROOT / "tools/data_audit.py"))

    def test_elapsed(self):
        stale = self.rules["stale"]
        self.assertFalse(stale(2024, 2, 1, datetime.date(2025, 2, 28)))
        self.assertTrue(stale(2024, 2, 1, datetime.date(2025, 3, 1)))
        self.assertFalse(stale(2024, 12, 2, datetime.date(2026, 12, 23)))
        self.assertTrue(stale(2025, 9, 1, datetime.date(2026, 12, 23)))

    def test_ratio(self):
        multiple = self.rules["multiple"]
        for a, b, expected in [(36.4, 1.1, True), (33, 1.1, False), (33, 0, False),
                               (33, -1, False), (44, None, False)]:
            self.assertEqual(multiple(a, b, 30), expected)
            self.assertEqual(multiple(b, a, 30), expected)


if __name__ == "__main__":
    unittest.main()
