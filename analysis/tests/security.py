"""Scan source and a local Sites bundle, including each gzip record. Never print matches."""
import base64
import gzip
import json
import re
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
exclude = {'.git','node_modules','__pycache__','reports','web/db','dist','.openai','.venv'}
rules = {
    'token': rb'(?<![a-zA-Z0-9])(?:gh[pousr]_[A-Za-z0-9]{25,}|github_pat_\w{30,}|sk-[\w-]{20,}|AKIA[A-Z0-9]{16}|AIza[\w-]{35}|xox[baprs]-[\w-]{20,})',
    'private': rb'-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----',
    'authorization': rb'(?i)\bbearer\s+[\w.-]{16,}',
    'literal': rb"""(?i)\b(?:api[_-]?key|auth[_-]?key|access[_-]?token|secret|crtfc_key|serviceKey|password|client_secret|token)\b['"]?\s*[:=]\s*['"]?[\w+%/-]{12,}""",
    'url': rb'https?://[^/\s"<>]{1,60}:[^/\s"<>]{1,100}@',
}
rules = {k:re.compile(v) for k,v in rules.items()}
blocked = re.compile(r'(?i)^(?:\.env(?:\..*)?|\.dev\.vars.*|.*\.(?:pem|p12|pfx|key)|(?:.*_)?key\.txt|.*token.*\.txt|(?:credentials|secrets).*\.json)$')
errors, count = [], 0
def scan(name, content):
    global count
    count += 1
    for rule,pattern in rules.items():
        if pattern.search(content): errors.append((name,rule))

for p in root.rglob('*'):
    rel=p.relative_to(root)
    if any(x.as_posix() in exclude for x in (rel,*rel.parents)):continue
    if p.is_symlink() or blocked.match(p.name):
        errors.append(('비밀 파일 또는 링크','path'))
    elif p.is_file() and p.suffix not in ('.woff2','.png','.pyc'):
        scan(str(rel),p.read_bytes())
if len(sys.argv) > 1:
    content=(Path(sys.argv[1])/'dist/server/index.js').read_bytes()
    code,records=content.rsplit(b',blobs=',1)
    encoded,tail=records.split(b';',1)
    scan('worker',code+tail)
    blobs=json.loads(encoded)
    for position,blob in enumerate(blobs.values()):
        scan('blob '+str(position),gzip.decompress(base64.b64decode(blob,validate=True)))
if errors:
    print('의심 항목',len(errors),errors[:6])
    sys.exit(1)
print('소스 및 지정한 번들 검사 단위',count,'탐지 0')
