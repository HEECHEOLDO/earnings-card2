"""장중 실행·장 마감 후 재수집·임시본 분리를 저장 자료로 재현한다."""
from contextlib import chdir
from datetime import date, datetime
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch
import yaml

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import collect_anchor as anchor
import collect_anchor_extra as extra
import krx_close as krx
from kr_session import closed_day, price_rows


class KoreanSession(unittest.TestCase):
    def test_cutoff(self):
        for stamp, day in [('2026-12-24T11:57', '2026-12-23'),
                           ('2026-12-24T15:39', '2026-12-23'),
                           ('2026-12-24T15:40', '2026-12-24'),
                           ('2026-12-21T11:30', '2026-12-18'),
                           ('2026-12-20T16:00', '2026-12-18')]:
            self.assertEqual(closed_day(datetime.fromisoformat(stamp)).isoformat(), day)

    def test_new_year_anchor(self):
        # 2027-01-01 실행은 기준일이 신정(휴장)이라 n년 전 1월에는 그 날짜 이전 거래일이 없다.
        # 2027-01-01 07:29 수집에서 3,089종목 모두 '기준점 없음'이 됐다 — 직전 달 마지막 거래일을 써야 한다.
        from datetime import timedelta
        rows, day = [], date(2005, 1, 3)
        while day <= date(2026, 12, 30):
            if day.weekday() < 5 and (day.month, day.day) not in ((1, 1), (12, 31)):
                rows.append((day.strftime('%Y%m%d'), 1000 + day.year))
            day += timedelta(days=1)

        def fake(code, start, end, frame):
            return [r for r in rows if start <= r[0] <= end] or None, None

        with patch.object(anchor, 'naver_rows', fake), patch.object(anchor, 'actions', lambda: {}):
            got, bad, why = anchor.kr_one('005930', date(2027, 1, 1), {})
        self.assertIsNone(why)
        self.assertEqual(bad, [])
        self.assertEqual(got['now'], {'d': '2026-12-30', 'v': 3026})
        self.assertEqual(got['1'], {'d': '2025-12-30', 'v': 3025})
        self.assertEqual(got['20'], {'d': '2006-12-29', 'v': 3006})
        with patch.object(anchor, 'naver_rows', fake), patch.object(anchor, 'actions', lambda: {}):
            mid, _, _ = anchor.kr_one('005930', date(2026, 12, 30), {})
        self.assertEqual({k: v for k, v in mid.items() if k != 'now'},
                         {k: v for k, v in got.items() if k != 'now'})

    def test_both_collectors_filter_input(self):
        # 427f5c0f의 삼성전자 일봉. 24일 행은 당일 장 마감 전 게시됐다.
        daily = [['날짜'], ['20261222', 0, 0, 0, 178900],
                 ['20261223', 0, 0, 0, 180800], ['20261224', 0, 0, 0, 183400]]
        for collector in (anchor, extra):
            with patch.object(collector, 'get_text', return_value=(json.dumps(daily), None)), \
                 patch.object(collector.time, 'sleep'), patch.object(anchor, 'krx_fix', side_effect=lambda c, v: v):
                for period in ('day', 'month'):
                    self.assertEqual(collector.naver_rows('005930', '20261223', '20261223', period),
                                     ([('20261223', 180800)], None))

    def test_unusable_rows(self):
        rows = [[], ['20261221',0,0,0,True], ['20260230',0,0,0,1], ['20261222',0,0,0,'inf'], ['20261223',0,0,0,180800]]
        self.assertEqual(price_rows(rows + rows[-1:], '20260101', '20261223'), [('20261223', 180800)])
        self.assertIsNone(price_rows(rows + [['20261223',0,0,0,1]], '20260101', '20261223'))

    def test_cache_from_older_code_is_never_reused(self):
        day = date(2026, 12, 24)
        with tempfile.TemporaryDirectory() as tmp, patch.object(anchor, 'CACHE_KR', tmp + '/cache.json'):
            Path(anchor.CACHE_KR).write_text(json.dumps({'base': day.isoformat(), 'done': {'005930': {}}}))
            self.assertEqual(anchor.load_cache(day, False), {})
            anchor.save_cache(day, {'005930': {}})
            self.assertIn('005930', anchor.load_cache(day, False))

    def test_partial_refresh_is_not_a_complete_day(self):
        with tempfile.TemporaryDirectory() as tmp, chdir(tmp):
            day = date(2026, 12, 24)
            target = day.isoformat()
            folder = Path(anchor.CHART_DIR)
            folder.mkdir(parents=True)
            items = {str(100000 + i): {'now': {'d': target, 'v': 1}} for i in range(1500)}
            kr = {'items': items, 'asof': target}
            def save():
                Path(anchor.OUT).write_text(json.dumps({'kr': kr}))
            save()
            self.assertFalse(anchor.kr_complete(day))
            kr['close_checked'] = target
            save()
            self.assertFalse(anchor.kr_complete(day))
            for code in list(items)[:1470]:
                (folder / (code+'.json')).write_text(json.dumps({'d': [[20261224, 1]]}))
            self.assertTrue(anchor.kr_complete(day))
            kr['close_unverified'] = ['100000']
            save()
            self.assertFalse(anchor.kr_complete(day))
            kr['close_unverified'] = []
            items['100000']['now']['v'] = 2
            save()
            self.assertFalse(anchor.kr_complete(day))
            items['100000']['now']['v'] = 1
            save()
            (folder / '100000.json').write_text('invalid')
            self.assertFalse(anchor.kr_complete(day))

    def test_collection_date_pinned_at_start(self):
        class Clock(datetime):
            @classmethod
            def now(cls, tz=None):
                return cls(2026, 12, 24, 11, 57, tzinfo=tz)
        with tempfile.TemporaryDirectory() as tmp, chdir(tmp), patch.object(anchor,'datetime',Clock), \
                patch.object(anchor, 'log'), patch.object(anchor,'collect_kr') as collect, \
                patch.object(sys, 'argv', ['collect_anchor.py', '--kr', '--base', '2026-12-24']):
            Path('data').mkdir()
            Path(anchor.IN_RET).write_text(json.dumps({'items': {'005930': {'name': '삼성전자'}}}))
            collect.return_value = ({'005930': {'now': {'d': '2026-12-23', 'v': 180800}}}, {}, {})
            anchor.main()
            self.assertEqual(collect.call_args.args[2], date(2026,12,23))
            self.assertEqual(json.loads(Path(anchor.OUT).read_text())['kr']['close_checked'], '2026-12-23')

    def test_stopgap_keeps_unverified_intraday_out(self):
        with tempfile.TemporaryDirectory() as tmp, chdir(tmp), patch.object(krx, 'datetime') as clock, \
                patch.object(krx, 'log'):
            folder = Path('data/chart/kr')
            folder.mkdir(parents=True)
            market = Path('data/krx')
            market.mkdir()
            previous = market/'20261223.json'
            previous.write_text('{"c":{"005930":180800}}')
            codes = ['%06d' % i for i in range(1502)]
            for i in range(1502):
                (folder / ('%06d.json' % i)).write_text('{"d":[[20261224,1]]}')
            target = market/'20261224.json'
            clock.now.return_value = datetime(2026,12,24,16,40,tzinfo=krx.KST)
            krx.stopgap(set())
            self.assertFalse(target.exists())
            kr_day = dict(asof='2026-12-24', close_checked='2026-12-24', young=codes[:-1],
                          close_unverified=[codes[0]], items={codes[-1]: {'now': {'d': '2026-12-24', 'v': 2}}})
            Path(anchor.OUT).write_text(json.dumps({'kr': kr_day}))
            clock.now.return_value = datetime(2026,12,24,13,42,tzinfo=krx.KST)
            krx.stopgap(set())
            self.assertFalse(target.exists())
            clock.now.return_value = datetime(2026,12,24,16,40,tzinfo=krx.KST)
            krx.stopgap(set())
            self.assertTrue(krx.is_stopgap(target))
            self.assertEqual(set(json.loads(target.read_text())['c']), set(codes[1:-1]))
            self.assertEqual(json.loads(previous.read_text()), {'c': {'005930': 180800}})

    def test_return_warning_waits_for_both_official_days(self):
        from tools.data_manifest import check_kr_return
        code = '012030'
        item = dict(asof='2026-12-23', years={'2026':85.21})
        chart = {'d': [[20251230,1474],[20261223,2440]]}
        for end, expected in [({}, 'pending'), ({'c': {code:2785},'naver':1}, 'pending'),
                              ({'c': {code:2785}}, 'basis_review'), ({'c': {code:2440}}, 'same_closes')]:
            counts = {}
            alerts = {key: [] for key in ('pending','basis_review','same_closes')}
            sources = {20251230: {'c': {code:1474}}, 20261223: end}
            check_kr_return(code, item, chart, counts, alerts, sources)
            self.assertEqual(counts['2025-12-30/2026-12-23']['compared'],1)
            self.assertEqual(alerts[expected],[code])
            self.assertEqual(sum(map(len,alerts.values())),1)
        other = dict(item, asof='2026-12-22')
        counts = {}
        check_kr_return(code, other, chart, counts, {}, {})
        self.assertEqual(counts,{})

    def test_workflow_creates_temporary_only_after_collection(self):
        cfg = yaml.load((ROOT/'.github/workflows/collect_anchor_kr.yml').read_text(), Loader=yaml.BaseLoader)
        steps = cfg['jobs']['anchor-kr']['steps']
        commands = '\n'.join(s.get('run','') for s in steps)
        self.assertIn('--kr-complete', commands)
        self.assertNotIn('005930', commands)
        self.assertIn('krx_close.py --retry', commands)
        self.assertLess(commands.index('--defer-stopgap'), commands.index('collect_anchor.py --kr\n'))
        self.assertLess(commands.index('collect_anchor_extra.py'), commands.index('--stopgap-only'))


if __name__ == '__main__':
    unittest.main()
