"""검토용 앱의 현재 색인과 참조된 파일만 지정한 새 디렉터리로 내보낸다."""
import hashlib
import json
import os
from pathlib import Path
import shutil
import sys
import tempfile

def stage(out):
    web = Path(__file__).resolve().parent / 'web'
    if out.exists():
        raise FileExistsError('기존 폴더를 덮어쓰지 않습니다. 새 버전의 경로를 지정하세요.')
    root = Path(tempfile.mkdtemp(dir=out.parent))
    for name in ['market.js','insights.js','overview.js','layout.js','zoom.js','guide.html','index.html','app.js','finance.js','charts.js','export.js','model.js','style.css','explore.js','board.js','official.js','dataset.js','history.js','dongul.png','dongul-sans.woff2','Pretendard-LICENSE.txt','icons.svg','lucide-LICENSE.txt']:
        shutil.copyfile(web/name, root/name)
    db = root/'db'
    for name in ['co','rank','logo']:
        (db/name).mkdir(parents=True)
    def put(sub,key,ext):
        data=(web/'db'/sub/(key+ext)).read_bytes()
        if hashlib.sha256(data).hexdigest()[:24]!=key:
            raise ValueError('색인과 파일 내용이 다릅니다.')
        (db/sub/(key+ext)).write_bytes(data)
    index=(web/'db/index.json').read_bytes()
    d=json.loads(index)
    put('rank',d['rank'],'.json')
    for row in d['items']:
        put('co',row['k'],'.json')
        if row['img']:put('logo',row['img'],'.png')
    shutil.copyfile(web/'db/market.json',db/'market.json')
    (db/'index.json').write_bytes(index)
    root.rename(out)
    print('검토용 파일 준비',len(d['items']),d['version'][:9])
if __name__=='__main__':stage(Path(sys.argv[1]))
