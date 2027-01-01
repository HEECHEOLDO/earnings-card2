"""검증한 연간 공시의 앞 구간만 담는다. 최신 공시·현재 값에 덮어쓰지 않는다."""
import hashlib, json, re
from collections import defaultdict,Counter
from datetime import date
from pathlib import Path

FIELDS=('rev','op','ni','assets','liab','equity','cfo','cfi','cff','ppe_buy')
def early(repo,db):
    root=repo/'data/metadata/history'
    if not (root/'index.json').exists():return {}
    idx=json.loads((root/'index.json').read_bytes())
    assert idx['schema']==1
    firms=json.loads((db/'index.json').read_bytes())['items']
    rows={}
    keys=[]
    for item in firms:
        if item['fy']!=12 and item['id'].startswith('KR-'):continue
        co=json.loads((db/'co'/(item['k']+'.json')).read_bytes())
        if not co.get('a') or co.get('native'):continue
        us=item['id'].startswith('US-')
        if not us and not item['id'].startswith('KR-'):continue
        id=co.get('cik') if us else item.get('corp')
        if us and isinstance(id,list) and len(id)==1:id=id[0]
        if not isinstance(id,str) or not re.fullmatch('[0-9]{10}' if us else '[0-9]{8}',id):continue
        keys.append((id,item['id'],co['a'][0]['t'],us))
    counts=Counter(k for k,*_ in keys)
    for ident,code,earliest,us in keys:
        path=code[:2]+'/'+ident+'.json'
        if path not in idx['files'] or counts[ident]!=1:continue
        raw=(root/path).read_bytes()
        assert hashlib.sha256(raw).hexdigest()==idx['files'][path]
        doc=json.loads(raw)
        assert doc['schema']==1 and doc['source']==('SEC Companyfacts USD' if us else 'OpenDART KRW')
        table=defaultdict(list)
        for key,versions in doc['versions'].items():
            d=versions[-1]['data']
            t=d['t']
            if not re.fullmatch(r'(19|20)\d\dY',t) or t[:4]>=earliest:continue
            if key!=':'.join([t,d['basis'],d['ref']]):continue
            if us:
                if d['basis']!='US-GAAP' or not re.fullmatch(r'[0-9]{10}-\d\d-\d{6}',d['ref']):continue
                if not d.get('start'):continue
                start,end,filed=map(date.fromisoformat,(d['start'],d['end'],d['filed']))
                if not (348<=(end-start).days+1<=380 and end<=filed<=date.today()):continue
            elif d['basis'] not in ('CFS','OFS') or not re.fullmatch('[0-9]{14}',d['ref']):continue
            v={k:x for k,x in d['values'].items() if k in FIELDS and type(x)==int and abs(x)<=9007199254740991}
            if not v or v.get('rev',0)<0:continue
            if all(k in v for k in ('assets','liab','equity')) and abs(v['assets']-v['liab']-v['equity'])>max(1,abs(v['assets'])*.001):
                for k in ('assets','liab','equity'):del v[k]
            if v:
                entry={k:d[k] for k in ('t','ref','basis','compared','end','filed') if k in d}
                entry['values']=v
                table[t].append(entry)
        if table:
            best=lambda a:max(a,key=lambda x:(x['basis']!='OFS',-x.get('compared',0),x.get('filed',''),x['ref']))
            rows[code]=[ident,[best(a) for _,a in sorted(table.items())]]
    return rows

if __name__=='__main__':
    import sys
    from gzip import compress
    db=Path(__file__).resolve().parent.parent/'web/db'
    obj=early(Path(sys.argv[1]),db)
    text=json.dumps(obj,separators=(',',':')).encode()
    (db/'early.json').write_bytes(text)
    print(len(obj),sum(len(v[1]) for v in obj.values()),len(text),len(compress(text)))
    print(Counter(k[:2] for k in obj))
