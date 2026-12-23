"""이전 상장·거래 재개 구간 때문에 최근 종가까지 빠진 사례의 오프라인 재현."""
from datetime import date
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import collect_anchor as collector
import krx_close


class Tail(unittest.TestCase):
    def setUp(self):
        # 선도전기. 과거 정지 구간은 서로 다르고, 12월 21~22일은 두 출처에서 확인.
        self.old = dict(u='KRW', d=[[20260428, 6500], [20260429, 6500], [20261218, 3480]],
                        w=[[20260424, 6500], [20261218, 3480]], r={'end': 20261218})
        self.new = dict(u='KRW', d=[[20260428, 3000], [20260429, 6500], [20261218, 3480],
                                    [20261221, 3455], [20261222, 3415]],
                        w=[[20260424, 3000], [20261222, 3415]])
        self.quotes = {20261221: 3455, 20261222: 3415}

    def test_keep_prior_dates_and_rank(self):
        before = json.dumps(self.old)
        self.assertTrue(collector.historical_break(self.old, self.new))
        out = collector.extend_confirmed_days(self.old, self.new, self.quotes)
        self.assertEqual(out['d'], self.old['d'] + self.new['d'][-2:])
        self.assertEqual(out['w'], self.old['w'] + self.new['w'][-1:])
        self.assertEqual(out['r'], self.old['r'])
        self.assertEqual(json.dumps(self.old), before)
        self.assertIsNone(collector.extend_confirmed_days(out, self.new, self.quotes))

    def test_no_skipping_unknown_sessions(self):
        for q in ({}, {20261222: 3415}, {20261221: 3495, 20261222: 3415}):
            self.assertIsNone(collector.extend_confirmed_days(self.old, self.new, q))
        day1 = collector.extend_confirmed_days(self.old, self.new, {20261221: 3455})
        self.assertEqual(day1['w'][-1], [20261221, 3455])
        both = collector.extend_confirmed_days(day1, self.new, self.quotes)
        self.assertEqual(both['w'], self.old['w'] + [[20261222, 3415]])

    def test_incomplete_chart_stays_blocked(self):
        for key in ("d", "w"):
            part = {k: v for k, v in self.new.items() if k != key}
            self.assertIsNone(collector.extend_confirmed_days(self.old, part, self.quotes))

    def test_unit_jump_stays_blocked(self):
        self.new['d'][-2][1] = self.quotes[20261221] = 34550
        self.assertIsNone(collector.extend_confirmed_days(self.old, self.new, self.quotes))
        self.new['d'][-3][1] = 34800
        self.assertIsNone(collector.extend_confirmed_days(self.old, self.new, self.quotes))

    def test_collection_only_publishes_confirmed_tail(self):
        day = date(2026, 12, 22)
        with tempfile.TemporaryDirectory() as tmp, patch.object(collector, 'CHART_DIR', tmp), \
                patch.object(collector, 'chart_of', return_value=self.new):
            f = Path(tmp) / '007610.json'
            f.write_text(json.dumps(self.old))
            with patch('fix_close.krx', return_value={}):
                self.assertFalse(collector.write_chart('007610', self.new['d'], day))
                self.assertEqual(json.loads(f.read_text()), self.old)
            with patch('fix_close.krx', return_value={d: {'007610': v} for d, v in self.quotes.items()}):
                self.assertTrue(collector.write_chart('007610', self.new['d'], day))
                self.assertEqual(json.loads(f.read_text())['d'][:3], self.old['d'])

    def test_stopgap_does_not_replace_official_or_existing_quotes(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(krx_close, 'DIR', tmp):
            f = Path(tmp) / '20261222.json'
            f.write_text('{"c":{"A":1}}')
            self.assertEqual(krx_close.supplement_stopgap('20261222', {'B': 2}), 0)
            self.assertEqual(f.read_text(), '{"c":{"A":1}}')
            f.write_text('{"naver":1,"c":{"A":1}}')
            q = {'A': 5, 'B': 2, 'C': 0, 'D': None}
            self.assertEqual(krx_close.supplement_stopgap('20261222', q), 1)
            self.assertEqual(krx_close.supplement_stopgap('20261222', q), 0)
            self.assertEqual(json.loads(f.read_text()), {'naver': 1, 'c': {'A': 1, 'B': 2}})


if __name__ == '__main__':
    unittest.main()
