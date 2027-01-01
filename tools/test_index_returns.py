"""collect_index_returns.py 오프라인 시험 — 바깥 접속 없이 출처 대조·연간 수익률 계산만 본다."""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import collect_index_returns as C  # noqa: E402


class VerifiedEnds(unittest.TestCase):
    def test_two_sources_agree(self):
        ends, who = C.verified_ends([("가", {2024: 100.0, 2025: 110.0}), ("나", {2024: 100.02, 2025: 110.0})])
        self.assertEqual(ends, {2024: 100.0, 2025: 110.0})
        self.assertEqual(who[2025], ["가", "나"])

    def test_stop_at_mismatch(self):
        # 2023년이 0.05% 넘게 어긋나면 2023년과 그 앞은 쓰지 않는다
        ends, _ = C.verified_ends([("가", {2022: 90.0, 2023: 95.0, 2024: 100.0}),
                                   ("나", {2022: 90.0, 2023: 96.0, 2024: 100.0})])
        self.assertEqual(sorted(ends), [2024])

    def test_stop_at_single_source(self):
        # 한 출처밖에 없는 해에서 멈춘다 (확인 못 한 해를 건너뛰어 잇지 않는다)
        ends, _ = C.verified_ends([("가", {2021: 80.0, 2022: 90.0, 2023: 95.0}), ("나", {2021: 80.0, 2023: 95.0})])
        self.assertEqual(sorted(ends), [2023])

    def test_third_source_can_confirm(self):
        ends, who = C.verified_ends([("가", {2000: 50.0}), ("나", {}), ("다", {2000: 50.01})])
        self.assertEqual(ends, {2000: 50.0})
        self.assertEqual(who[2000], ["가", "다"])


class Build(unittest.TestCase):
    def setUp(self):
        self.saved = (C.yahoo_months, C.naver_world_months, C.cnbc_year_ends)

    def tearDown(self):
        C.yahoo_months, C.naver_world_months, C.cnbc_year_ends = self.saved

    def test_world_returns(self):
        C.yahoo_months = lambda s: ({202312: 100.0, 202412: 120.0, 202512: 150.0, 202601: 151.0}, 20260105)
        C.naver_world_months = lambda c, t: {202412: 120.0, 202512: 150.0, 202601: 151.0}
        C.cnbc_year_ends = lambda s: {2023: 100.0, 2024: 120.0}
        row = ("X", "시험", "🇺🇸", "US", "설명", "US", "^X", ("world", ".X"), ".X", None)
        it = C.build(row, "20260105", 2026)
        self.assertEqual(it["years"], {"2024": 20.0, "2025": 25.0, "2026": 0.67})
        self.assertEqual(it["kind"], "index")
        self.assertEqual(it["checks"]["2023"], ["야후", "CNBC"])

    def test_returns_recompute_from_saved_ends(self):
        # 파일에 적힌 종가(소수 2자리)만으로 수익률을 다시 계산해도 0.005%p 안 (분석 사이트 검산)
        C.yahoo_months = lambda s: ({202312: 4746.754, 202412: 5881.634, 202512: 6845.496}, 20251231)
        C.naver_world_months = lambda c, t: {202312: 4746.75, 202412: 5881.63, 202512: 6845.50}
        C.cnbc_year_ends = lambda s: {}
        row = ("X", "시험", "🇺🇸", "US", "설명", "US", "^X", ("world", ".X"), ".X", None)
        it = C.build(row, "20260105", 2026)
        for y, v in it["years"].items():
            e, b = it["ends"][y], it["ends"][str(int(y) - 1)]
            self.assertLessEqual(abs((e / b - 1) * 100 - v), 0.005)


if __name__ == "__main__":
    unittest.main()
