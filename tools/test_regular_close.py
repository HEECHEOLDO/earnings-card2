"""정규장 가격, 시간외 가격, 수정주가의 차이를 보관 원문과 모의 응답으로 검증한다."""
from datetime import datetime
from pathlib import Path
import sys
import unittest
import urllib.error
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import collect_prices as prices
import fix_close
import krx_close as krx
from tools.recheck_regular_close import classify


class RegularClose(unittest.TestCase):
    def test_nxt_does_not_change_agreed_prices(self):
        # 하이트진로홀딩스 일별 원문과 정규장 보관본. 종전 연말값은 9,933.78원.
        sample = [('20251230', 9790, 9790), ('20261119', 7620, 7620),
                  ('20261120', 7500, 7570), ('20261123', 7380, 7350),
                  ('20261124', 7400, 7420), ('20261125', 7540, 7410),
                  ('20261126', 7420, 7490), ('20261127', 7610, 7620),
                  ('20261130', 7640, 7520), ('20261201', 7610, 7470)]
        rows = [(d, v) for d, v, _ in sample]
        with patch.object(krx, 'load', return_value={'000140': {d: v for d, _, v in sample}}):
            actual = krx.krx_fix('000140', rows)
            self.assertEqual(actual, [(d, v) for d, _, v in sample])
            self.assertEqual(krx.krx_fix('000140', actual), actual)

    def test_reviewed_regular_close_window(self):
        # 한텍. 12일 중 12일 모두 시간외 차이가 수정 배율로 잘못 적용됐다.
        days = ['202612%02d' % d for d in (7, 8, 9, 10, 11, 14, 15, 16, 17, 18, 21, 22)]
        rows = list(zip(days, [14780, 15200, 15060, 15100, 14350, 14720, 14780, 15020, 14930, 15370, 15460, 17090]))
        regular = list(zip(days, [14660, 15160, 15080, 15040, 14150, 14830, 14770, 14740, 14650, 15300, 15250, 16770]))
        with patch.object(krx, 'load', return_value={'098070': dict(regular)}):
            actual = krx.krx_fix('098070', rows)
            self.assertEqual(actual, regular)
            self.assertEqual(krx.krx_fix('098070', actual), actual)

    def test_reviewed_close_respects_outside_dates(self):
        # 코오롱티슈진. 검토 기간을 벗어난 행과 다른 종목은 기존 경로를 유지한다.
        days = ['202612%02d' % d for d in (7, 8, 9, 10, 11, 14, 15, 16, 17, 18, 21, 22)]
        src = list(zip(days, [8880,8730,10190,13260,11510,11310,11430,11140,10960,10540,11010,11130]))
        reg = dict(zip(days, [12460,8730,10200,13260,11330,11270,11560,11200,10840,10440,11050,11150]))
        reg['20261203'] = reg['20261223'] = 10000
        rows = [('20261203', 8000)] + src + [('20261223', 8000)]
        with patch.object(krx, 'load', return_value={'950160': reg, 'other': reg}):
            fixed = krx.krx_fix('950160', rows)
            self.assertEqual(fixed[1:-1], [(d, reg[d]) for d in days])
            self.assertEqual(fixed[::len(rows)-1], krx.krx_fix('other', rows)[::len(rows)-1])

    def test_reviewed_window_requires_both_sources(self):
        # 코오롱티슈진 12/7 두 원문 차이가 15%를 넘는다. 보관 근거가 달라지면 예외를 적용하지 않는다.
        days = ['202612%02d' % d for d in (7, 8, 9, 10, 11, 14, 15, 16, 17, 18, 21, 22)]
        code = '950160'
        src = list(zip(days, [8880,8730,10190,13260,11510,11310,11430,11140,10960,10540,11010,11130]))
        reg = dict(zip(days, [12460,8730,10200,13260,11330,11270,11560,11200,10840,10440,11050,11150]))
        for rows, prices in [(src[:-1], reg), (src + src[-1:], reg), (src, dict(reg, **{days[-1]: 11151})),
                             (src[:-1] + [(days[-1], 11000)], reg), ([(d, p / 2) for d, p in src], reg)]:
            with patch.object(krx, 'load', return_value={code: prices, 'other': prices}):
                self.assertEqual(krx.krx_fix(code, rows), krx.krx_fix('other', rows))

    def test_repeated_split_factor_preserved(self):
        rows = [('202611%02d' % d, 5000) for d in (2, 3, 4, 5, 6, 9, 10)]
        official = {d: 10000 if i < 5 else 5000 for i, (d, _) in enumerate(rows)}
        with patch.object(krx, 'load', return_value={'X': official}):
            self.assertEqual(krx.krx_fix('X', rows), rows)

    def test_previous_does_not_cross_gap(self):
        with patch.object(krx, 'load', return_value={'X': {'prev:20261223': 7590}}):
            self.assertEqual(krx.krx_fix('X', [('20261221', 7560)]), [('20261221', 7560)])
            self.assertEqual(krx.krx_fix('X', [('20261222', 7560)]), [('20261222', 7590)])

    def test_intraday_quote(self):
        row = dict(closePriceRaw='7760', compareToPreviousClosePriceRaw='170',
                   localTradedAt='2026-12-23T15:02:52+09:00', marketSessionType='regularMarket',
                   currencyType={'code': 'KRW'}, tradeStopType={'name': 'TRADING'})
        now = datetime(2026, 12, 23, 15, 3, tzinfo=krx.KST)
        self.assertEqual(krx.regular_quote(row, now), ('20261223', None, 7590))
        self.assertEqual(krx.regular_quote(dict(row, compareToPreviousClosePriceRaw=0), now)[2], 7760)
        later = now.replace(hour=16)
        self.assertIsNone(krx.regular_quote(row, later)[1])
        settled = dict(row, localTradedAt='2026-12-23T15:30:00+09:00')
        self.assertEqual(krx.regular_quote(settled, later)[1], 7760)
        for changes in (dict(tradeStopType={'name': 'HALTED'}), dict(marketSessionType='afterMarket'),
                        dict(currencyType={'code': 'USD'}), dict(localTradedAt='2026-12-24T15:30:00+09:00')):
            self.assertIsNone(krx.regular_quote(dict(row, **changes), now))

    def test_error_kind_only(self):
        self.assertEqual(krx.error_kind(urllib.error.HTTPError('private', 403, 'private', {}, None)), 'HTTP 403')
        self.assertEqual(krx.error_kind(urllib.error.URLError(TimeoutError('private'))), 'URLError/TimeoutError')

    def test_fixed_snapshot_does_not_reuse_later_prices(self):
        row = {"코드": "000140", "구분": "차이", "기초KRX": "9790", "기초네이버": "9790",
               "기초Yahoo": "9790.0", "기초수정함수": "9790", "기말네이버전일가": "7590",
               "기말Yahoo": "7590", "기말수정함수": "7590", "저장수익률(%)": "-22.78",
               "정규장검산(%)": "-22.47"}
        start, end = {"000140": 9790}, {"000140": 7590}
        self.assertEqual(classify(row, start, {}, {}), ("공식 종가 대기", None))
        self.assertEqual(classify(row, start, end, {}), ("공식 대조 차이", -22.47))
        self.assertIsNone(classify(row, start, {"000140": 7560}, {})[1])
        self.assertIsNone(classify(row, start, end, {"000140"})[1])
        self.assertIsNone(classify(dict(row, 구분="거래정지"), start, end, {})[1])

    def test_annual_requires_official_and_same_unit(self):
        chart = dict(d=[[20251230, 9790], [20261222, 7590]])
        bounds = ((20251230, 9790), (20261222, 7560))
        def replay(source, raw=bounds):
            item = dict(asof='2026-12-22', years={'2026': -22.78})
            with patch.object(fix_close, 'krx', return_value=source):
                return prices.crosscheck_kr('000140', item, None, None, chart, raw)
        # 종료일 원본이 도착한 상황은 모의 입력이다.
        full = {20251230: {'000140': 9790}, 20261222: {'000140': 7590}}
        self.assertEqual(replay(full)['years']['2026'], -22.47)
        self.assertEqual(replay({20251230: full[20251230]})['years']['2026'], -22.78)
        self.assertEqual(replay(full, ((20251230, 4895), bounds[1]))['years']['2026'], -22.78)
        self.assertEqual(replay(full, (bounds[0], (20261221, 7560)))['years']['2026'], -22.78)


if __name__ == '__main__':
    unittest.main()
