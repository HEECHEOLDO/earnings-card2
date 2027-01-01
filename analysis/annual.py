"""발행사별 공개 사실을 시점과 함께 선별한다. 개인 주주 명단은 읽기 모델에 넣지 않는다."""
import json
import re
from collections import defaultdict
from datetime import date


def supplements(base):
    facts = defaultdict(dict)
    def read(p):
        return json.loads((base / p).read_bytes())
    # 공공데이터포털의 연도별 확정 스냅샷만 비교한다. 12월 결산 외 기업은 화면에서도 제외한다.
    ranks = read('rank.json')['cols']
    for year, r in sorted(ranks.items()):
        if not re.fullmatch(r'20\d\d', year) or r['src'] != 'datago' or not r['date'].startswith(year+'-12-'):
            continue
        if date.fromisoformat(r['date']).day < 25:
            continue
        for m in ('kospi','kosdaq'):
            for code, name, cap in r[m]:
                if isinstance(cap,int) and cap>0:
                    facts[code].setdefault('yearCap',[]).append([r['date'], name, cap])
    # 공시 기준일의 지분 수만 집계한다. 대량보유자 목록은 동일인 중복 가능성이 있어 더하지 않는다.
    for p in (base/'holders').glob('*.json'):
        if not re.fullmatch('[0-9][0-9A-Z]{5}',p.stem):
            continue
        h=read(p)
        issued=h.get('issued')
        if not (type(issued) is int and issued > 0 and re.fullmatch('[0-9]{14}',h.get('rcept_no') or '')
                and re.fullmatch(r'20\d\d-\d\d-\d\d',h.get('asof') or '')):
            continue
        if date.fromisoformat(h['asof']) > date.today():
            continue
        rec=dict(date=h['asof'],receipt=h['rcept_no'],issued=issued,name=h.get('name'))
        own=h.get('treasury')
        if type(own) is int and 0<=own<=issued:
            rec['treasury']=own
        major=h.get('major') or []
        if major and all(type(i.get('sh')) is int and 0<=i['sh']<=issued
                and isinstance(i.get('pct'),(int,float)) and abs(i['pct']-100*i['sh']/issued)<=.011 for i in major):
            total=sum(i['sh'] for i in major)
            if total<=issued and len(set(i.get('n') for i in major))==len(major):
                rec['major']=total
        if 'treasury' in rec or 'major' in rec:
            facts[p.stem]['ownership']=rec
    monthly=read('rank_monthly.json')
    if monthly['unit']!='억원':raise ValueError('시총 단위 불일치')
    for ym,rec in sorted(monthly['months'].items()):
        d=date.fromisoformat(rec['date'])
        if (not ym.endswith(('-03','-06','-09','-12')) or not str(d).startswith(ym+'-') or
            d.day<24 or d>date.today() or (d.year,d.month)>=(date.today().year,date.today().month)):continue
        for key in ('kospi','kosdaq'):
            for code,name,cap in rec.get(key,[]):
                if type(cap) is int and cap>0:
                    facts[code].setdefault('quarterCap',[]).append([str(d),name,cap])
    return facts


def products(base):
    result=defaultdict(list)
    for info in read_index(base/'seg/index.json')['items']:
        if not re.fullmatch('[A-Z0-9.-]+',info['s']):continue
        d=read_index(base/'seg'/(info['s']+'.json'))
        if not (d['code']==info['s'] and d['parent']==info['parent'] and d['currency']=='USD' and d['unit']=='백만달러' and d['seg']):continue
        a={'id':d['code'],'name':d['name'],'fy':d['fye']}
        for key,period in [('a','annual'),('q','quarterly')]:
            a[key]=[{'t':str(r['p']) if key=='a' else str(r['y'])+'Q'+str(r['q']),**{k:r[k] for k in ['rev','op'] if type(r.get(k)) in (int,float)}} for r in d[period] if type(r.get('rev')) in (int,float) and r['rev']>=0]
            if len(set(r['t'] for r in a[key]))!=len(a[key]):raise ValueError('중복 사업 기간')
        result[d['parent']].append(a)
    return result

def read_index(path):
    return json.loads(path.read_bytes())
