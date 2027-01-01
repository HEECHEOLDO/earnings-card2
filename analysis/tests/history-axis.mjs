import fs from 'node:fs';
import { prepare } from '../web/model.js';
import { paint } from '../web/board.js';
import { timeline } from '../web/history.js';
const load = f=>JSON.parse(fs.readFileSync('web/db/'+f+'.json'));
const cs=load('index').items;
let out=[];
for (const id of ['KR-005930','KR-000660','US-AAPL','UL-00875875','KR-329180']) {
 const i=cs.find(c=>c.id===id); const c=prepare({...i,...load('co/'+i.k)});
 for(const histLine of [true,false]) for (const histFreq of ['a','q']) for(const histYears of ['0','3','5','10','20','30']) {
 const [,plots]=timeline(c,{histFreq,histYears,measure:id==='KR-005930'?'cap':'rev',histLine},{segment:()=>'',sel:()=>''});
 for (const p of plots) for(const w of [246,316,354,658,890,320,390,768,1440]) {
  const fake={setAttribute(){},querySelector(){return fake},firstElementChild:{},lastElementChild:{}};
  const box={clientWidth:w,dataset:{},parentNode:{querySelector:s=>s==='.row small'?fake:null},nextElementSibling:fake,querySelector:()=>fake};
  paint(box,c,p);
  if(/NaN|Infinity|undefined/.test(box.innerHTML)) throw Error(id);
  const labels=[...box.innerHTML.matchAll(/<text ([^>]+)>([^<]+)<\/text>/g)].map(([,z,t])=>[+z.match(/ x="([^"]+)"/)?.[1]||+z.match(/^x="([^"]+)"/)?.[1],+z.match(/y="([^"]+)"/)[1],z.match(/text-anchor="([^"]+)"/)[1],t]);
  if (!labels.length || labels.some(([x,y]) => !Number.isFinite(x+y))) throw Error(id);
  out.push([id,p.items[0].key,w,labels]);
 }
 }
}
process.stdout.write(JSON.stringify(out));
