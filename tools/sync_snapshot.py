"""금융 API 재호출 없이 자료 상태와 공개 색인을 동일한 사본에서 다시 계산한다."""
import os
from pathlib import Path
import subprocess
import sys
import time
from urllib.request import urlopen


def build(wd):
    for args in (['market_refresh.py'], ['check_health.py', '--local', '--if-changed'], ['tools/data_manifest.py'],
                 ['tools/validate_data.py']):
        subprocess.run([sys.executable, '-I', *args], cwd=wd, check=True)


def live_check(commit):
    # GitHub Pages는 비동기 배포다. 지연 때문에 데이터를 두 번 게시하지 않는다.
    paths = ['data/health.json', 'data/metadata/manifest.json', 'data/returns.json']
    expected = {p: subprocess.check_output(['git', 'show', commit + ':' + p]) for p in paths}
    for delay in (0, 35, 60):
        time.sleep(delay)
        try:
            for path in paths:
                url = 'https://heecheoldo.github.io/earnings-card2/' + path + '?rev=' + commit
                with urlopen(url, timeout=12) as response:
                    if response.read(len(expected[path]) + 1) != expected[path]:
                        break
            else:
                return 'Pages 상태표·색인·수익률 일치'
        except OSError:
            pass
    return 'Pages 불일치 또는 전파 대기'


def report(message):
    print(('::warning::' if '대기' in message else '') + message)
    if os.getenv('GITHUB_STEP_SUMMARY'):
        with Path(os.environ['GITHUB_STEP_SUMMARY']).open('a', encoding='utf-8') as f:
            f.write(message + '\n')


if __name__ == '__main__':
    build(Path.cwd())
