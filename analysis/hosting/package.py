import base64, hashlib, gzip, json, shutil, sys
from pathlib import Path
here=Path(__file__).resolve().parent
web=here.parent/'web'
sys.path.insert(0,str(here.parent))
from cashflow import RAW_KEYS
from hosting.industries import industries
from hosting.early import early
def dumps(v):return json.dumps(v,ensure_ascii=False,separators=(',',':'),allow_nan=False)
def pack_reports(batch):
    # Share field names within a batch. Only the embedded Worker copy is packed.
    schemas, ids = [], {}
    def pack(value):
        if isinstance(value, list):
            return [-1, *map(pack, value)]
        if not isinstance(value, dict):
            return value
        fields = tuple(value)
        if fields not in ids:
            ids[fields] = len(schemas)
            schemas.append(fields)
        return [ids[fields], *map(pack, value.values())]
    packed = pack(batch)
    return [schemas, packed]

def build(repo,out,project):
    manifest={'project_id':project,'d1':None,'r2':'BUCKET'}
    for sub in ['.openai','dist/.openai','dist/server']:(out/sub).mkdir(parents=True,exist_ok=True)
    for sub in ['.openai','dist/.openai']:(out/sub/'hosting.json').write_text(dumps(manifest)+'\n')
    ui={}
    types={'js':'application/javascript','css':'text/css','svg':'image/svg+xml','txt':'text/plain','html':'text/html'}
    for name in ('interval.js','market.js','insights.js','layout.js','app.js','overview.js','zoom.js','finance.js','charts.js','model.js','export.js','style.css','explore.js','board.js','official.js','dataset.js','history.js','Pretendard-LICENSE.txt','icons.svg','lucide-LICENSE.txt','guide.html','index.html'):
        ui['/'+name]=[(web/name).read_text(),types[name.split('.')[-1]]]
    ui['/']=ui['/index.html']
    ui['/db/industry.json']=[dumps(industries(Path(sys.argv[4]) if len(sys.argv)>4 else repo)),'application/json']
    db=web/'db'
    ui['/db/early.json']=[dumps(early(Path(sys.argv[4]) if len(sys.argv)>4 else repo,db)),'application/json']
    market = (db/'market.json').read_bytes()
    if market != (repo/'data/returns_idx.json').read_bytes():
        raise ValueError('지수 기준 변경. 다시 빌드하세요.')
    ui['/db/market.json'] = [market.decode('utf-8'), 'application/json']
    index=json.loads((db/'index.json').read_bytes())
    index['hosted']=True
    hashes={}
    for group in ['earnings_kr','earnings_us','unlisted','fundamentals']:
        hashes.update(json.loads((repo/'data/metadata/files'/(group+'.json')).read_bytes()))
    for path,sha in hashes.items():
        assert hashlib.sha256((repo/path).read_bytes()).hexdigest()==sha
    blobs={}
    def add(name,v):
        blobs[name]=base64.b64encode(gzip.compress(dumps(v).encode(),mtime=0)).decode()
    def check(group,key):
        raw=(db/group/(key+'.json')).read_bytes()
        assert hashlib.sha256(raw).hexdigest()[:24]==key
        return json.loads(raw)
    add('index',index)
    add('rank',check('rank',index['rank']))
    add('hashes',hashes)
    locations={}
    data=index['items']
    for i in range(0,len(data),50):
        batch={}
        for c in data[i:i+50]:
            assert not c['img']
            k=c['k']
            if k in locations: continue
            locations[k]=i
            batch[k]=check('co',k)
        add('set'+str(i),pack_reports(batch))
    binary={'/'+k:[base64.b64encode((web/k).read_bytes()).decode(),mime] for k,mime in [('dongul.png','image/png'),('dongul-sans.woff2','font/woff2')]}
    worker=(here/'worker.mjs').read_text()
    tag="import { fileIndex } from '../web/dataset.js';"
    assert worker.count(tag)==1
    code=worker.replace(tag,(web/'dataset.js').read_text())+'\nconst binary='+dumps(binary)+',publicKeys='+dumps(RAW_KEYS)+';\n'
    code+='\nconst ui='+dumps(ui)+', locations='+dumps(locations)+',defaultRank='+dumps(index['rank'])+',blobs='+dumps(blobs)+';\n'
    code+="""
async function unpack(key){
 const data=decode64(blobs[key]);
 const raw=await new Response(new Response(data).body.pipeThrough(new DecompressionStream('gzip'))).json();
 if (!key.startsWith('set')) return raw;
 const [schemas, batch] = raw;
 function expand(v) {
   if (!Array.isArray(v)) return v;
   if (v[0] === -1) return v.slice(1).map(expand);
   return Object.fromEntries(schemas[v[0]].map((field,i) => [field,expand(v[i+1])]));
 }
 return expand(batch);
}
"""
    (out/'dist/server/index.js').write_text(code)
    print('대상',len(data),'바이트',len(code.encode()),'압축 후',len(gzip.compress(code.encode())))
if __name__=='__main__':build(Path(sys.argv[1]),Path(sys.argv[2]),sys.argv[3])
