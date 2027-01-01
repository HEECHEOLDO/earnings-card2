"""검증된 DART 기업개황에서 동종 기업 비교에 필요한 코드만 추린다."""
import hashlib
import json
import re
from collections import Counter
from pathlib import Path
def industries(repo):
    base = repo/'data/metadata'
    manifest = json.loads((base/'manifest.json').read_bytes())
    entry = next(d for d in manifest['datasets'] if d['name']=='profile')
    files = json.loads((base/'files/profile.json').read_bytes())
    if (entry['schema_version'] != 1 or entry.get('error') or entry.get('success') is False
            or len(files)!=entry['files'] or hashlib.sha256(json.dumps(files,sort_keys=True).encode()).hexdigest()!=entry['data_version']):
        raise ValueError('기업개황 색인 불일치')
    codes = {}
    for path,digest in sorted(files.items()):
        if not re.fullmatch('data/profile/20[0-9]{2}/[0-9]{2}[.]json',path): raise ValueError('경로')
        raw=(repo/path).read_bytes()
        if hashlib.sha256(raw).hexdigest()!=digest: raise ValueError('기업개황 파일 불일치')
        doc=json.loads(raw)
        if doc['schema']!=1 or doc['source']!='금융감독원 OpenDART': raise ValueError('출처')
        for corp,events in doc['versions'].items():
            codes.pop(corp,None)
            d=events[-1]['data']
            if (not re.fullmatch('[0-9]{8}',corp) or d.get('corp')!=corp
                or not re.fullmatch('[0-9A-Z]{6}',d.get('code') or '')
                or not re.fullmatch('[0-9]{2,8}',d.get('induty_code') or '')
                or d.get('acc_mt')!='12' or d.get('corp_cls') not in ('Y','K')):continue
            codes[corp]=[d['code'],d['induty_code'],d['corp_cls']]
    counts=Counter(r[0] for r in codes.values())
    return dict(asof=manifest['checked_at_kst'][:10],codes={k:v for k,v in codes.items() if counts[v[0]]==1})

if __name__=='__main__':
    import sys
    web=Path(__file__).resolve().parent.parent/'web'
    view=industries(Path(sys.argv[1]))
    (web/'db/industry.json').write_text(json.dumps(view,separators=(',',':')))
    print(view['asof'],len(view['codes']))
