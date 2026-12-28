"""비상장 손익 세부에서 비교표의 전기 비용을 당기로 읽지 않는다."""
import re
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import flow_audit as flow


class PeriodColumns(unittest.TestCase):
    def block(self, rows, total):
        return flow._block(rows, re.compile("^판매비와관리비$"), re.compile("^영업이익"), 1, total)

    def test_yoajung_prior_amount_is_not_current(self):
        # 요아정 2025.12 감사보고서 20260331004058 중 당기 금액이 없는 행 3개.
        rows = [
            ["과목", "제5(당)기", "제4(전)기(감사받지않은재무제표)"],
            ["Ⅳ.판매비와관리비", "", "7,488,205,395", "", "6,167,473,492"],
            ["급여", "2,323,589,817", "", "2,717,324,055", ""],
            ["퇴직급여(주7)", "213,593,439", "", "1,534,632,432", ""],
            ["복리후생비", "166,926,456", "", "140,687,937", ""],
            ["수선비", "-", "", "5,508,219", ""],
            ["포장비", "-", "", "8,984,724", ""],
            ["잡비", "-", "", "84,141,993", ""],
        ]
        # 발췌한 행 중 금액이 있는 당기 세 항목의 합만 대조한다.
        total = 2323589817 + 213593439 + 166926456
        self.assertEqual([n for n, _ in self.block(rows, total)], ["급여", "퇴직급여", "복리후생비"])

    def test_pair_with_blank_cell_and_angle_note(self):
        rows = [["과목", "제19(당)기", "제18(전)기"], ["IV.판매비와관리비<주석18>"],
                ["급여", "4,000", "", "5,000", ""], ["수선비", "", "", "100", ""],
                ["운반비", "", "1,000", "", "2,000"]]
        self.assertEqual(self.block(rows, 5000), [["급여", 4000], ["운반비", 1000]])

    def test_refund_is_not_spread_across_other_costs(self):
        # 비케이브 2025.12 감사보고서. 마일리지충당부채 환입액 568,908,249원.
        self.assertFalse(flow._audit_costs_match([["양수 합계", 162117419864]], 161548511615))
        self.assertTrue(flow._audit_costs_match([["공시 합계", 161548511615]], 161548511615))
        self.assertTrue(flow._audit_costs_match([["천 원 단위", 161548512000]], 161548511615))

    def test_plain_table(self):
        rows = [["판매비와관리비"], ["급여", "400"], ["통신비", "100"]]
        self.assertEqual(self.block(rows, 500), [["급여", 400], ["통신비", 100]])


if __name__ == "__main__":
    unittest.main()
