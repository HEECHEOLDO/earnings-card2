"""네트워크를 열지 않고 시점·재시도·실패 보존을 재현한다."""
from datetime import date, timedelta
from pathlib import Path
import json
import sys
import tempfile
import unittest
from unittest.mock import patch
from urllib.error import HTTPError

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent), str(HERE)]
import collect
import collect_chart_us as us
import collect_flow
import market_refresh as m
import publish_data as pub
import watchdog as wd


class Market(unittest.TestCase):
    def setUp(self):
        self.row = dict(market='KR', name='유진스팩10호', asof='2026-12-22', years={'2026': .24},
                        verified={'2026': dict(date='2026-12-22', pct=.24, start=20251230,
                        prices=[2115, 2120], sources=['Naver daily', 'Yahoo Finance close'])})
        self.chart = {'d': [[20251230, 2115], [20261222, 2120], [20261223, 2120], [20261224, 2125]]}
        self.krx = {d: {'468760': v} for d, v in self.chart['d']}

    def fix(self, actions=(), closed=()):
        return m.reconcile('468760', self.row, self.chart, self.krx, actions, closed)

    def test_only_certified(self):
        self.chart['d'].append([20261228, 2130])
        row = self.fix()
        self.assertEqual((row['asof'], row['years']['2026']), ('2026-12-24', .47))
        self.assertEqual(self.row['years']['2026'], .24)
        self.row = row
        self.assertIsNone(self.fix())

    def test_hold(self):
        self.assertIsNone(self.fix(actions={'468760'}))
        self.assertIsNone(self.fix(closed={'468760'}))
        self.krx[20261223]['468760'] = 2115
        self.assertIsNone(self.fix())
        self.krx[20261223]['468760'] = 2120
        self.row['verified']['2026']['sources'].pop()
        self.assertIsNone(self.fix())

    def test_price_break_and_year(self):
        self.chart['d'][-1][1] = self.krx[20261224]['468760'] = 1060
        self.assertIsNone(self.fix())
        self.chart['d'][-1][1] = self.krx[20261224]['468760'] = 2125
        self.krx[20270104] = {'468760': 2125}
        self.assertIsNone(self.fix())

    def test_dates(self):
        d = date(2026, 12, 22)
        later = d + timedelta(days=2)
        def check(day, actions=(), closed=None):
            return m.classify('468760', self.row, day, later, actions, closed or {})
        self.assertEqual(check(None), 'missing')
        self.assertEqual(check(d), 'session_review')
        self.assertEqual(check(later), 'returns_behind')
        self.assertEqual(check(later, {'468760'}), 'action_review')
        self.assertEqual(check(d - timedelta(days=1)), 'chart_behind')
        end = {'468760': dict(name=self.row['name'], source='test', last=str(d), delisted=str(later))}
        self.assertEqual(check(d, closed=end), 'closed')
        end['468760']['name'] = '다른 회사'
        self.assertEqual(check(d, closed=end), 'session_review')

    def test_krx_wait(self):
        d = date(2026, 12, 29)
        official = {date(2026, 12, 24), date(2026, 12, 28)}
        self.assertEqual(m.krx_wait('chart_behind', date(2026, 12, 28), d, official), 'krx_wait')
        self.assertEqual(m.krx_wait('chart_behind', date(2026, 12, 24), d, official), 'chart_behind')
        self.assertEqual(m.krx_wait('chart_behind', date(2026, 12, 28), d, official | {d}), 'chart_behind')
        self.assertEqual(m.krx_wait('missing', date(2026, 12, 28), d, official), 'missing')
        self.assertEqual(m.krx_wait('session_review', date(2026, 12, 28), d, official), 'krx_wait')
        self.assertEqual(m.krx_wait('session_review', date(2026, 12, 18), d, official), 'session_review')

    def test_rotation(self):
        d = date(2026, 12, 24)
        days = {str(i): d for i in range(98)}
        days.update(COST=None, NEXT=None)
        self.assertEqual(m.us_plan(days, d, d, days), ['COST', 'NEXT'])
        self.assertIsNone(m.us_plan(days, None, d, days))
        self.assertEqual(len(m.us_plan(days, d, d, set('ABCDEFGHIJKLMNOPQ'))), 8)
        days['X'] = None
        self.assertIsNone(m.us_plan(days, d, d, days))

    def test_stop_on_limit(self):
        with patch.object(us, 'REPAIR', True), patch.object(us, 'THROTTLED', False), \
             patch.object(us, 'log'), patch('urllib.request.urlopen', side_effect=HTTPError(
                 'https://example.invalid', 429, '', {}, None)) as request:
            for _ in range(2):
                self.assertIsNone(us.get('https://example.invalid'))
            self.assertEqual(request.call_count, 1)

    def test_queue(self):
        todo = [('A', 1), ('B', 2), ('C', 3)]
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp, 'health.json')
            self.assertEqual(collect.prioritize_missing(todo, p), todo)
            p.write_text(json.dumps(dict(filings=dict(missing=[
                dict(tab='국내 실적', code='B'), dict(tab='국내 실적', code='D')]))))
            self.assertEqual(collect.prioritize_missing(todo, p), [todo[1], todo[0], todo[2]])

    def test_hold_retry(self):
        d = date(2026, 12, 24)
        held = {'A': dict(d=str(d), held=True)}
        self.assertFalse(collect_flow.retry_allowed(held, 'A', d))
        self.assertTrue(collect_flow.retry_allowed(held, 'A', d + timedelta(days=1)))

    def test_watchdog(self):
        wf = 'collect.yml'
        def state(runs):
            with patch.object(wd, 'runs', return_value=runs), patch.object(wd, 'croniter', None), \
                 patch.object(wd, 'data_stale', return_value={}), \
                 patch.object(wd.glob, 'glob', return_value=['.github/workflows/' + wf]):
                return wd.main()[1][0]['status']
        r = dict(t=wd.NOW, createdAt=str(wd.NOW), status='completed', event='workflow_dispatch', conclusion='failure')
        self.assertEqual(state([r]), 'cooldown')
        self.assertEqual(state([r]*3), 'gave_up')
        self.assertEqual(state([dict(r, status='queued'), r]), 'running')
        self.assertEqual(state([dict(r, event='schedule')]), 'rerun')

    def test_prices(self):
        def pack(**rows):
            return dict(items={sym: dict(v=v) for sym,v in rows.items()}, updated='2026-12-24', count=len(rows))
        base, left, right = pack(A=1, B=1), pack(A=2, B=1), pack(A=1, B=2)
        self.assertEqual(pub.merge_prices(base, left, right), pack(A=2, B=2))
        for bad in [pack(A=3, B=1), pack(A=1), dict(right, count=4), dict(right, updated='2026-12-23')]:
            with self.assertRaises(ValueError):
                pub.merge_prices(base, left, bad)


if __name__ == '__main__':
    unittest.main()
