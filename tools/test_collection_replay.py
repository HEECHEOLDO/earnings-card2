"""실제 수집 실패를 최소 입력으로 재현한다. 외부 호출은 하지 않는다."""
from datetime import date, datetime
from pathlib import Path
from unittest.mock import patch
import io
import json
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import collect_anchor as anchor
import collect_chart_us as chart
import collect_prices as prices
import collect_us as us
import data_checks as checks
import fix_close
import krx_close as krx
import sync_nc


class Replay(unittest.TestCase):
    def test_same_report_keeps_pretax_label(self):
        source = Path(__file__).resolve().parents[1] / 'data/us/JPM.json'
        old = dict(json.loads(source.read_text(encoding='utf-8')), op_kind='pretax')
        incoming = {k: v for k, v in old.items() if k != 'op_kind'}
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder, 'JPM.json')
            path.write_text(json.dumps(old))
            self.assertFalse(us.save_company(path, 'JPM', incoming))
            self.assertEqual(json.loads(path.read_text()), old)
            self.assertNotIn('op_kind', incoming)
            explicit = dict(incoming, op_kind=None)
            self.assertFalse(us.save_company(path, 'JPM', explicit))
            self.assertEqual(json.loads(path.read_text()), explicit)
        for key in ('cik', 'code', 'unit', 'currency', 'fye'):
            self.assertFalse(us.same_op_history(old, dict(incoming, **{key: None})))
        for key in ('annual', 'quarterly'):
            rows = old[key]
            self.assertFalse(us.same_op_history(old, dict(incoming, **{key: rows[:-1]})))
            self.assertFalse(us.same_op_history(old, dict(incoming, **{
                key: [dict(r, op=None) for r in rows]})))

    def test_sec_missing_period_holds_one_file(self):
        # INFQ 2024년의 10-K와 합병 후 10-Q 비교 기간이 다른 경우
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder, 'INFQ.json')
            old = dict(code='INFQ', annual=[dict(p=2024, rev=28.1), dict(p=2025, rev=31.1)], quarterly=[])
            raw = json.dumps(old)
            path.write_text(raw)
            self.assertIn('누락', us.save_company(path, 'INFQ', dict(old, annual=old['annual'][1:])))
            self.assertEqual(path.read_text(), raw)
            self.assertFalse(us.save_company(Path(folder, 'AAPL.json'), 'AAPL', dict(old, code='AAPL')))
            self.assertEqual(path.read_text(), raw)

    def test_krx_rejects_malformed_or_incomplete_response(self):
        def page(rows, total=2):
            body = dict(totalCount=total, items=dict(item=rows))
            return dict(response=dict(header=dict(resultCode='00'), body=body))

        def get(*pages):
            responses = [io.BytesIO(json.dumps(p).encode()) for p in pages]
            with patch.object(krx.urllib.request, 'urlopen', side_effect=responses), patch.object(krx.time, 'sleep'):
                return krx.day_close('test', date(2026, 12, 17))

        a = dict(basDt='20261217', srtnCd='078340', clpr='29050')
        b = dict(a, srtnCd='005930')
        self.assertEqual(get(page([a]), page(b)), {'078340': 29050, '005930': 29050})
        self.assertEqual(get(page([], 0)), {})
        for pages in [({},), (page([a]), page([])), (page([a]), page([a])),
                      (page([a]), page([b], 3)), (page([dict(a, basDt='20261218')], 1),),
                      (page([dict(a, clpr='0')], 1),)]:
            with self.subTest(pages=pages), self.assertRaises(RuntimeError):
                get(*pages)

    def test_provisional_is_not_a_second_source(self):
        with tempfile.TemporaryDirectory() as folder:
            p = Path(folder, '20261217.json')
            p.write_text(json.dumps(dict(naver=1, c={'078340': 29250})))
            rows = [('20261217', 29050)]
            with patch.object(krx, '_KRX', [None]), patch.object(fix_close, '_KRX', None), \
                    patch.object(krx.glob, 'glob', return_value=[str(p)]):
                self.assertEqual(krx.krx_fix('078340', rows), rows)
                self.assertFalse(fix_close.krx())

    def test_two_price_bases(self):
        known = {'20251230': 1154, '20260819': 930, '20260820': 1992, '20261008': 2345}
        days = ['20250228', *known, '20261217']
        raw = list(zip(days, [5919, 2470, 1991, 1992, 1552, 2345]))
        with patch.object(krx, 'load', return_value={'210120': known}):
            fixed = krx.krx_fix('210120', raw)
            self.assertEqual([v for _, v in fixed[1:]], [2885, 2325, 1992, 2345, 2345])
            self.assertEqual(krx.krx_fix('210120', fixed), fixed)
            self.assertEqual(prices.yearly_from_pairs(fixed)[0]['2026'], -18.72)
        daily = [('20251230', 190), ('20260507', 190), ('20260508', 475), ('20261208', 6)]
        fixed = checks.adjust_events('238500', daily, anchor.actions())
        self.assertEqual([v for _, v in fixed], [475, 475, 475, 6])
        self.assertEqual(checks.adjust_events('238500', fixed, anchor.actions()), fixed)
        monthly = [[], ['20251230', 0, 0, 0, 190], ['20260430', 0, 0, 0, 190],
                   ['20260529', 0, 0, 0, 190], ['20261208', 9, 9, 4, 6]]
        with patch.object(prices, 'get_text', return_value=(json.dumps(monthly), None)), \
                patch.object(prices, 'naver_daily', return_value=None):
            self.assertEqual(prices.from_naver('238500')[0]['2026'], -98.74)

    def test_regressing_history(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder, 'AES.json')
            old = dict(d=[[20261130, 15.03], [20261201, 15.04]], w=[[20261201, 15.04]])
            path.write_text(json.dumps(old))
            self.assertTrue(chart.can_update(path, old))
            self.assertFalse(chart.can_update(path, dict(old, d=[[20260928, 260]])))
            self.assertFalse(chart.can_update(path, dict(old, w=[])))
            self.assertEqual(checks.US_LAST_SESSION['AES'], '2026-12-01')

    def test_adjusted_return_uses_original_anchor(self):
        with tempfile.TemporaryDirectory() as folder:
            p = Path(folder)
            r = dict(market='US', av=dict(asof='2026-10-15', y=71.21), asof='2026-12-18',
                     nc=[171.57, 148.74, '2026-12-18'], ncb='2026-10-15', years={'2026': 48.42})
            ret, mon = p/'returns.json', p/'monthly.json'
            ret.write_text(json.dumps(dict(items={'SOXX': r})))
            mon.write_text(json.dumps(dict(items={'SOXX': dict(s='2026-10', asof='2026-10-15', v=[171.57])})))
            (p/'SOXX.json').write_text(json.dumps(dict(d=[[20261015, 171.57], [20261218, 148.74]])))
            with patch.multiple(sync_nc, RET=ret, MON=mon, CH=p):
                sync_nc.main()
                saved = ret.read_bytes()
                self.assertEqual(json.loads(saved)['items']['SOXX']['years']['2026'], 48.43)
                sync_nc.main()
                self.assertEqual(ret.read_bytes(), saved)


    def test_delayed_kr_run(self):
        self.assertEqual(prices.kr_close_limit(datetime(2026, 12, 22, 9, 12)), "20261221")
        self.assertEqual(prices.kr_close_limit(datetime(2026, 12, 22, 15, 40)), "20261222")
        self.assertEqual(prices.kr_close_limit(datetime(2026, 12, 21, 3)), "20261218")
        rows = [[], ["20251230", 0, 0, 0, 29050], ["20261222", 0, 0, 0, 28550]]
        with patch.object(prices, "kr_close_limit", return_value="20261221"), \
                patch.object(prices, "get_text", return_value=(json.dumps(rows), None)) as get:
            self.assertEqual(prices.from_naver("078340"), (None, "마감 전 시세 제외"))
            self.assertIn("endTime=20261221", get.call_args.args[0])

    def test_provider_outage_and_fallback(self):
        # 원본을 내려받지 못할 때 전체 목록을 재시도하지 않는다.
        def sample():
            return dict(market="US", asof="2026-10-15", ac="etf", years={"2026":71.21})
        batch = {"X%d" % i: sample() for i in range(80)}
        batch["AES"] = sample()
        unavailable = set()
        rows = [("2026-10-15",171.57),("2026-12-18",148.74),("2026-12-21",170)]
        with (patch.object(prices, "last_closed_weekday", return_value="2026-12-18"),
              patch.object(prices, "_nq_rows", return_value=[]) as primary,
              patch.object(prices, "_yh_rows", return_value=rows),
              patch.object(prices, "_cnbc_quotes", return_value={}),
              patch.object(prices, "_cmc_prices", return_value=("", {}))):
            for start in (0,40):
                prices.nowcast_us({**{"X%d" % i:batch["X%d" % i] for i in range(start,start+40)},
                                    "AES":batch["AES"]}, unavailable)
            self.assertEqual(primary.call_count,12)
            self.assertEqual(batch["AES"],sample())
            self.assertTrue(all(r["years"]["2026"]==48.43 and r["asof"]=="2026-12-18"
                                for k,r in batch.items() if k!="AES"))

    def test_changed_base_keeps_previous_return(self):
        row = dict(market='US', asof='2026-12-18', years={'2026': 10},
                   nc=[100, 110, '2026-12-18'], ncb='2026-10-15', av={'asof':'2026-10-15','y':0})
        with (patch.object(prices, "last_closed_weekday", return_value="2026-12-21"),
              patch.object(prices, "_nq_rows", return_value=[("2026-10-15",97), ("2026-12-21",115)]),
              patch.object(prices, "_cnbc_quotes", return_value={})):
            prices.nowcast_us({"TEST": row}, inputs=(("", {}), {}))
        self.assertEqual(row["nc"], [100, 110, '2026-12-18'])
        self.assertEqual(row["years"]["2026"], 10)

    def test_wrong_symbol_currency_and_missing_anchor(self):
        for fetch, args, data in [
            (prices._nq_rows, ("SOXX","etf"), {"data":{"symbol":"SOXL","tradesTable":{
                "rows":[{"date":"12/18/2026","close":"45.27"}]}}}),
            (prices._yh_rows, ("SOXX",), {"chart":{"result":[{"meta":{"symbol":"SOXX","currency":"EUR"},
                "timestamp":[1797598800],"indicators":{"quote":[{"close":[148.74]}]}}]}})]:
            with patch.object(prices.urllib.request, "urlopen", return_value=io.BytesIO(json.dumps(data).encode())):
                self.assertEqual(fetch(*args,"2026-10-15","2026-12-18"),[])
        row = dict(market="US", asof="2026-10-15", years={"2026":71.21})
        with (patch.object(prices, "last_closed_weekday", return_value="2026-12-18"),
              patch.object(prices, "_nq_rows", return_value=[("2026-10-14",170),("2026-12-18",148.74)]),
              patch.object(prices, "_yh_rows", return_value=[]),
              patch.object(prices, "_cnbc_quotes", return_value={"SOXX":("2026-12-21",148.74)}),
              patch.object(prices, "_cmc_prices", return_value=("2026-12-21", {"SOXX":148.74}))):
            prices.nowcast_us({"SOXX":row})
        self.assertEqual(row["asof"],"2026-10-15")
        self.assertEqual(row["years"],{"2026":71.21})

    def test_keep_only_finished_group(self):
        def interrupted(group, unavailable, inputs):
            if 'X40' in group:
                raise TimeoutError
            for item in group.values():
                item.update(asof='2026-12-18', nc=[171.57,148.74,'2026-12-18'],
                            av={'asof':'2026-10-15','y':71.21}, ncb='2026-10-15', years={'2026':48.43})
        rows = {'X%d'%i:dict(market='US',asof='2026-10-15',years={'2026':71.21}) for i in range(41)}
        with tempfile.TemporaryDirectory() as temp, patch.object(prices,"nowcast_us",side_effect=interrupted):
            checkpoint = Path(temp)/'checkpoint.json'
            with self.assertRaises(TimeoutError):
                prices._nowcast_worker(rows,str(checkpoint))
            saved=json.loads(checkpoint.read_bytes())
            self.assertEqual(len(saved),40)
            self.assertNotIn('X40',saved)
            self.assertTrue(all(item["years"]["2026"]==48.43 for item in saved.values()))


if __name__ == '__main__':
    unittest.main()
