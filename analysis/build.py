"""검토용 읽기 모델. 원본을 수정하거나 금융 API를 호출하지 않는다."""
from pathlib import Path
import sys, json, collections, re, hashlib, math, os, subprocess
from datetime import date

sys.path.insert(0,str(Path(__file__).resolve().parent))
from cashflow import cashflows
from annual import supplements,products

DB = Path(__file__).resolve().parent / 'web/db'
FIELDS = 'rev op ni assets liab equity dps_adj payout yield'.split()
BRANDS = {'00359386':'스타벅스 코리아','01450239':'메가커피','00553399':'유니클로 코리아','00411835':'다이소'}
def num(v):
    return type(v) in (int,float) and math.isfinite(v)
def read(p):
    return json.loads(p.read_text(encoding='utf-8'))
def encode(d):
    return json.dumps(d,ensure_ascii=False,separators=(',',':'),allow_nan=False).encode()
def save(path, data):
    if path.exists() and path.read_bytes()==data: return
    tmp = path.with_suffix('.tmp'+str(os.getpid()))
    tmp.write_bytes(data)
    tmp.replace(path)
def asset(bucket, data, ext='json'):
    key=hashlib.sha256(data).hexdigest()[:24]
    path=DB/bucket/(key+'.'+ext)
    if not path.exists(): save(path,data)
    return key
def periods(d,kind):
    out={}
    for row in d.get(kind,[]):
        y=row.get('p' if kind=='annual' else 'y')
        q=0 if kind=='annual' else row.get('q')
        if not isinstance(y,int) or not 1900<=y<=date.today().year+1 or q not in (range(1,5) if kind=='quarterly' else [0]):continue
        t=str(y)+(f'Q{q}' if q else '')
        if t in out: raise ValueError(f"중복 기간 {d['code']} {t}")
        r={k:row[k] for k in FIELDS if num(row.get(k))}
        for k in ('payout','yield'):
            if r.get(k,0)<0:r.pop(k)
        if row.get('_cfs') in (True,False):r['basis']='연결' if row['_cfs'] else '별도'
        if row.get('fs') in ('CFS','OFS'):r['basis']='연결' if row['fs']=='CFS' else '별도'
        if row.get('transition') or row.get('period_start'):r['partial']=True
        if row.get('restated'):r['restated']=True
        ref=str(row.get('receipt') or (row.get('ytd') or {}).get('src') or (d.get('reports') or {}).get(t,''))
        if re.fullmatch(r'\d{14}',ref):r['receipt']=ref
        if all(k in r for k in ('assets','liab','equity')) and abs(r['assets']-r['liab']-r['equity'])>max(.3,abs(r['assets'])*.001):
            for k in ('assets','liab','equity'):r.pop(k)
        out[t]={'t':t,**r}
    return [out[t] for t in sorted(out)]
def flow(f,code,market,rows,fy=12):
    if f.get('code')!=code or f.get('market')!=market or not f.get('src'):return
    try:
        start,end=date.fromisoformat(f['start']),date.fromisoformat(f['end'])
    except (KeyError,TypeError,ValueError):return
    if end<start or end>date.today() or not num(f.get('rev')) or f['rev']<=0:return
    rev=f['rev']
    if f.get('unit')!=('백만달러' if market=='US' else '억원'):return
    days=(end-start).days+1
    if 350<=days<=380:
        period=str(end.year)
    elif 75<=days<=105:
        period=str(end.year)+'Q'+str((end.month-1)//3+1)
        if market=='US':
            if not fy:return
            period=str(end.year+int(end.month>fy))+'Q'+str((end.month-fy-1)%12//3+1)
    else:return
    if not any(num(r.get('rev')) and abs(r['rev']-rev)<=max(.11,rev*.00001) and r['t']==period for r in rows):return
    src=str(f['src'])
    if not re.fullmatch(r'\d{10}-\d{2}-\d{6}' if market=='US' else r'\d{14}',src):return
    obj=dict(start=str(start),end=str(end),src=src,rev=rev)
    if all(num(f.get(k)) for k in ('cogs','sga','op')) and f['sga']>=0 and f['cogs']>=0 and abs(rev-f['cogs']-f['sga']-f['op'])<=.31:
        obj.update(cogs=f['cogs'],sga=f['sga'],op=f['op'])
        details=f.get('items')
        if details and f.get('items_from')=='본문' and not f.get('items_note') and all(isinstance(n,str) and num(x) and x>=0 for n,x in details) and abs(sum(x for _,x in details)-f['sga'])<=.31:
            obj['expenses']=details[:12] if len(details)<=12 else []
    parts=f.get('segs') or []
    if not f.get('seg_note') and len(parts)>1 and all(isinstance(n,str) and num(v) and v>0 for n,v in parts):
        total=sum(v for _,v in parts)
        if total<=rev+0.11 and total>=rev*.50 and len(set(n for n,_ in parts))==len(parts):
            parts=sorted(parts,key=lambda pair:-pair[1])
            if len(parts)>5 or (len(parts)==5 and rev-total>0.11):parts=parts[:4]
            rest=round(rev-sum(v for _,v in parts),4)
            if rest>.11:parts.append(['나머지',rest])
            if abs(sum(x for _,x in parts)-rev)<=max(rev*.0001,.00001):obj['parts']=parts
    if 'parts' in obj:
        names={name for name,v in obj['parts']}
        if names=={'내수','수출'}:
            obj['split']='export'
        elif f.get('seg_kind')=='지역' and not f.get('seg_from') or names=={'국내','해외'}:
            obj['split']='regional'
    regions=f.get('regions')
    if regions and not f.get('ccy_note') and all(isinstance(n,str) and num(v) and v>=0 for n,v in regions) and abs(sum(v for n,v in regions)-rev)<=.1:
        obj['regions']=regions
    return obj
def build(root):
    root=root.resolve()
    for sub in ['co','logo','rank']:(DB/sub).mkdir(exist_ok=True,parents=True)
    if subprocess.run(['git','-C',str(root),'diff','--quiet','HEAD','--','data','logo','catalog/us.txt']).returncode:
        raise ValueError('저장되지 않은 입력 자료는 게시하지 않음')
    versions=subprocess.check_output(['git','-C',str(root),'rev-parse','HEAD'],text=True).strip()
    names={a[0]:a[1] for a in (line.split('\t') for line in (root/'catalog/us.txt').read_text().splitlines()) if len(a)>=2}
    base=root/'data'
    extra,cash,corps=cashflows(base)
    supplemental=supplements(base)
    lines=products(base)
    mapping=collections.defaultdict(set)
    for issuer,records in read(base/'profile/mapping.json')['versions'].items():
        codes={r['data'] for r in records}
        if len(codes)==1:mapping[next(iter(codes))].add(issuer)
    flows=read(base/'flow/index.json')['items']
    education_file = root/'config/education.json'
    if not education_file.exists():
        education_file = Path(__file__).resolve().parent/'config/education.json'
    education=read(education_file) if education_file.exists() else {}
    reviewed=read(root/'config/reviewed_orders.json') if (root/'config/reviewed_orders.json').exists() else {}
    result=[]; ranks=[]; stats=collections.Counter()
    for m,sub in [('KR',''),('US','us'),('UL','unlisted')]:
        idx=read(base/sub/'index.json')
        for it in idx['companies']:
            c=it['code']
            if not re.fullmatch(r'[a-zA-Z0-9._-]+',c):raise ValueError('코드 확인 필요')
            d=read(base/sub/(c+'.json'))
            if d.get('code')!=c or (m=='US' and (d.get('currency'),d.get('unit'))!=('USD','백만달러')):raise ValueError(c)
            a=periods(d,'annual');q=periods(d,'quarterly')
            fields=[*a,*q]
            if not any(num(r.get('rev')) or num(r.get('op')) or num(r.get('ni')) for r in fields):
                stats['실적 없음']+=1;continue
            body={'a':a,'q':q,'updated':d.get('updated'),'basis':d.get('basis') or '', 'cik':d.get('cik')}
            if m=='US' and d.get('op_kind') not in (None, 'pretax'):
                raise ValueError('알 수 없는 이익 구분 '+c)
            if m=='US' and d.get('op_kind')=='pretax':body['op_kind']='pretax'
            if m=='US' and c in lines:
                goods=[a for a in lines[c] if a['fy']==d.get('fye')]
                if goods:body['products']=goods;stats['사업별 시계열']+=len(goods)
            if m=='KR' and c in supplemental:
                facts=supplemental[c]
                nameset={it['name'],d['name'],d.get('legal_name')}
                if d.get('fy_end')==12:
                    caps=[[t,v] for t,n,v in facts.get('yearCap',[]) if n in nameset]
                    if caps:body['yearCap']=caps
                history=[[t,v] for t,n,v in facts.get('quarterCap',[]) if n in nameset]
                if history and len(history)==len(set(r[0] for r in history)):
                    body['quarterCap']=history;stats['시총 분기']+=len(history);stats['시총 기업']+=1
                own=facts.get('ownership')
                if own and own['name'] in nameset:body['ownership']={k:v for k,v in own.items() if k!='name'}
            if m=='KR' and c in extra:
                body['reports']=extra[c]
                stats['상세 재무 기업']+=1
                stats['상세 재무 기간']+=len(extra[c])
            if m=='KR' and c in cash:
                body['cf']=cash[c]
                stats['현금흐름 기업']+=1
                stats['현금흐름 기간']+=len(cash[c])
            if d.get('report_currency'):body['native']=d['report_currency']
            if c in flows and flows[c]['m']==m:
                f=flow(read(base/'flow'/(c+'.json')),c,m,fields,d.get('fye'))
                if f:
                    body['flow']=f;stats['매출구성']+=int('parts' in f)
                    if f.get('split'):stats[f['split']]+=1
                    if m=='KR':
                        raw=read(base/'flow'/(c+'.json'))
                        ref=reviewed.get(c,{})
                        orders=raw.get('orders') or (ref if ref.get('receipt')==f['src'] and ref.get('name')==d['name'] else None)
                        if orders and orders['end']==f['end'] and orders.get('unit') in ('백만원','억원'):
                            total=orders['total'] if 'total' in orders else orders['opening']+orders['change']
                            if total-orders['delivered']==orders['remaining'] and orders['remaining']>0:
                                f['orders']={k:orders[k] for k in ['unit','delivered','remaining','total','opening','change'] if k in orders}
                                stats['수주잔고']+=1
            name=BRANDS.get(c) if m=='UL' else names.get(c) if m=='US' else ''
            img=''
            legal=d.get('legal_name') or it['name']
            if legal==c:legal=it['name']
            entry=dict(sector=it.get('sector') or d.get('sector') or '',id=m+'-'+c,n=name or it['name'],l=legal,m=it['market'],b=it.get('brand',''),fy=d.get('fye') or d.get('fy_end'),img=img,k=asset('co',encode(body)))
            if 'op_kind' in body:entry['op_kind']=body['op_kind']
            if m=='UL' and (c in education or m+'-'+c in education):
                terms=education.get(c, education.get(m+'-'+c))['terms']
                entry['keywords']='교육 교육기업 '+terms
            if m=='KR' and c in corps:entry['corp']=corps[c]
            if m=='KR' and c not in corps and len(mapping[c])==1:entry['archiveCorp']=next(iter(mapping[c]))
            result.append(entry);stats[m]+=1
            for r in a+q:
                if r.get('partial') or entry['fy']!=12 or not num(r.get('rev')) or r['rev']<=0:continue
                # Only calendar-year issuers qualify. Exclude reports labelled beyond the update date.
                end=r['t'][:4]+({'1':'-03-31','2':'-06-30','3':'-09-30','4':'-12-31'}[r['t'][-1]] if 'Q' in r['t'] else '-12-31')
                if end>(body.get('updated') or ''):continue
                ranks.append([entry['id'],r['t'],r['rev'],r.get('op'),r.get('ni'),r.get('basis')])
    if len(set(d['id'] for d in result))!=len(result):raise ValueError('중복 식별자')
    if (DB/'index.json').exists():
        old=read(DB/'index.json')
        for m in ['KR','US','UL']:
            if stats[m]<sum(i['id'].startswith(m+'-') for i in old['items'])*.97:raise ValueError('급감한 목록 게시 중단')
        previous={i['id']:i for i in old['items']}
        for i in result:
            before=previous.get(i['id'])
            if not before or before['k']==i['k']:continue
            prev=read(DB/'co'/(before['k']+'.json'))
            now=read(DB/'co'/(i['k']+'.json'))
            for kind in ['a','q']:
                if prev[kind] and (not now[kind] or now[kind][-1]['t']<prev[kind][-1]['t']):
                    raise ValueError(i['id']+' 최신 기간 누락 확인 필요')
    if not all(stats[k] for k in ['KR','US','UL']):raise ValueError('목록 누락')
    if versions!=subprocess.check_output(['git','-C',str(root),'rev-parse','HEAD'],text=True).strip():
        raise ValueError('처리 중 기준 커밋 변경')
    market = (base/'returns_idx.json').read_bytes()
    meta = next(x for x in read(base/'metadata/manifest.json')['datasets'] if x['path']=='data/returns_idx.json')
    if hashlib.sha256(market).hexdigest()!=meta.get('sha256') or meta.get('error') or meta.get('success') is False:
        raise ValueError('지수 색인과 원본 확인 필요')
    save(DB/'market.json', market)
    save(DB/'index.json',encode(dict(schema=2,asof=read(base/'index.json')['updated'],version=versions,items=result,rank=asset('rank',encode(ranks)))))
    print(dict(stats),len(result),versions[:9])
if __name__=='__main__':build(Path(sys.argv[1]))
