"""Check a clean GitHub analysis subtree against the Sites source and its immutable assets."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys

repo = Path(__file__).resolve().parents[2]
site = Path(sys.argv[1]).resolve()
def git(where, *args):
    return subprocess.check_output(['git','-C',str(where),*args])
def tree(where, sub):
    if git(where,'status','--porcelain','--untracked-files=all','--',sub):
        raise SystemExit('커밋되지 않은 변경이 있습니다. '+sub)
    return git(where,'rev-parse','HEAD:'+sub).strip()
if tree(repo,'analysis') != tree(site,'source'):
    raise SystemExit('GitHub analysis와 Sites source 경로·내용·권한이 다릅니다.')
if git(site,'status','--porcelain','--untracked-files=all','--','dist','.openai','package.json','dev.mjs'):
    raise SystemExit('배포 파일에 커밋되지 않은 변경이 있습니다.')
worker = (site/'dist/server/index.js').read_bytes()
if len(sys.argv)>2:
    out=Path(sys.argv[2])
    for file in ['dist/server/index.js','.openai/hosting.json','dist/.openai/hosting.json','dev.mjs','package.json']:
        if (site/file).read_bytes()!=(out/file).read_bytes():
            raise SystemExit('검증한 빌드와 파일 불일치 '+file)
ui = json.loads(worker.rsplit(b'\nconst ui=',1)[1].split(b', locations=',1)[0])
for path, (body, mime) in ui.items():
    if path.startswith('/db/'):continue
    name = 'index.html' if path=='/' else path.removeprefix('/')
    if Path(name).name!=name or (repo/'analysis/web'/name).read_text()!=body:
        raise SystemExit('화면 소스 불일치')
print('GitHub와 Sites 트리 일치',tree(repo,'analysis').decode(), 'Worker SHA-256',hashlib.sha256(worker).hexdigest())
