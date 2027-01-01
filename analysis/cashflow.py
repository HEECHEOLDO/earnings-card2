"""공시 원본에서 원화 세부 계정과 현금흐름을 가져온다. 누적 현금흐름을 개별 분기로 바꾸지 않는다."""
from collections import defaultdict
from pathlib import Path
from datetime import date
import json, re, math

KINDS={'11011':'Y','11013':'1','11012':'2','11014':'3'}

RAW_KEYS="""cash current_assets noncurrent_assets current_liabilities noncurrent_liabilities inventory receivables payables ppe intangibles goodwill short_assets long_assets short_debt long_debt current_long_debt bonds leases leases_current leases_long retained capital_surplus parent_equity minority cfo cfi cff ppe_buy intangibles_buy ppe_sale intangibles_sale depreciation amortisation div_paid interest_paid gross cogs sga interest_cost interest_income finance_income finance_cost ebt tax parent_ni rnd eps diluted_eps weighted_shares contract_current contract_long contract_due contract_due_long use_assets investment_property provision_short provision_long deferred_asset deferred_debt issued_capital treasury_book comprehensive oci minority_ni other_income assoc_profit operating_before interest_in_op interest_in_inv dividends_in_op dividends_in_inv lease_paid cash_fx tax_paid_net""".split()
def cashflows(base:Path):
    records=defaultdict(list)
    buckets=defaultdict(list)
    corps=defaultdict(set)
    for f in sorted((base/'fundamentals').glob('*/*.json')):
        raw=json.loads(f.read_bytes())
        if raw['schema']!=1 or raw['source']!='금융감독원 OpenDART':
            raise ValueError(f)
        for key,versions in raw['versions'].items():
            d=max(versions,key=lambda v:v['observed'])['data']
            code=d.get('code')
            if not code or d['currency']!='KRW' or d['fs'] not in ('CFS','OFS'): continue
            if not re.fullmatch('[0-9]{14}', d['receipt']) or not re.fullmatch('[0-9]{4}', d['year']):continue
            if key!=':'.join(d[k] for k in ('corp','receipt','report','fs')):raise ValueError(key)
            suffix=KINDS[d['report']]
            item={'t':d['year']+suffix,'receipt':d['receipt'],'basis':'연결' if d['fs']=='CFS' else '별도'}
            end=d.get('period_end')
            if end:
                if date.fromisoformat(end)>date.today(): continue
                item['end']=end
            detail=dict(item)
            for group,fields in d['values'].items():
                if group not in ('instant','annual','quarter','ytd'):continue
                safe={k:v for k,v in fields.items() if k in RAW_KEYS and type(v) in (int,float) and math.isfinite(v) and abs(v)<=9007199254740991}
                if safe:detail[group]=safe
            records[code,item['t']].append(detail)
            fields=d['values'].get('annual' if suffix=='Y' else 'ytd',{})
            for k in ('cfo','cfi','cff'):
                v=fields.get(k)
                if isinstance(v,str) and re.fullmatch(r'-?\d+(?:\.\d+)?',v):v=float(v)
                if type(v) in (float,int) and math.isfinite(v):item[k]=v/10**8
            corps[code].add(d['corp'])
            if all(k in item for k in ('cfo','cfi','cff')):
                buckets[code,item['t']].append(item)
    result=defaultdict(list)
    for (code,t),items in sorted(buckets.items()):
        if len(corps[code])==1:
            result[code].append(max(items,key=lambda r:(r['basis']=='연결',r['receipt'])))
    extra=defaultdict(list)
    for (code,t),items in sorted(records.items()):
        if len(corps[code])==1:
            extra[code].append(max(items,key=lambda r:(r['basis']=='연결',r['receipt'])))
    return extra,result,{k:next(iter(v)) for k,v in corps.items() if len(v)==1}
