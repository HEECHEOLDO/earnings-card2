"""시총 순위의 시장별 기준일과 수집 상태가 독립적인지 확인한다."""
import sys
from pathlib import Path
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parent))
from data_manifest import rank_dates


class RankDates(unittest.TestCase):
    def setUp(self):
        self.now = dict(date='2026-12-04', us_date='2026-12-23')
        self.data = dict(updated='2026-12-23', cols={'2025': dict(date='2025-12-30'), 'now': self.now})
        self.status = dict(last='2026-12-04', status='bad')

    def test_separate_dates(self):
        row = rank_dates(self.data, self.status)
        self.assertEqual(row['market_asof'], {'kr': '2026-12-04', 'us': '2026-12-23'})
        self.assertEqual((row['asof'], row['last'], row['first']), ('2026-12-04', '2026-12-04', '2025-12-30'))
        self.assertIs(row['delayed'], True)

    def test_missing_current_not_replaced_by_annual_or_us(self):
        del self.now['date']
        row = rank_dates(self.data, self.status)
        self.assertIsNone(row['asof'])
        self.assertIsNone(row['delayed'])
        self.assertEqual(row['last'], '2025-12-30')

    def test_stale_health_record(self):
        self.now['date'] = '2026-12-23'
        self.assertIsNone(rank_dates(self.data, self.status)['delayed'])
        self.status.update(last=self.now['date'], status='ok')
        self.assertIs(rank_dates(self.data, self.status)['delayed'], False)


if __name__ == '__main__':
    unittest.main()
