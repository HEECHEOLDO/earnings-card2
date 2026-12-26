"""실제 저장된 한 회사의 행에 대해 조회 상태만 바꿔 본다. 네트워크와 운영 파일은 사용하지 않는다."""
import copy
from datetime import datetime
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import collect_cash as cash

EMPTY = {'status': '013'}
FOUND = {'status': '000', 'list': [{'currency': 'KRW'}]}


class Frozen(datetime):
    @classmethod
    def now(cls, tz=None):
        return cls(2026, 12, 26, tzinfo=tz)


class CashRecovery(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path = Path(folder.name) / 'cash.json'
        item = json.loads((ROOT / 'data/cash.json').read_bytes())['items']['005930']
        # 고정된 기간·재무제표 조합에 수집 성공·실패를 주입한다. 금액 산식은 시험 대상이 아니다.
        self.old = dict(item, p='2026.3Q', end='20260930', fs='CFS', checked='20261210', r=cash.RULE)
        self.parsed = {'now': {k: item[k] for k in ('cash','assets','liab','debt','stfa','stfi')}}
        with (ROOT / 'data/index.json').open(encoding='utf-8') as stream:
            firm = next(k for k in json.load(stream)['companies'] if k['code']=='005930')
        self.enterContext(patch.object(cash.C, 'load_corp_map', return_value={'005930': dict(firm, corp_code='')}))
        self.enterContext(patch.object(cash.C, 'get_key', return_value=None))
        self.enterContext(patch.object(cash.C, 'API_KEY', None))
        self.enterContext(patch.object(cash.C, '_call_count', 0))
        self.enterContext(patch.object(cash.C, 'ABORT', None))
        self.enterContext(patch.object(cash, 'DUMP', []))
        self.enterContext(patch.object(cash, 'OUT', str(self.path)))
        self.enterContext(patch.object(cash, 'datetime', Frozen))
        self.enterContext(patch.object(cash, 'parse', return_value=self.parsed))

    def replay(self, responses):
        original = {'items':{'005930':self.old}, 'asof':'20261210'}
        self.path.write_text(json.dumps(original), encoding='utf-8')
        with patch.object(cash.C, 'api_get', side_effect=copy.deepcopy(responses)) as request:
            cash.main()
        self.requests = request.call_args_list
        return json.loads(self.path.read_bytes())

    def test_outage(self):
        for failure in [None, {'status':'020'}, {'status':'000', 'list':[]}]:
            with self.subTest(failure=failure):
                d = self.replay([failure, FOUND])
                self.assertEqual(d['items']['005930'],self.old)
                self.assertEqual(d['asof'],'20261210')
                self.assertEqual(len(self.requests),1)

    def test_mismatched_response(self):
        for field,value in [('bsns_year','2025'),('reprt_code','11011'),('fs_div','OFS'),('corp_code','other')]:
            with self.subTest(field=field):
                d = self.replay([{'status':'000','list':[{field:value}]}])
                self.assertEqual(d['items']['005930'],self.old)

    def test_write_failure(self):
        self.parsed['now']['cash'] = float('nan')
        with self.assertRaises(ValueError):
            self.replay([FOUND])
        self.assertEqual(json.loads(self.path.read_bytes())['items']['005930'],self.old)

    def test_period(self):
        d = self.replay([EMPTY, EMPTY, FOUND])
        self.assertEqual(d['items']['005930']['end'], '20260930')
        self.assertEqual(d['items']['005930']['checked'], '20261210')

    def test_same_period_consolidated(self):
        d = self.replay([EMPTY, FOUND])
        self.assertEqual(d['items']['005930'],self.old)

    def test_newer_separate(self):
        self.old.update(p='2026.2Q',end='20260630')
        d = self.replay([EMPTY, FOUND])
        self.assertEqual(d['items']['005930']['fs'],'OFS')
        self.assertEqual(d['items']['005930']['end'],'20260930')

    def test_no_data(self):
        d = self.replay([EMPTY]*8)
        self.assertEqual(d['items']['005930'],dict(self.old,checked='20261226'))

    def test_retry_limit(self):
        with patch.object(cash,'BUDGET',1):
            d = self.replay([FOUND])
        self.assertEqual(self.requests[0].kwargs.get('tries'),1)
        self.assertEqual(d['items']['005930']['cash'],self.old['cash'])


if __name__ == '__main__':
    unittest.main()
