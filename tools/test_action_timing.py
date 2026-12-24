"""발표 시각과 대기열을 재현한다. 운영 시세·수집 API는 사용하지 않는다."""
from datetime import datetime, date
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

import yaml

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import krx_close as krx


class ScheduledClose(unittest.TestCase):
    def replay(self, now, days, response, expected_calls, expected_status, closed=()):
        with tempfile.TemporaryDirectory() as folder:
            p = Path(folder)
            none = p / '_none.json'
            none.write_text(json.dumps(list(closed)))
            original = json.dumps({'naver': 1, 'c': {'005930': 123}})
            for day in days:
                (p / (day + '.json')).write_text(original)
            with patch.object(krx, 'datetime') as clock, patch.object(krx, 'DIR', folder), \
                    patch.object(krx, 'NONE', str(none)), patch.object(krx, 'START', date(2026, 12, 15)), \
                    patch.object(krx, 'get_key', return_value='dummy'), patch.object(krx, 'log'), \
                    patch.object(krx, 'day_close', side_effect=response) as get, \
                    patch.object(krx, 'sync_recovered') as sync, patch.object(krx.time, 'sleep'):
                clock.now.return_value = datetime.fromisoformat(now).replace(tzinfo=krx.KST)
                result = krx.fetch(retry=True)
                self.assertEqual([a.args[1].strftime('%Y%m%d') for a in get.call_args_list], expected_calls)
                self.assertEqual(result, expected_status)
                for day in days:
                    if not sync.called or day not in sync.call_args.args[0]:
                        self.assertEqual((p / (day + '.json')).read_text(), original)
                self.assertEqual(json.loads(none.read_text()), list(closed))

    def test_early_retry_keeps_provisional_and_skips_network(self):
        for clock in ('2026-12-24T03:56', '2026-12-24T05:34', '2026-12-24T12:59'):
            with self.subTest(clock=clock):
                self.replay(clock, ['20261223'], [{}], [], 0)

    def test_older_days_still_requested(self):
        prices = {str(i).zfill(6): 100 for i in range(1500)}
        self.replay('2026-12-24T05:34', ['20261223', '20261222'], [prices], ['20261222'], 0)
        self.replay('2026-12-24T05:34', ['20261223', '20261222'], [{}], ['20261222'], 1)

    def test_late_empty_timeout_and_incomplete_remain_failures(self):
        for response in ({}, RuntimeError('TimeoutError'), {'005930': 1}):
            with self.subTest(response=response):
                self.replay('2026-12-24T13:00', ['20261223'], [response], ['20261223'], 1)

    def test_weekend_and_known_closure(self):
        for now in ('2026-12-19T16:00', '2026-12-20T16:00', '2026-12-21T12:59'):
            self.replay(now, ['20261218'], [{}], [], 0)
        self.replay('2026-12-21T13:00', ['20261218'], [{}], ['20261218'], 1)
        self.replay('2026-12-28T12:59', ['20261224'], [{}], [], 0, ('20261225',))


class QueueAndPages(unittest.TestCase):
    def test_queued_checkouts(self):
        for name in ('collect_anchor_kr', 'collect_flow', 'collect_prices', 'collect_chart_us', 'collect_indices'):
            with self.subTest(name=name):
                config = yaml.load((ROOT / '.github/workflows' / (name + '.yml')).read_text(),
                                   Loader=yaml.BaseLoader)
                checkouts = [s for job in config['jobs'].values() for s in job.get('steps', [])
                             if s.get('uses', '').startswith('actions/checkout@')]
                self.assertEqual(len(checkouts), 1)
                ref = checkouts[0].get('with', {}).get('ref', '')
                self.assertIn("github.ref == 'refs/heads/main'", ref)
                self.assertIn("github.event_name != 'push'", ref)
                self.assertIn("&& 'refs/heads/main' || github.sha", ref)
                self.assertEqual(config['concurrency']['cancel-in-progress'], 'false')

    def test_pages_has_local_metadata(self):
        config = yaml.safe_load((ROOT / '_config.yml').read_text())
        self.assertEqual(config['title'], 'earnings-card2')
        self.assertIsInstance(config['description'], str)
        self.assertEqual(config['github'], [])
        self.assertEqual(config['url'] + config['baseurl'], 'https://heecheoldo.github.io/earnings-card2')


if __name__ == '__main__':
    unittest.main()
