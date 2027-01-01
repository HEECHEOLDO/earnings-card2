"""실제 Git 원격 역할은 임시 폴더가 맡는다. 네트워크나 운영 저장소를 사용하지 않는다."""
from pathlib import Path
import ast
import json
import re
import subprocess
import sys
import tempfile
import unittest
import yaml

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import publish_data as pub
from refresh_chart_base import chart_conflicts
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

    def parallel_prices(self, same):
        # 얕은 복제본 두 개가 같은 파일을 갱신한다. 별도 종목은 합치고 같은 종목은 양쪽 원본을 보존한다.
        def batch(a, b):
            return dict(updated='2026-12-24', count=2, items={
                k: dict(market='KR', asof='2026-12-24', years={'2026': v})
                for k, v in [('005930', a), ('000660', b)]})
        commit(self.writer, {pub.RETURNS: batch(1, 1), pub.MONTHLY: dict(items={}, count=0)})
        git(self.writer, 'push', 'origin', 'main')
        git(self.job, 'pull', '--ff-only', 'origin', 'main')
        remote = batch(3, 1) if same else batch(1, 3)
        self.run_job({pub.RETURNS: batch(2, 1)}, {pub.RETURNS: remote}, job='collect_prices', ok=not same)
        self.assertEqual(json.loads(git(self.remote, 'show', 'main:' + pub.RETURNS)),
                         remote if same else batch(2, 3))
        self.assertEqual(json.loads(git(self.job, 'show', 'HEAD:' + pub.RETURNS)), batch(2, 1))

    def test_parallel_separate_symbols(self):
        self.parallel_prices(False)

    def test_parallel_same_symbol(self):
        self.parallel_prices(True)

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
        self.assertTrue(pub.allowed('collect_indices', 'data/chart/idx/KOSPI.json'))
        self.assertFalse(pub.allowed('collect_anchor_kr', 'data/chart/idx/KOSPI.json'))
        self.assertTrue(pub.allowed('collect_anchor_kr', 'data/chart/kr/005930.json'))
        self.assertFalse(pub.allowed('collect_anchor_kr', 'data/chart/us_list.json'))
        self.run_job({'data/chart/us/AAPL.json': {'u': 'USD', 'd': [[20261221, 13]]}},
                     job='collect_anchor_kr', ok=False)

    def test_mcap_incomplete_market(self):
        path = 'data/mcap.json'
        original = json.loads((HERE.parent / path).read_text(encoding='utf-8'))
        verify(path, original)
        for change in (dict(kospi=[]), dict(kosdaq=None), dict(kosdaq=original['kosdaq'][:25]),
                       dict(kospi=original['kosdaq'], kosdaq=original['kospi']),
                       dict(kosdaq=original['kosdaq'][:-1] + original['kosdaq'][:1]),
                       dict(kospi=[dict(original['kospi'][0], cap=0)] + original['kospi'][1:])):
            with self.assertRaises(ValueError):
                verify(path, dict(original, **change), original)
        self.run_job({path: original}, job='collect_mcap')
        self.run_job({path: dict(original, kosdaq=[])}, job='collect_mcap', ok=False)
        self.assertEqual(json.loads(git(self.remote, 'show', 'main:' + path)), original)

    def test_index_ownership(self):
        sys.path.insert(0, str(HERE.parent))
        import collect_chart_idx as idx
        for codes, expected in [(idx.INDICES, 'collect_indices'), (idx.COINS, 'collect_coins')]:
            for code in codes:
                path = f'data/chart/idx/{code}.json'
                self.assertEqual([key for key in pub.POLICY if pub.allowed(key, path)], [expected], path)

    def test_separate_stock_and_index_publish(self):
        stock, index = 'data/chart/kr/005930.json', 'data/chart/idx/SOX.json'
        load = lambda path: json.loads((HERE.parent / path).read_text(encoding='utf-8'))
        self.run_job({stock: load(stock)}, {index: load(index)}, job='collect_anchor_kr')
        for path in (stock, index):
            self.assertEqual(json.loads(git(self.remote, 'show', 'main:' + path)), load(path))

    def test_index_publish_preserves_other_updates(self):
        path = 'data/chart/idx/SOX.json'
        sox = json.loads((HERE.parent / path).read_text(encoding='utf-8'))
        self.run_job({path: sox}, {CASH: MINE}, job='collect_indices')
        self.assertEqual(json.loads(git(self.remote, 'show', 'main:' + CASH)), MINE)
        self.assertEqual(json.loads(git(self.remote, 'show', 'main:' + path)), sox)

    def test_index_callers(self):
        def config(name):
            f = HERE.parent / '.github/workflows' / (name + '.yml')
            return yaml.load(f.read_text(encoding='utf-8'), Loader=yaml.BaseLoader)
        index = config('collect_indices')
        self.assertEqual(list(index['on']), ['workflow_call'])
        self.assertEqual(index['concurrency']['cancel-in-progress'], 'false')
        for workflow in ('collect_chart_us', 'collect_anchor_kr'):
            caller = config(workflow)
            self.assertNotEqual(caller['concurrency']['group'], index['concurrency']['group'])
            call = caller['jobs']['indices']
            self.assertEqual(call['uses'], './.github/workflows/collect_indices.yml')
            job = caller['jobs'][call['needs']]
            self.assertIn('steps.done.outputs.skip', job['outputs']['skip'])
            self.assertEqual(call['if'], "needs." + call['needs'] + ".outputs.skip != '1'")
            for step in job['steps']:
                self.assertNotIn('collect_chart_idx.py', step.get('run', ''))
                for line in step.get('run', '').splitlines():
                    if 'git add ' in line:
                        self.assertNotIn('data/chart/idx', line)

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
        advance({**pair(105), 'WORKLOG.md': '다른 작업', 'returns.html': '탭 변경',
                 'tools/misc_probe.py': '# 점검', 'add_tab.py': '# 탭'})
        (self.job/r).write_text('local')
        refresh(False)
        self.assertEqual((self.job/r).read_text(), 'local')
        self.assertEqual(git(self.job, 'rev-parse', 'HEAD'), before)
        git(self.job, 'restore', '--', r)
        refresh()
        self.assertEqual(git(self.job, 'rev-parse', 'HEAD'), git(self.remote, 'rev-parse', 'main'))
        self.assertEqual(json.loads((self.job/r).read_text()), pair(105)[r])
        self.assertEqual((self.job/'returns.html').read_text(), '탭 변경')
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

    # 2026-12-26 두 실행 중 별개 수집기와 그 테스트만 변경된 경우.
    def parallel_update(self):
        return {name: '# 독립 작업' for name in (
            'collect_fx_kr.py', 'collect_audit.py',
            'tools/test_fx_kr.py', 'tools/test_audit_recovery.py')}

    def test_cash_parallel(self):
        self.run_job({CASH: MINE}, self.parallel_update())
        self.assertEqual(json.loads(git(self.remote, 'show', 'main:'+CASH)), MINE)
        self.assertEqual(git(self.remote, 'show', 'main:collect_audit.py'), '# 독립 작업')

    def test_us_chart_parallel(self):
        path = 'data/chart/us/AAPL.json'
        chart = json.loads((HERE.parent / path).read_bytes())
        self.run_job({path: chart}, self.parallel_update(), job='collect_chart_us')
        self.assertEqual(json.loads(git(self.remote, 'show', 'main:'+path)), chart)
        self.assertEqual(git(self.remote, 'show', 'main:collect_fx_kr.py'), '# 독립 작업')

    def test_cash_parallel_shared_code(self):
        self.run_job({CASH: MINE}, {**self.parallel_update(), 'collect.py': '# 공통'}, ok=False)

    def test_chart_parallel_sync_code(self):
        self.run_job({'data/chart/us/AAPL.json': {'u': 'USD', 'd': [[20261221, 13]]}},
                     {**self.parallel_update(), 'sync_nc.py': '# 동기화'}, job='collect_chart_us', ok=False)

    def dart_parallel_update(self):
        # 2026-12-28 수집 도중 비상장 브랜드와 카드 탭 검사가 변경된 사례.
        return {name: '# 독립 작업' for name in (
            'add_tab.py', 'flow_audit.py', 'tools/test_flow_audit_columns.py', 'tools/test_tabs.py')}

    def test_dart_parallel(self):
        path = 'data/005930.json'
        report = json.loads((HERE.parent / path).read_bytes())
        remote = self.dart_parallel_update()
        self.run_job({path: report}, remote, job='collect')
        self.assertEqual(json.loads(git(self.remote, 'show', 'main:'+path)), report)
        for name, content in remote.items():
            self.assertEqual(git(self.remote, 'show', 'main:'+name), content)

    def test_dart_parallel_shared_code(self):
        result = self.run_job({'data/_checked.json': {}},
                              {**self.dart_parallel_update(), 'build_extra.py': '# 실적 집계'},
                              job='collect', ok=False)
        self.assertIn("['build_extra.py']", result.stderr)

    def test_dart_parallel_data_conflict(self):
        path = 'data/_checked.json'
        result = self.run_job({path: {'005930': '2026-12-27'}},
                              {**self.dart_parallel_update(), path: {'005930': '2026-12-28'}},
                              job='collect', ok=False)
        self.assertIn('동시 변경으로 게시 보류', result.stderr)

    def test_independent_paths(self):
        # 12/31 실패 시점에 동시에 바뀐 경로. 예외가 다른 수집기까지 번지면 안 된다.
        probe = {'tools/misc_probe.py'}
        market = {'market_refresh.py', 'tools/test_market_refresh.py'}
        tabs = {'add_tab.py', 'tools/test_tabs.py'}
        logos = {'find_unlisted_logos.py'}
        expected = {
            'collect': set(self.dart_parallel_update()) | market | logos | {
                'collect_audit.py', 'collect_vc.py', 'find_private_logos.py',
                'make_us_logos.py', 'tools/test_education_queue.py'},
            'collect_krcorp': tabs,
            'collect_chart_us': tabs | set(self.parallel_update()),
            'collect_cash': set(self.parallel_update()),
            'collect_us_mcap': market, 'collect_divstreak': market,
            'collect_holders': market | logos,
        }
        common = probe | {'tools/check_parallel.py'}
        all_paths = common.union(*expected.values())
        for job in pub.POLICY:
            safe = expected.get(job, set()) | common
            protected = {'unknown.py', 'tools/test_unknown.py', 'tools/publish_data.py',
                         'source_capture.py', 'data_checks.py', 'tools/validate_data.py',
                         'config/collectors.json', f'.github/workflows/{job}.yml'}
            self.assertEqual(pub.code_conflicts(job, all_paths | protected),
                             (all_paths - safe) | protected, job)
        self.assertEqual(pub.code_conflicts('unknown', probe), probe)
        self.assertTrue(pub.code_conflicts('collect_chart_us', market))
        self.assertTrue(pub.code_conflicts('collect_flow', {'collect_audit.py'}))

    def test_workflow_dependencies(self):
        # 종속성이 추가되면 검사에서 예외 경로를 먼저 제거하도록 요구한다.
        root = HERE.parent
        cache = {}

        def dependencies(path, job):
            # 미국 시총은 일봉 CLI를 실행하지 않고 시세 함수만 가져온다.
            quote_only = job == 'collect_us_mcap' and path == 'collect_chart_us.py'
            key = path, quote_only
            if key in cache:
                return cache[key]
            tree = ast.parse((root / path).read_bytes())
            if quote_only:
                source = (root / 'collect_us_mcap.py').read_text(encoding='utf-8')
                self.assertEqual([line.strip() for line in source.splitlines() if 'collect_chart_us' in line],
                                 ['from collect_chart_us import cnbc_quotes'])
                guard = ast.parse("if __name__ == '__main__': main()").body[0]
                self.assertEqual(ast.dump(tree.body[-1]), ast.dump(guard))
                tree.body.pop()
                self.assertFalse(any(isinstance(n, ast.Name) and n.id == 'main' for n in ast.walk(tree)))
                tree.body = [n for n in tree.body if not (isinstance(n, ast.FunctionDef) and n.name == 'main')]
            names = set()
            for node in ast.walk(tree):
                if isinstance(node, ast.Import):
                    names.update(part.name for part in node.names)
                elif isinstance(node, ast.ImportFrom):
                    names.add(node.module or '')
                    names.update((node.module + '.' if node.module else '') + part.name
                                 for part in node.names)
                elif (path != 'tools/publish_data.py' and isinstance(node, ast.Constant)
                      and isinstance(node.value, str)
                      and re.fullmatch(r'(?:tools/)?[a-zA-Z0-9_]+[.]py', node.value)):
                    names.add(node.value[:-3])
            candidates = {folder + name.replace('.', '/') + '.py'
                          for name in names for folder in ('', 'tools/')}
            cache[key] = {p for p in candidates if (root / p).is_file()}
            return cache[key]

        self.assertTrue(pub.INPUTS.keys() <= pub.POLICY.keys())
        self.assertTrue(pub.INDEPENDENT.keys() <= pub.POLICY.keys())
        for job in pub.POLICY:
            workflow = (root / '.github/workflows' / (job + '.yml')).read_text(encoding='utf-8')
            allowed = pub.CHECKS_ONLY.union(pub.INDEPENDENT.get(job, ()))
            todo = set(re.findall(r'\b(?:tools/)?[a-zA-Z0-9_]+[.]py\b', workflow))
            self.assertIn('tools/publish_data.py', todo)
            if job == 'collect_us_mcap':
                self.assertNotIn('collect_chart_us.py', todo)
            seen = set()
            while todo:
                path = todo.pop()
                if path in seen or not (root / path).is_file():
                    continue
                seen.add(path)
                self.assertNotIn(path, allowed, job)
                deps = dependencies(path, job)
                if path == 'tools/publish_data.py' and job != 'snapshot':
                    # build()/report()는 snapshot 전용 분기에서만 호출한다.
                    deps = deps - {'tools/sync_snapshot.py'}
                todo.update(deps - seen)

    def test_parallel_probe_and_corrections(self):
        path = 'data/_checked.json'
        remote = {'market_refresh.py': '# 종가', 'tools/misc_probe.py': '# 점검',
                  'collect_audit.py': '# 비상장', 'tools/test_education_queue.py': '# 교육사'}
        self.run_job({path: {'005930':'2026-12-27'}}, remote, job='collect')
        for name, value in remote.items():
            self.assertEqual(git(self.remote, 'show', 'main:' + name), value)
        self.assertEqual(json.loads(git(self.remote, 'show', 'main:' + path)), {'005930':'2026-12-27'})

    def test_reviewed_inputs(self):
        for job, inputs in pub.INPUTS.items():
            self.assertEqual(pub.code_conflicts(job, inputs | pub.CHECKS_ONLY), inputs)
        path = 'config/reviewed_kr.json'
        result = self.run_job({'data/_checked.json': {}}, {path: {}, 'tools/misc_probe.py':'# 점검'},
                              job='collect', ok=False)
        self.assertIn(path, result.stderr)
        self.assertNotIn('misc_probe', result.stderr)

    def test_chart_inputs(self):
        ui = {'WORKLOG.md', 'logo/us/A.png', 'config/tabs.json', 'price.html',
              'assets/styles/navigation.css', 'tools/test_tabs.py', 'add_tab.py', 'data/returns.json'}
        self.assertFalse(chart_conflicts(ui))
        for name in ['sync_nc.py', 'data/us/index.json', 'data/mcap_us.json', 'data/chart/us_list.json',
                     'market_refresh.py', 'collect_chart_us.py', 'tools/refresh_chart_base.py',
                     'tools/unknown.py', 'data/chart/us/A.json', 'config/new.json', 'other.sh',
                     '.github/workflows/collect_chart_us.yml']:
            self.assertEqual(chart_conflicts(ui | {name}), {name})

    def preflight(self, expected):
        original = git(self.job, 'status', '--short')
        commit_id = git(self.job, 'rev-parse', 'HEAD')
        result = subprocess.run([sys.executable, '-I', str(HERE/'check_parallel.py')],
                                cwd=self.job, capture_output=True, text=True, timeout=20)
        self.assertEqual(result.returncode, expected, result.stdout + result.stderr)
        self.assertEqual(git(self.job, 'status', '--short'), original)
        self.assertEqual(git(self.job, 'rev-parse', 'HEAD'), commit_id)
        return result.stdout

    def test_parallel_developers(self):
        self.preflight(0)
        commit(self.job, {'ui.html':'local'})
        commit(self.writer, {'new.md':'remote'})
        git(self.writer, 'push', 'origin', 'main')
        self.preflight(1)
        (self.job / CASH).write_text('not staged')
        (self.job / 'extra.html').write_text('new file')
        (self.job / 'view.js').write_text('staged')
        git(self.job, 'add', '--', 'view.js')
        commit(self.writer, {'ui.html':'other', CASH:MINE, 'extra.html':'other', 'view.js':'other'})
        git(self.writer, 'push', 'origin', 'main')
        output = self.preflight(2)
        for path in ['ui.html', CASH, 'extra.html', 'view.js']:
            self.assertIn(path, output)
        self.assertEqual(git(self.remote, 'show', 'main:ui.html'), 'other')
        self.assertEqual((self.job / 'ui.html').read_text(), 'local')

    def test_directory_conflict(self):
        commit(self.job, {'folder/name':'local'})
        commit(self.writer, {'folder':'remote'})
        git(self.writer, 'push', 'origin', 'main')
        self.assertIn('folder', self.preflight(2))

    def test_push_race(self):
        # 첫 fetch가 끝난 뒤 다른 작업자가 먼저 게시. 후보를 최신 main에서 다시 검증한다.
        commit(self.job, {CASH: MINE})
        commit(self.writer, {'index.html': '다른 작업'})
        hook = self.job / '.git/hooks/pre-push'
        hook.write_text('#!/bin/sh\n'
                        'unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE GIT_PREFIX\n'
                        'git -C ../writer push origin main\n')
        hook.chmod(0o700)
        run = subprocess.run([sys.executable, '-I', str(HERE/'publish_data.py'), 'collect_cash'],
                             cwd=self.job, capture_output=True, text=True, timeout=40)
        self.assertEqual(run.returncode, 0, run.stderr)
        self.assertEqual(git(self.remote, 'show', 'main:index.html'), '다른 작업')
        self.assertEqual(json.loads(git(self.remote, 'show', 'main:' + CASH)), MINE)
        self.assertEqual(git(self.remote, 'rev-parse', 'main^'), git(self.writer, 'rev-parse', 'HEAD'))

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

    def flow_order_fixture(self):
        path = 'data/flow/_hold.json'
        items = {'A': {'v': 1}, 'B': {'v': [1, 2]}}
        commit(self.writer, {path: {'items': items}})
        git(self.writer, 'push', 'origin', 'main')
        git(self.job, 'pull', '--ff-only', 'origin', 'main')
        return path, {'items': dict(reversed(list(items.items())))}

    def test_flow_key_order_only(self):
        path, shuffled = self.flow_order_fixture()
        before = git(self.remote, 'rev-parse', 'main')
        self.run_job({path: shuffled}, job='collect_flow')
        self.assertEqual(git(self.remote, 'rev-parse', 'main'), before)

    def test_flow_order_and_real_change(self):
        path, shuffled = self.flow_order_fixture()
        before = git(self.remote, 'show', 'main:' + path)
        other = 'data/flow/A.json'
        self.run_job({path: shuffled, other: {'code':'A'}}, job='collect_flow')
        self.assertEqual(git(self.remote, 'show', 'main:' + path), before)
        self.assertEqual(json.loads(git(self.remote, 'show', 'main:' + other)), {'code':'A'})

    def test_flow_value_or_array_change(self):
        path, changed = self.flow_order_fixture()
        changed['items']['B']['v'].reverse()
        self.run_job({path: changed}, job='collect_flow')
        self.assertEqual(json.loads(git(self.remote, 'show', 'main:' + path)), changed)

    def test_flow_order_preserves_concurrent_edit(self):
        path, shuffled = self.flow_order_fixture()
        remote = {'items': {'A': {'v': 2}, 'B': {'v': [1, 2]}}}
        self.run_job({path: shuffled}, {path: remote}, job='collect_flow')
        self.assertEqual(json.loads(git(self.remote, 'show', 'main:' + path)), remote)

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
