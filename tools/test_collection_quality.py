"""수집 실패와 공시 단위 차이를 외부 요청 없이 재현한다."""
import copy
from datetime import date
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch, mock_open
import yaml

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from tools import watchdog
import check_health as health
import collect
import collect_prices as prices
import data_checks as checks
import krx_close as krx


class Quality(unittest.TestCase):
    def test_retry_skips_broken_day_and_preserves_provisional(self):
        with tempfile.TemporaryDirectory() as folder:
            p = Path(folder)
            for d in (7, 8):
                (p / ('202612%02d.json' % d)).write_text('{"naver":1,"c":{"005930":1}}')
            response = {str(i).zfill(6): 320 for i in range(1500)}
            with patch.object(krx, 'DIR', folder), patch.object(krx, 'NONE', str(p / '_none.json')), \
                    patch.object(krx, 'START', date(2026, 12, 7)), patch.object(krx, 'datetime') as clock, \
                    patch.object(krx, 'get_key', return_value='test'), \
                    patch.object(krx.time, 'sleep'), patch.object(krx, 'day_close', side_effect=[RuntimeError('test'), response]) as fetch:
                clock.now.return_value.date.return_value = date(2026, 12, 10)
                clock.now.return_value.hour = 14
                krx.fetch(retry=True)
                self.assertEqual([call.args[1].day for call in fetch.call_args_list], [8, 7])
                self.assertEqual(health.provisional_days(p), ['20261208'])
                self.assertEqual(json.loads((p / '20261207.json').read_text()), {'c': response})

    def test_incomplete_market_does_not_replace_provisional(self):
        original = {str(i).zfill(6): 200 for i in range(2000)}
        response = {str(i).zfill(6): 300 for i in range(500, 2500)}
        self.assertFalse(krx.sufficient_coverage(response, original))
        self.assertFalse(krx.sufficient_coverage(dict(list(original.items())[:1499]), {}))
        self.assertTrue(krx.sufficient_coverage(dict(list(original.items())[:1900]), original))
        with tempfile.TemporaryDirectory() as folder:
            p = Path(folder) / "20261207.json"
            prior = json.dumps({"naver": 1, "c": original})
            p.write_text(prior)
            with patch.object(krx, "DIR", folder), patch.object(krx, "NONE", str(p.parent / "_none.json")), \
                    patch.object(krx, "START", date(2026, 12, 7)), patch.object(krx, "datetime") as clock, \
                    patch.object(krx, "get_key", return_value="test"), patch.object(krx.time, "sleep"), \
                    patch.object(krx, "day_close", return_value=response):
                clock.now.return_value.date.return_value = date(2026, 12, 8)
                clock.now.return_value.hour = 14
                krx.fetch(retry=True)
            self.assertEqual(p.read_text(), prior)

    def test_flow_writers_share_lock(self):
        def lock(name):
            return yaml.safe_load((ROOT / '.github/workflows' / name).read_text())['concurrency']
        self.assertEqual(lock('collect_flow.yml'), lock('flow_cum.yml'))
        self.assertFalse(lock('collect_flow.yml')['cancel-in-progress'])

    def test_negative_dividend_is_not_a_loss_ratio(self):
        def run(rows):
            result = dict(status='000', list=[dict(se=k, stock_knd=t, thstrm=v) for k, t, v in rows])
            with patch.object(collect, 'api_get', return_value=result):
                return collect.fetch_dividend('test', 2016)
        self.assertEqual(run([('주당현금배당금','보통주','-213'), ('현금배당수익률','','-10.54'),
                              ('현금배당성향','','-24.94')]),
                         {'dps':None,'yield':None,'payout':-24.94})
        self.assertIsNone(run([('주당현금배당금','기말','-5'),('주당현금배당금','중간','15')])['dps'])
        self.assertEqual(run([('주당현금배당금','보통주','0')])['dps'], 0)

    def test_dividend_sign_requires_same_filing_and_amounts(self):
        def read(number='20170331004082', dps=8, year=2016, rate=-.3):
            rows = [dict(rcept_no=number, se=label, stock_knd='-', thstrm=str(value)) for label, value in
                    [('주당현금배당금(원)', dps), ('현금배당수익률(%)', rate), ('(연결)현금배당성향(%)', -1)]]
            with patch.object(collect, 'api_get', return_value=dict(status='000', list=rows)):
                return collect.fetch_dividend('test', year)
        self.assertEqual(read(), dict(dps=8, payout=-1, **{'yield': .3}))
        self.assertIsNone(read('other')['yield'])
        self.assertIsNone(read(year=2017)['yield'])
        self.assertIsNone(read(dps=9)['yield'])
        self.assertEqual(read(rate=.4)['yield'], .4)

    def test_regular_start_requires_independent_closes(self):
        # 468760 · 2025-12-30, 2026-12-22. 거래소·네이버·Yahoo 보관 자료.
        a, b = 20251230, 20261222
        chart = {'d':[[a,2115],[b,2120]]}
        item = {'years':{'2026':-.47},'asof':'2026-12-22'}
        def run(marker=0, base=2115, close=2120):
            with patch('builtins.open', mock_open(read_data=json.dumps({'naver':marker,'c':{'468760':base}}))), \
                    patch('collect_anchor.actions', return_value={}):
                return prices.crosscheck_kr('468760',copy.deepcopy(item),item,
                    lambda *_: ({a:2130,b:2120},{a:2115,b:close}),chart)
        self.assertEqual(run()['years']['2026'], .24)
        self.assertEqual(run(marker=1),item)
        self.assertEqual(run(base=2130),item)
        self.assertEqual(run(close=2110),item)

    def test_non_calendar_year_audit(self):
        d = dict(fy_end=3, annual=[dict(p=2025, rev=100)], quarterly=[
            dict(y=2024,q=2,rev=25),dict(y=2024,q=3,rev=25),dict(y=2024,q=4,rev=25),
            dict(y=2025,q=1,rev=25),dict(y=2025,q=2,rev=100)])
        self.assertEqual(checks.annual_issues(d),{})
        d['quarterly'][0]['rev'] = 100
        self.assertEqual(checks.annual_issues(d),{2025:'대조'})

    def test_failed_api_is_not_a_missed_schedule(self):
        path = str(ROOT / '.github/workflows/collect_us.yml')
        with patch.object(watchdog, 'gh', return_value=''), patch.object(watchdog.glob, 'glob', return_value=[path]), \
                patch.object(watchdog, 'data_stale', return_value={'collect_us.yml':'지연'}):
            want, report = watchdog.main()
            self.assertEqual(want, {})
            self.assertEqual(report, [dict(workflow='collect_us.yml',status='unknown')])
        with patch.object(watchdog, 'gh', return_value='[]'):
            self.assertEqual(watchdog.runs('collect_us.yml'), [])

    def test_recovery_requires_later_success(self):
        old = {'checked':'2026-12-22 15:33','sources':[{'key':'wd_collect_us.yml','status':'bad'}]}
        def status(t='', **extra):
            s = dict(succeeded={'collect_us.yml':t}, **extra)
            return [r['status'] for r in health.watchdog_updates(old,s)]
        self.assertEqual(status(), ['warn'])
        self.assertEqual(status('2026-12-21T21:15:00Z'), ['warn'])
        self.assertEqual(status('2026-12-22T21:15:00Z'), ['ok'])
        later = dict(checked='2026-12-23 09:10', sources=list(health.watchdog_updates(old, {})))
        self.assertEqual(next(health.watchdog_updates(later, {'succeeded':{'collect_us.yml':'2026-12-22T21:15:00Z'}}))['status'], 'ok')
        self.assertEqual(status(gave_up=[{'workflow':'collect_us.yml'}]), [])


if __name__ == '__main__':
    unittest.main()
