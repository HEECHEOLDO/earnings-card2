"""네트워크 없이 두 탭 간 자료 불일치와 기록 실패를 재현한다."""
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import collect_prices
import collect_13f
import json
from market_integrity import chart_issue, verify_prices, save_json_files


class Integrity(unittest.TestCase):
    def setUp(self):
        base, latest = '2026-11-30', '2026-12-01'
        self.row = dict(market='US', years={'2026': 10}, asof=latest,
                        ncb=base, av=dict(asof=base, y=0), nc=[100, 110, latest])
        self.month = dict(s='2026-10', asof=base, v=[92, 100], nc=self.row['nc'][:])

    def test_pair(self):
        verify_prices({'items': {'A': self.row}}, {'items': {'A': self.month}})
        for update in [dict(nc=None), dict(nc=[100, 109, '2026-12-01']),
                       dict(v=[100]), dict(v=[92, None]), dict(asof='2026-11-29')]:
            with self.subTest(update=update), self.assertRaises(ValueError):
                verify_prices({'items': {'A': self.row}}, {'items': {'A': {**self.month, **update}}})
        for update in [dict(ncb='2026-11-01'), dict(av={}), dict(asof='2026-12-02'),
                       dict(market='KR'), dict(years={'2026': 10.01}), dict(years={'2026': float('nan')})]:
            with self.subTest(update=update), self.assertRaises(ValueError):
                verify_prices({'items': {'A': {**self.row, **update}}}, {'items': {'A': self.month}})

    def test_chart(self):
        good = dict(u='USD', d=[[20261218, 8], [20261221, 9]], w=[[20261221, 9]])
        self.assertFalse(chart_issue('us', good))
        for update in [dict(u='KRW'), dict(w=[[20261221, 8]]),
                       dict(d=[[20261219, 8], [20261221, 9]])]:
            self.assertTrue(chart_issue('us', {**good, **update}))

    def test_failed_second_serialization(self):
        with TemporaryDirectory() as d:
            a, b = Path(d, 'a'), Path(d, 'b')
            for file in (a, b):
                file.write_text('old')
            with self.assertRaises(ValueError):
                save_json_files({a: self.row, b: [float('nan')]})
            self.assertEqual([a.read_text(), b.read_text()], ['old', 'old'])
            self.assertEqual(set(Path(d).iterdir()), {a, b})

    def test_sec_checkout_date_does_not_hide_update(self):
        old = {str(i): dict(ticker='OLD', title='Old') for i in range(10)}
        new = {str(i): dict(ticker='NEW', title='New') for i in range(10)}
        with TemporaryDirectory() as directory:
            cache = Path(directory, 'sec.json')
            cache.write_text(json.dumps(old))
            for candidate, expected in [(new, new), (None, old), ({'0': new['0']}, old), ([], old)]:
                with patch.object(collect_13f, 'get', return_value=(candidate, '')) as fetch:
                    self.assertEqual(collect_13f.ticker_snapshot(cache), expected)
                    fetch.assert_called_once()
            self.assertEqual(json.loads(cache.read_text()), old)

    def test_no_key(self):
        with patch.object(collect_prices, 'AV_KEY', ''), patch.object(collect_prices, 'get_text') as fetch:
            self.assertIsNone(collect_prices.av_get('unused')[0])
            fetch.assert_not_called()


if __name__ == '__main__':
    unittest.main()
