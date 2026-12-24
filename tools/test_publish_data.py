"""실제 Git 원격 역할은 임시 폴더가 맡는다. 네트워크나 운영 저장소를 사용하지 않는다."""
from pathlib import Path
import json
import subprocess
import sys
import tempfile
import unittest
import yaml

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import publish_data as pub
from validate_data import decode, verify


def git(cwd, *args):
    return subprocess.check_output(['git', *args], cwd=cwd, text=True, stderr=subprocess.STDOUT).strip()


def commit(cwd, changes):
    for path, data in changes.items():
        f = cwd / path
        f.parent.mkdir(exist_ok=True, parents=True)
        if data is None:
            f.unlink()
        else:
            f.write_text(data if isinstance(data, str) else json.dumps(data), encoding='utf-8')
    git(cwd, 'add', '--', *changes)
    git(cwd, 'commit', '-qm', '시험')


CASH = 'data/cash.json'
BASE = {'items': {'A': 1}}
MINE = {'items': {'A': 2}}
class Concurrent(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        root = Path(folder.name)
        self.writer, self.remote, self.job = root/'writer', root/'remote', root/'job'
        git(root, 'init', '-q', '-b', 'main', 'writer')
        self.user(self.writer)
        commit(self.writer, {CASH: BASE, 'data/flow/index.json': {'items':{}}})
        git(root, 'clone', '-q', '--bare', 'writer', 'remote')
        git(self.writer, 'remote', 'add', 'origin', str(self.remote))
        git(root, 'clone', '-q', '--depth=1', self.remote.as_uri(), 'job')
        self.user(self.job)

    def user(self, repo):
        git(repo, 'config', 'user.name', 'test')
        git(repo, 'config', 'user.email', 'test@example.invalid')

    def run_job(self, changes, remote=None, job='collect_cash', ok=True):
        commit(self.job, changes)
        if remote:
            commit(self.writer, remote)
            git(self.writer, 'push', 'origin', 'main')
        original = git(self.remote, 'rev-parse', 'main')
        result = subprocess.run([sys.executable, '-I', str(HERE/'publish_data.py'), job],
                                cwd=self.job, capture_output=True, text=True, timeout=50)
        self.assertEqual(result.returncode, 0 if ok else 1, result.stderr)
        if not ok:
            self.assertEqual(git(self.remote, 'rev-parse', 'main'), original)
            self.assertIn('자동 게시 중단', result.stderr)
        self.assertEqual(git(self.job, 'status', '--short'), '')
        return result

    def test_source_inbox_conflict(self):
        path='data/metadata/usage.json'
        self.run_job({path:{'schema':1}}, {path:{'schema':2}}, job='data_api', ok=False)

    def test_source_inbox_boundary(self):
        self.run_job({CASH:{'items':{'x':1}}}, job='data_api', ok=False)

    def test_source_inbox_publish(self):
        self.run_job({'data/metadata/usage.json':{'schema':1}}, job='data_api')

    def test_index_tracks_png_files(self):
        # 임시 저장소에서 정상 목록과 누락을 각각 검사한다.
        commit(self.writer, {'data/logos.json': dict(kr=['A'], us=['B']),
                             'logo/kr/A.png': 'stub', 'logo/us/B.png': 'stub'})
        git(self.writer, 'push', 'origin', 'main')
        git(self.job, 'pull', '--ff-only', 'origin', 'main')
        self.run_job({'data/logos.json': dict(kr=['A'], us=['B'], updated='2026-12-22')}, job='logos_kr')
        self.run_job({'data/logos.json': dict(kr=[], us=['B'])}, job='logos_kr', ok=False)

    def test_market_boundary(self):
        self.assertTrue(pub.allowed('collect_anchor_kr', 'data/chart/idx/KOSPI.json'))
        self.assertTrue(pub.allowed('collect_anchor_kr', 'data/chart/kr/005930.json'))
        self.assertFalse(pub.allowed('collect_anchor_kr', 'data/chart/us_list.json'))
        self.run_job({'data/chart/us/AAPL.json': {'u': 'USD', 'd': [[20261221, 13]]}},
                     job='collect_anchor_kr', ok=False)

    def test_unchanged_counterpart(self):
        day = '2026-12-01'
        r, m = 'data/returns.json', 'data/monthly_us.json'
        row = dict(market='US', years={'2026': 5}, asof=day)
        month = dict(s='2026-12', asof=day, v=[100])
        self.run_job({r: dict(count=1, items={'A': row}), m: dict(count=1, items={'A': month})},
                     job='collect_chart_us')
        row.update(asof='2026-12-02')
        res = self.run_job({r: dict(count=1, items={'A': row})}, job='collect_chart_us', ok=False)
        self.assertIn('기준일 불일치', res.stderr)

    def test_refresh_chart_base(self):
        # 일봉을 수집하는 사이 연간 작업이 두 파일을 게시했다. 새 기준일로 동기화해야 한다.
        r, m = 'data/returns.json', 'data/monthly_us.json'
        chart = 'data/chart/us/A.json'
        def pair(price):
            day = '2026-12-01'
            nc = [100, price, '2026-12-02']
            row = dict(market='US', years={'2026': price-100}, asof=nc[2], ncb=day,
                       nc=nc, av={'asof':day, 'y':0})
            month = dict(s='2026-12', asof=day, v=[100], nc=nc)
            return {r: dict(count=1, items={'A': row}), m: dict(count=1, items={'A': month})}

        def advance(changes):
            commit(self.writer, changes)
            git(self.writer, 'push', 'origin', 'main')

        def refresh(ok=True):
            p = subprocess.run([sys.executable, '-I', str(HERE/'refresh_chart_base.py')],
                               cwd=self.job, capture_output=True, text=True, timeout=30)
            self.assertEqual(p.returncode == 0, ok, p.stderr)
            self.assertEqual(json.loads((self.job/chart).read_text())['d'][-1][1], 110)

        advance(dict(pair(100), **{chart:{'d':[[20261201,100]]}}))
        git(self.job, 'pull', '--ff-only', 'origin', 'main')
        (self.job/chart).write_text(json.dumps({'d':[[20261201,100],[20261203,110]]}))
        before = git(self.job, 'rev-parse', 'HEAD')
        advance(pair(105))
        (self.job/r).write_text('local')
        refresh(False)
        self.assertEqual((self.job/r).read_text(), 'local')
        self.assertEqual(git(self.job, 'rev-parse', 'HEAD'), before)
        git(self.job, 'restore', '--', r)
        refresh()
        self.assertEqual(git(self.job, 'rev-parse', 'HEAD'), git(self.remote, 'rev-parse', 'main'))
        self.assertEqual(json.loads((self.job/r).read_text()), pair(105)[r])
        refresh()
        # 불완전한 한쪽 갱신, 대상 종목 변경, 같은 일봉 편집과 코드 갱신을 따라가지 않는다.
        before = git(self.job, 'rev-parse', 'HEAD')
        advance({r:pair(106)[r]})
        refresh(False)
        self.assertEqual(git(self.job, 'rev-parse', 'HEAD'), before)
        revised = pair(107)
        revised[m]['items']['A']['v'] = [99]
        advance(revised)
        refresh(False)
        self.assertEqual(git(self.job, 'rev-parse', 'HEAD'), before)
        extra = pair(107)
        for data in extra.values():
            data['items']['B'] = data['items']['A']
            data['count'] = 2
        advance(extra)
        refresh(False)
        self.assertEqual(git(self.job, 'rev-parse', 'HEAD'), before)
        (self.job/'data/chart/us_list.json').write_text(json.dumps({'items': {'B': 'B'}}))
        added = self.job/'data/chart/us/B.json'
        def put_chart(weeks):
            added.write_text(json.dumps({'u':'USD', 'd':weeks, 'w':weeks}))
        put_chart([[20261106, 500], [20261113, 100], [20261202, 107]])
        refresh(False)  # 월봉 검사에서 고쳐야 하는 주봉
        self.assertEqual(git(self.job, 'rev-parse', 'HEAD'), before)
        put_chart([[20261106, 100], [20261113, 100], [20261202, 107]])
        refresh()
        before = git(self.job, 'rev-parse', 'HEAD')
        self.assertEqual(before, git(self.remote, 'rev-parse', 'main'))
        advance(pair(107))
        refresh(False)  # 앞서 반영한 종목이 사라짐
        self.assertEqual(git(self.job, 'rev-parse', 'HEAD'), before)
        advance(dict(pair(108), **{chart:{'d':[[20261201,100],[20261203,112]]}}))
        refresh(False)
        self.assertEqual(git(self.job, 'rev-parse', 'HEAD'), before)
        advance(dict(pair(109), **{chart:{'d':[[20261201,100]]}, 'sync_nc.py':'# 바뀐 코드'}))
        refresh(False)
        self.assertEqual(git(self.job, 'rev-parse', 'HEAD'), before)

    def test_normal(self):
        self.run_job({CASH: MINE})
        self.assertEqual(json.loads(git(self.remote, 'show', 'main:'+CASH)), MINE)

    def test_unrelated(self):
        self.run_job({CASH:MINE}, {'data/other.json':[5]})
        self.assertEqual(json.loads(git(self.remote, 'show', 'main:'+CASH)), MINE)
        self.assertEqual(git(self.remote, 'show', 'main:data/other.json'), '[5]')

    def test_same(self):
        self.run_job({CASH:MINE}, {CASH:MINE})
        self.assertEqual(git(self.remote, 'rev-list', '--count', 'main'), '2')

    def test_conflict(self):
        self.run_job({CASH:MINE}, {CASH:{'items':{'A':3}}}, ok=False)

    def test_code_changed(self):
        self.run_job({CASH:MINE}, {'collect_cash.py':'# 새 코드'}, ok=False)

    def test_invalid_json(self):
        self.run_job({CASH:'{"items":'}, ok=False)

    def test_extra_path(self):
        self.run_job({CASH:MINE, 'other.txt':'다른 경로'}, ok=False)

    def test_deletion(self):
        self.run_job({CASH:None}, ok=False)

    def test_missing_reference(self):
        self.run_job({'data/us/index.json': {'count':1, 'companies':[{'code':'AAPL'}]}},
                     job='collect_us', ok=False)

    def test_rejected_push(self):
        hook = self.remote/'hooks'/'pre-receive'
        hook.write_text('#!/bin/sh\nexit 1\n')
        hook.chmod(0o700)
        commit(self.job, {CASH:MINE})
        code = f"import sys;sys.path.insert(0,{str(HERE)!r});import publish_data as p;p.publish('collect_cash',attempts=2)"
        run = subprocess.run([sys.executable, '-I', '-c', code], cwd=self.job, capture_output=True, text=True)
        self.assertNotEqual(run.returncode, 0)
        self.assertIn("게시 재시도 한도 초과", run.stderr)
        self.assertEqual(json.loads(git(self.remote, 'show', 'main:'+CASH)), BASE)

    def test_list_and_file_conflict(self):
        result = self.run_job({'data/flow/AAPL.json':{'code':'AAPL'}},
                     {'data/flow/index.json':{'items':{'AAPL':{'p':'new'}}}},
                     job='collect_flow', ok=False)
        self.assertIn('후보 코드 AAPL', result.stdout)
        self.assertNotIn('검증 후 게시', result.stdout)

    def test_both_markets(self):
        self.run_job({'data/flow/AAPL.json':{'code':'AAPL'},'data/flow/index.json':{'items':{'AAPL':{}}}},
                     {'data/flow/005930.json':{'code':'005930'},'data/flow/index.json':{'items':{'005930':{}}}},
                     job='collect_flow')
        result = json.loads(git(self.remote, 'show', 'main:data/flow/index.json'))
        self.assertEqual(set(result['items']), {'005930','AAPL'})


class Rules(unittest.TestCase):
    def test_workflows(self):
        found = set()
        for path in (HERE.parent/'.github/workflows').glob('*.yml'):
            raw = path.read_text(encoding='utf-8')
            self.assertNotIn('-X theirs', raw)
            for task in yaml.load(raw, Loader=yaml.BaseLoader)['jobs'].values():
                for step in task.get('steps', []):
                    shell = step.get('run', '')
                    if 'tools/publish_data.py' in shell:
                        found.add(path.stem)
                        self.assertEqual(shell.strip().splitlines()[-1], 'python3 -I tools/publish_data.py ' + path.stem)
                        self.assertIn('git commit ', shell)
                        self.assertNotIn('set +e', shell)
                        self.assertNotIn('git push', shell)
                        subprocess.run(['bash', '-n'], input=shell, text=True, check=True)
        self.assertEqual(found, set(pub.POLICY))

    def test_large_loss(self):
        items = {str(n): n for n in range(20)}
        with self.assertRaises(ValueError):
            verify(CASH, MINE, {'items': items})

    def test_flow_metadata(self):
        import sync_flow_index
        item = {'m':'KR', 'n':'test'}
        row = dict(seg_kind='지역', segs=[['국내',1]], cum_segs=[['국내',2]], cum_lab='누적')
        updated = sync_flow_index.update(item, row)
        self.assertEqual(updated, dict(item,g=[['국내',2]],gl='누적'))
        self.assertEqual(sync_flow_index.update(updated, {}), item)

    def test_anchor(self):
        old = dict(kr=1, us=2, updated='2026-01-01')
        mine = dict(old, kr=3, updated='2026-01-03')
        theirs = dict(old, us=4, updated='2026-01-02')
        self.assertEqual(pub.merge_anchor(old, mine, theirs), dict(mine, us=4))
        with self.assertRaises(ValueError):
            pub.merge_anchor(old, mine, dict(theirs,kr=0))

    def test_flow_conflict(self):
        with self.assertRaises(ValueError):
            pub.merge_flow(BASE, MINE, {'items':{'A':3}})
        with self.assertRaises(ValueError):
            pub.merge_flow(BASE, {'items':{}}, MINE)
        self.assertEqual(pub.merge_flow(BASE, BASE, MINE), MINE)

    def test_corruption(self):
        for value in ('{"key":1,"key":2}', '[NaN]', '[1e500]', '[Infinity]', 'null'):
            with self.assertRaises(ValueError):
                decode(value)

    def test_financial(self):
        a = {'code':'005930','annual':[{'p':2025,'rev':10}]}
        verify('data/005930.json',a)
        for b in [dict(a,code='123456'),dict(a,annual=[]),dict(a,annual=[{'p':2025,'rev':1000}]),
                  dict(a,annual=[{'p':2025,'rev':False}])]:
            with self.assertRaises(ValueError):
                verify('data/005930.json',b,a)

    def test_chart(self):
        for rows in [[],[[20260101,0]],[[20260230,1]],[[20260101,1]]]:
            with self.assertRaises(ValueError):
                verify('data/chart/kr/005930.json',{'d':rows},{'d':[[20260102,2]]})


if __name__ == '__main__':
    unittest.main()
