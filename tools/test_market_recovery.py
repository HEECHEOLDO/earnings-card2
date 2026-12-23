"""정규장 원본 지연·재시도와 공시 비교 기준의 오프라인 회귀 시험."""
from datetime import date
from io import BytesIO
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch
from urllib.error import HTTPError

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import collect
import collect_rank
import krx_close as krx


class MarketRecovery(unittest.TestCase):
    def test_portal_messages_are_classified_without_echo(self):
        for body, label in [(b'<returnReasonCode>30</returnReasonCode>private-marker', '30'),
                            (b'NO_OPENAPI_SERVICE_ERROR private-marker', '12'),
                            (b'{"resultCode":"22","resultMsg":"private-marker"}', '22')]:
            error = HTTPError('private-marker', 400, 'private-marker', {}, BytesIO(body))
            with patch('urllib.request.urlopen', side_effect=error) as call:
                with self.assertRaises(RuntimeError) as cm:
                    krx.day_close('dummy', date(2026, 12, 22))
            self.assertIn('포털 ' + label, str(cm.exception))
            self.assertNotIn('private-marker', str(cm.exception))
            self.assertEqual(call.call_count, 1)

    def test_temporary_network_failure_then_success(self):
        reply = dict(header=dict(resultCode='00'), body=dict(pageNo=1, totalCount=1,
                     items=dict(item=dict(basDt='20261222', srtnCd='468760', clpr='2120'))))
        with patch('urllib.request.urlopen', side_effect=[TimeoutError(), BytesIO(json.dumps(reply).encode())]), \
                patch('time.sleep') as sleep:
            self.assertEqual(krx.day_close('dummy', date(2026, 12, 22)), {'468760': 2120})
            sleep.assert_called_once()

    def test_rank_failure_and_no_change_are_distinct(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder, 'rank.json')
            old = json.dumps(dict(cols=dict(now=dict(date='2026-12-04', us_date='2026-12-22'))))
            path.write_text(old)
            with patch.object(collect_rank, 'OUT', str(path)), patch.object(collect_rank, 'START', 3000), \
                    patch.object(collect_rank, 'last_trading', side_effect=RuntimeError('HTTP 400')), \
                    patch.object(collect_rank, 'log'), patch.object(collect_rank, 'get_key', return_value='test'):
                self.assertEqual(collect_rank.main(), 1)
            self.assertEqual(path.read_text(), old)

    def test_retry_updates_matching_chart_week_and_anchor_only(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            path = root / '005930.json'
            anchor = root / 'anchor.json'
            chart = dict(u='KRW', d=[[20261221, 1000], [20261222, 1010]],
                         w=[[20261222, 1010]], r={'end': 20261222})
            path.write_text(json.dumps(chart))
            point = dict(d='2026-12-22', v=1010)
            anchor.write_text(json.dumps(dict(kr=dict(items={'005930':dict(now=point)}), us=point)))
            changes = {'20261222': ({'005930': 1010}, {'005930': 1005})}
            with patch.object(krx, 'load', return_value={'005930': {'20261222': 1005}}):
                krx.sync_recovered(changes, root, anchor)
                first = path.read_bytes()
                krx.sync_recovered(changes, root, anchor)
                self.assertEqual(path.read_bytes(), first)
            result = json.loads(first)
            self.assertEqual(result['d'], [[20261221, 1000], [20261222, 1005]])
            self.assertEqual(result['w'], [[20261222, 1005]])
            self.assertEqual(result['r'], chart['r'])
            result = json.loads(anchor.read_bytes())
            self.assertEqual(result['kr']['items']['005930']['now']['v'], 1005)
            self.assertEqual(result['us'], point)

    def test_guard_adjustment_stale_copy_and_gap(self):
        rows = [[20261221, 1000], [20261222, 1010]]
        for day, old, new in [('20261222', 1010, 2020), ('20261222', 1012, 1005),
                              ('20261218', 1010, 1005), ('20261222', 1010, 1010)]:
            with patch.object(krx, 'load', return_value={'005930': {day: new}}):
                self.assertFalse(krx.recovered_prices('005930', rows, {day: ({'005930':old}, {'005930':new})}))

    def test_scope_change_cannot_create_a_quarter(self):
        def run(scope):
            def fetch(_, y, tag):
                if tag == collect.REPRT['Q3']:
                    return [dict(fs_div=scope, amount=3467107112, rcept_no='20251114001281')]
                if tag == collect.REPRT['YEAR']:
                    return [dict(fs_div='OFS', amount=10884865055, rcept_no='20260325000345')]
            def pick(rows, kind, cumulative, prior=False):
                return None if prior else rows[0]['amount']
            with patch.object(collect, 'fetch_fs', fetch), patch.object(collect, 'pick_account', pick), \
                    patch.object(collect, 'log'), patch.dict(collect.LAST_FY_END):
                return [q['rev'] for q in collect.collect_quarterly('sample', 2026, [2025]) if q['q']==4]
        self.assertEqual(run('OFS'), [74.2])
        self.assertEqual(run('CFS'), [])

    def test_retry_only_commits_verified_days(self):
        for response, expected in [(RuntimeError("HTTP 400"), 1), ({}, 1),
                                  ({"005930": 105}, 1), (None, 0)]:
            with self.subTest(expected=expected), tempfile.TemporaryDirectory() as folder:
                p = Path(folder)
                path = p / '20261222.json'
                prices = {'%06d' % i: 500 for i in range(1500)}
                prices['005930'] = 1010
                original = json.dumps(dict(c=prices, naver=1))
                path.write_text(original)
                updated = dict(prices, **{'005930': 1005})
                with patch.object(krx, 'DIR', folder), patch.object(krx, 'NONE', str(p/'_none.json')), \
                        patch.object(krx, 'START', date(2026, 12, 22)), patch.object(krx, 'datetime') as clock, \
                        patch.object(krx, 'get_key', return_value='test'), patch.object(krx.time, 'sleep'), \
                        patch.object(krx, 'day_close', side_effect=[updated if response is None else response]), \
                        patch.object(krx, 'sync_recovered') as sync, patch.object(krx, 'log'):
                    clock.now.return_value.date.return_value = date(2026, 12, 23)
                    clock.now.return_value.hour = 14
                    self.assertEqual(krx.fetch(retry=True), expected)
                    if expected:
                        self.assertEqual(path.read_text(), original)
                        sync.assert_not_called()
                    else:
                        sync.assert_called_once_with({'20261222': (prices, updated)})
                        self.assertEqual(krx.fetch(retry=True), 0)
                        self.assertEqual(sync.call_count, 1)

    def test_mixed_scope_requires_exact_same_scope_comparative(self):
        def run(amt):
            def fetch(_, y, tag):
                if tag == collect.REPRT['Q3'] and y == 2025:
                    return [dict(fs_div='CFS', amount=3467107112, rcept_no='20251114001281')]
                if tag == collect.REPRT['YEAR'] and y == 2025:
                    return [dict(fs_div='OFS', amount=10884865055, rcept_no='20260325000345')]
                if tag == collect.REPRT['Q3'] and y == 2026:
                    return [dict(fs_div='OFS', sj_div='IS', currency='KRW', amount=92780189608,
                                 frmtrm_add_amount=amt, rcept_no='20261116000203')]
            def pick(rows, kind, cumulative, prior=False):
                return None if prior else rows[0].get('thstrm_amount', rows[0]['amount'])
            with patch.object(collect, 'fetch_fs', fetch), patch.object(collect, 'pick_account', pick), \
                    patch.object(collect, 'log'), patch.dict(collect.LAST_FY_END):
                return [q['rev'] for q in collect.collect_quarterly('sample', 2026, [2025, 2026]) if q['q']==4]
        self.assertEqual(run(3467107112), [74.2])
        self.assertEqual(run(3467107111), [])
        self.assertEqual(run(None), [])

    def test_sales_review_reopens_after_changes(self):
        import check_health as health
        row = dict(year=2025, annual=10**10, nine=7*10**9, quarters=[10**9, 2*10**9, 3*10**9],
                   restated=[1], receipts=['20260323001299']*5)
        d = dict(annual=[dict(p=2025, rev=100)], quarterly=[
            dict(y=2025, q=i, rev=v, restated=i==1) for i, v in enumerate((10, 20, 30, 30), 1)])
        self.assertTrue(health.matches_sales_review(d, 2025, row))
        for edit in (dict(rev=10.1), dict(restated=False), dict(receipt='20260101000000')):
            q = [dict(d['quarterly'][0], **edit), *d['quarterly'][1:]]
            self.assertFalse(health.matches_sales_review(dict(d, quarterly=q), 2025, row))
        self.assertFalse(health.matches_sales_review(d, 2025, dict(row, nine=7006000000)))
        self.assertFalse(health.matches_sales_review(d, 2025, dict(row, receipts=[])))
        self.assertFalse(health.matches_sales_review(dict(d, fy_end=6), 2025, row))


if __name__ == '__main__':
    unittest.main()
