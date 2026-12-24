"""공공데이터포털 주식시세 V3 규격과 시총 순위 실패 시 보존 동작. 외부 호출 없음."""
from datetime import date
import io
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.parse import parse_qs, urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import check_health
import collect_rank
import krx_close

DAY = date(2026, 12, 22)
PATH = '/1160100/GetStockSecuritiesInfoService_V3/getStockPriceInfo_V3'


def payload(rows, total, page=1, status='00'):
    body = dict(totalCount=total, pageNo=page, items=dict(item=rows))
    return io.BytesIO(json.dumps(dict(response=dict(header=dict(resultCode=status), body=body))).encode())


def sample(idx):
    return dict(srtnCd='%06d' % (idx * 10), basDt='20261222', itmsNm='예시회사%d' % idx,
                mrktCtg=('KOSPI' if idx % 2 else 'KOSDAQ'), clpr='2000', mrktTotAmt='20000000000')


class MarketV3(unittest.TestCase):
    def test_both_collectors_request_the_new_contract(self):
        def visit(url, **kwargs):
            parts = urlsplit(url)
            if parts.path != PATH:
                raise HTTPError('mock', 400, 'mock', {}, None)
            self.assertEqual((parts.scheme, parts.netloc), ('https', 'apis.data.go.kr'))
            params = parse_qs(parts.query)
            self.assertEqual(params['serviceKey'], ['test+only/'])
            self.assertEqual(params['basDt'], ['20261222'])
            self.assertEqual(params['resultType'], ['json'])
            n = int(params['pageNo'][0])
            self.assertIn(n, (1, 2))
            return payload([sample(i) for i in range((n-1)*1000, n*1000)], 2000, n)
        with patch('urllib.request.urlopen', side_effect=visit), patch('time.sleep'):
            closes = krx_close.day_close('test+only/', DAY)
            ranked = collect_rank.day_rows('test+only/', DAY)
        self.assertEqual(len(closes), 2000)
        self.assertEqual(closes['019990'], 2000)
        self.assertEqual(len(ranked), 2000)
        self.assertEqual(ranked[-1][-1], 20000000000)
        self.assertEqual(len(collect_rank.column(DAY,ranked)['all']),50)

    def test_rejects_errors_and_incomplete_pages(self):
        for fn in (krx_close.day_close, collect_rank.day_rows):
            for data in (payload([],0,status='30'), payload([sample(1)],1,page=2),
                         payload([dict(sample(1),basDt='20261221')],1),
                         payload([sample(1),sample(1)],2),payload([],2)):
                with self.subTest(fn=fn.__name__), patch('urllib.request.urlopen',return_value=data), patch('time.sleep'):
                    with self.assertRaises(RuntimeError):
                        fn('test', DAY)
            with patch('urllib.request.urlopen',return_value=payload([],0)):
                self.assertFalse(fn('test', DAY))

    def test_rejects_incomplete_market(self):
        for rows in ([sample(1)], [dict(sample(i),mrktCtg='KOSPI') for i in range(2000)],
                     [dict(sample(i),mrktTotAmt=0) for i in range(2000)]):
            with patch('urllib.request.urlopen',return_value=payload(rows,len(rows))):
                with self.assertRaises(RuntimeError):
                    collect_rank.day_rows('test',DAY)

    def test_rank_error_never_exposes_input(self):
        with patch('urllib.request.urlopen', side_effect=ValueError('private-marker')), patch('time.sleep'):
            with self.assertRaises(RuntimeError) as cm:
                collect_rank.day_rows('test',DAY)
        self.assertNotIn('private-marker', str(cm.exception))

    def test_do_not_publish_false_refresh_or_older_market(self):
        saved = dict(updated='2026-12-23', cols=dict(now=dict(date='2026-12-04',us_date='2026-12-22')))
        with tempfile.TemporaryDirectory() as tmp:
            f = Path(tmp,'rank.json')
            original = json.dumps(saved)
            for resp in (RuntimeError('mock'),(None,[]),(date(2026,12,3),[sample(1)])):
                f.write_text(original)
                with patch.object(collect_rank,'OUT',str(f)), patch.object(collect_rank,'START',3000), \
                        patch.object(collect_rank,'last_trading',side_effect=[resp]), patch.object(collect_rank,'log'), \
                        patch.object(collect_rank,'get_key',return_value='test'),patch.object(sys,'argv',['test']):
                    collect_rank.main()
                self.assertEqual(f.read_text(),original)

    def test_rank_refresh_keeps_other_markets_and_ignores_repeats(self):
        rows = [(r["srtnCd"], r["itmsNm"], r["mrktCtg"], int(r["mrktTotAmt"]))
                for r in (sample(i) for i in range(2000))]
        with tempfile.TemporaryDirectory() as tmp:
            f = Path(tmp,'rank.json')
            f.write_text(json.dumps(dict(cols=dict(now=dict(date="2026-12-04", us_date="2026-12-21", us=[1])))))
            with patch.object(collect_rank, 'OUT', str(f)), patch.object(collect_rank, 'START', 3000), \
                    patch.object(collect_rank, 'last_trading',return_value=(DAY,rows)), patch.object(collect_rank, 'log'), \
                    patch.object(collect_rank,'get_key',return_value='test'), patch.object(sys,'argv',['test']):
                collect_rank.main()
                current = json.loads(f.read_text())["cols"]["now"]
                self.assertEqual((current["date"],current["us_date"],current["us"]), ("2026-12-22","2026-12-21",[1]))
                self.assertEqual(len(current["kospi"]),50)
                with patch.object(collect_rank.os, 'replace') as replace:
                    collect_rank.main()
                    replace.assert_not_called()

    def test_scheduled_rank_reuses_only_complete_current_day(self):
        rows = [('%06d' % (i * 10), '회사%d' % i, 'KOSPI' if i < 100 else 'KOSDAQ',
                 (300 - i) * 10**8) for i in range(200)]
        saved = dict(unit='억원', top=50, cols=dict(now=collect_rank.column(DAY, rows)))
        with tempfile.TemporaryDirectory() as tmp, patch.object(collect_rank, 'datetime') as clock, \
                patch.object(collect_rank, 'START', 3000), patch.object(collect_rank, 'log'), \
                patch.object(collect_rank, 'get_key', return_value='test'), \
                patch.object(collect_rank, 'last_trading', side_effect=RuntimeError('TimeoutError')) as fetch, \
                patch.object(sys, 'argv', ['test']), patch.dict(collect_rank.os.environ, GITHUB_EVENT_NAME='schedule'):
            path = Path(tmp, 'rank.json')
            def run(obj, expected):
                initial = json.dumps(obj)
                path.write_text(initial)
                fetch.reset_mock()
                with patch.object(collect_rank, 'OUT', str(path)):
                    self.assertEqual(collect_rank.main(), expected)
                self.assertEqual(fetch.call_count, expected)
                self.assertEqual(path.read_text(), initial)
            clock.now.return_value.date.return_value = date(2026, 12, 23)
            run(saved, 0)
            for change in (lambda x: x.update(src='temp'), lambda x: x['kospi'].pop(),
                           lambda x: x['kosdaq'].reverse(), lambda x: x['all'][0].__setitem__(2, 0),
                           lambda x: x['all'].__setitem__(1, x['all'][0]),
                           lambda x: x['all'][0].__setitem__(1, '다른 이름')):
                broken = json.loads(json.dumps(saved))
                change(broken['cols']['now'])
                run(broken, 1)
            with patch.dict(collect_rank.os.environ, GITHUB_EVENT_NAME='workflow_dispatch'):
                run(saved, 1)
            clock.now.return_value.date.return_value = date(2026, 12, 24)
            run(saved, 1)
            clock.now.return_value.date.return_value = date(2026, 12, 28)
            saved['cols']['now']['date'] = '2026-12-25'
            run(saved, 0)

    def test_rank_freshness_uses_domestic_date(self):
        data = dict(updated='2026-12-23',cols=dict(now=dict(date='2026-12-04',us_date='2026-12-22')))
        with patch.object(check_health, 'jload',return_value=data):
            self.assertEqual(check_health.last_date(['data/rank.json'])[0],date(2026,12,4))
            del data['cols']['now']['date']
            self.assertIsNone(check_health.last_date(['data/rank.json'])[0])


if __name__ == '__main__':
    unittest.main()
