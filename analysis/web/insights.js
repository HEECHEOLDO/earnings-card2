import { value, money, digits, valid, unit } from './model.js';
import { esc, pt } from './charts.js';
import { comparisonURL } from './finance.js';

// Only link a period with an actual filing ID. The EDGAR accession prefix can be a filing agent.
export function issuer(c) {
  if (c.market !== 'US') return '';
  const id=Array.isArray(c.cik) ? (c.cik.length===1?c.cik[0]:null) : c.cik;
  return /^\d{1,10}$/.test(id) && Number(id)>0 ? String(id).padStart(10,'0') : '';
}
export function reference(c, ref) {
  const id = String(ref || '');
  if(c.market !== 'US' && /^\d{14}$/.test(id))
    return 'https://dart.fss.or.kr/dsaf001/main.do?rcpNo='+id;
  if(issuer(c) && /^\d{10}-\d\d-\d{6}$/.test(id))
    return 'https://www.sec.gov/Archives/edgar/data/'+Number(issuer(c))+'/'+id.replaceAll('-','')+'/'+id+'-index.html';
  return '';
}
export function filing(c, ref, label) {
  const href=reference(c,ref);
  if(!href)return '';
  return '<a class="original" target="_blank" rel="noopener noreferrer" href="'+href+'" aria-label="'+
    esc(c.n+' '+label+' 관련 공시 새 창')+'">'+(c.market==='US'?'SEC':'DART')+' ↗</a>';
}
export function industry(c, book) {
  if(c.fy!==12 || c.native) return '';
  if(c.market==='UL' && c.sector && c.sector!=='대기업 계열') return c.sector;
  const r=c.market==='KR' && book?.codes?.[c.corp];
  if(!r || !c.corp || r[0]!==c.code || !/^\d{2,8}$/.test(r[1]) ||
    ({Y:'코스피',K:'코스닥'})[r[2]]!==c.m) return '';
  return 'DART '+r[1];
}
export function peerStats(c, row, entries, byId, book) {
  const key = industry(c,book);
  const ratio=value(row,'margin');
  if(!key || !valid(ratio) || row.partial) return;
  const group=entries.filter(r=>{
    const other=byId[r.id];
    return other && other.market===c.market && r.id!==c.id && industry(other,book)===key &&
      (row.basis||'')===(r.basis||'') && valid(value(r,'margin')) && !r.partial;
  });
  if(group.length<3 || new Set(group.map(r=>r.id)).size!==group.length)return;
  const average=group.reduce((sum,r)=>sum+value(r,'margin'),0)/group.length;
  group.sort((a,b)=>Math.abs(a.rev-row.rev)-Math.abs(b.rev-row.rev)||a.id.localeCompare(b.id));
  return {group,average,ratio,key};
}
export function peerPanel(c,row,entries,byId,book) {
  const stats=peerStats(c,row,entries,byId,book);
  if(!stats)return '';
  const {group,average,ratio,key}=stats;
  const ids=group.slice(0,4).map(r=>r.id);
  const url=comparisonURL(c.id,ids[0],{more:ids.slice(1),through:row.t,freq:row.t.includes('Q')?'q':'a',keys:['margin'],line:true});
  const diff=ratio-average;
  const line=(name,n,cls)=>'<div class="peerStat '+cls+'"><span>'+esc(name)+'</span><b>'+digits(n)+'%</b></div>';
  return '<section class="panel peerStats"><div class="row"><h3>동종 기업과 영업이익률 비교</h3><small>'+
    pt(row.t)+' · '+esc(key)+'</small></div><div class="peerGrid">'+line(c.n,ratio,'self')+
    line('비교군 '+group.length+'곳 평균',average,'')+'<div class="peerStat"><span>평균과 차이</span><b>'+
    (diff>0?'+':'')+digits(diff)+'%p</b></div></div><div class="peerFoot"><details><summary>비교 기준과 대상</summary><p>'+
    (c.market==='UL'?'비상장 서비스 분류':'금융감독원 기업개황 업종코드 일치 · '+esc(book.asof)+' 자료')+
    ' · 12월 결산 · '+esc(row.basis || '연결·별도 미확인끼리 비교')+
    '. 같은 기간 매출이 양수이고 영업이익이 있는 기업 중 해당 기업을 뺀 단순평균입니다. 차이는 반올림 전 수치로 계산합니다. 그래프는 매출 규모가 가까운 최대 네 곳을 함께 표시합니다.</p>'+
    '<div class="peerList">'+group.map(e=>'<a href="#company/'+e.id+'">'+esc(byId[e.id].n)+' '+digits(value(e,'margin'))+'%</a>').join('')+
    '</div></details><a class="btn" href="'+esc(url)+'">'+(ids.length+1)+'곳 차트 비교 →</a></div></section>';
}

// No invented breakdown. When a matched cost breakdown is unavailable, only show published subtotals.
export function bridge(c,r,mode) {
  if(!r || r.partial || ![r.rev,r.op,r.ni].every(valid) || r.rev<=0) return;
  if (c.op_kind === 'pretax') return {
    bars:[['매출액',0,r.rev,'base'],['세전 단계 증감',r.rev,r.op,'change'],['세전이익',0,r.op,'result'],
          ['세금 등 순증감',r.op,r.ni,'change'],['순이익',0,r.ni,'net']],
    ref:r.receipt,exact:false
  };
  const f=c.flow;
  const len=f?(Date.parse(f.end)-Date.parse(f.start))/86400000+1:0;
  const isYear=mode==='a';
  const close=(a,b)=>Math.abs(a-b)<=Math.max(.11,Math.abs(b)*.00001);
  const periodMatch=f && c.fy && (isYear?len>=350&&len<=380:mode==='q'&&len>=75&&len<=105) &&
    +r.t.slice(0,4)===+f.end.slice(0,4)+Number(+f.end.slice(5,7)>c.fy && !isYear) &&
    (isYear||+r.t.at(-1)===Math.floor(((+f.end.slice(5,7)-c.fy+11)%12)/3)+1);
  const exact=periodMatch && !!reference(c,f.src) && [f.cogs,f.sga,f.op,f.rev].every(valid) && f.cogs>=0 && f.sga>=0 &&
    close(f.rev,r.rev) && close(f.op,r.op) && Math.abs(r.rev-f.cogs-f.sga-r.op)<=.31;
  const bars=[['매출액',0,r.rev,'base']];
  if(exact) bars.push(['매출원가',r.rev,r.rev-f.cogs,'cost'],['판매관리비',r.rev-f.cogs,r.rev-f.cogs-f.sga,'cost']);
  else bars.push(['영업 단계 증감',r.rev,r.op,'change']);
  bars.push(['영업이익',0,r.op,'result'],['영업외·세금 등 순증감',r.op,r.ni,'change'],['순이익',0,r.ni,'net']);
  return {bars,ref:exact?f.src:r.receipt,exact};
}
// 한 도표의 금액은 같은 단위로 적는다. 그 단위로 0.1 미만이 되는 작은 값만 자기 단위를 쓴다.
export function bridgeAmount(c,v,positions) {
  const [u,f]=unit(c,positions,'rev'), s=digits(v/f,1);
  return !v || s.includes('<') ? money(c,v,'rev') : s+u;
}
export function bridgePanel(c,r,mode) {
  const flow=bridge(c,r,mode);
  if(!flow)return '';
  const positions=flow.bars.flatMap(b=>b.slice(1,3));
  const min=Math.min(...positions), span=Math.max(...positions)-min;
  const x=n=>100*(n-min)/span;
  return '<article class="panel boardCard bridge"><div class="row"><h3>매출에서 순이익까지</h3><small>'+
    esc(r.label||pt(r.t))+'</small></div><div class="bridgeBody" style="--zero:'+x(0)+'%">'+
    flow.bars.map(([name,a,b,type])=>{
      const delta=type==='change'||type==='cost';
      const v=+(b-a).toFixed(7);
      return '<div class="walk '+(delta?(v<0?'minus':'plus'):type)+'"><span>'+name+'</span><b>'+
        (v>0&&delta?'+':'')+esc(bridgeAmount(c,v,positions))+'</b><div class="walkTrack"><i style="left:'+x(Math.min(a,b))+
        '%;width:'+Math.abs(x(b)-x(a))+'%"></i></div></div>';
    }).join('')+'</div><details><summary>계산 기준</summary><p>'+
    (c.op_kind === 'pretax' ? '세전 단계 증감은 세전이익과 매출의 차이입니다.' : flow.exact?'매출원가와 판매관리비는 매출·영업이익이 일치하는 손익 공시에서 가져왔습니다. 반올림 차이가 있을 수 있습니다.':'영업 단계 증감은 영업이익에서 매출을 뺀 차액입니다.')+
    (c.op_kind === 'pretax' ? ' 세금 등 순증감은 순이익과 세전이익의 차이입니다.</p>' : ' 영업외·세금 등 순증감은 순이익에서 영업이익을 뺀 차액입니다. 현금흐름과 구분해 보세요.</p>')+
    filing(c,flow.ref,pt(r.t))+'</details></article>';
}

// Match fiscal years (or the same quarter), not adjacent entries separated by a gap.
const horizons = [1,3,5,10,15,20,30];
export function horizon(records,key,mode) {
  const last=records.at(-1);
  if(!last)return [];
  const year=+last.t.slice(0,4);
  return horizons.flatMap(n=>{
    const t=String(year-n)+last.t.slice(4);
    const past=records.find(r=>r.t===t);
    if(!past || ![past[key],last[key]].every(valid) || last.partial || past.partial ||
      (past.basis||'')!==(last.basis||''))return [];
    const span=records.filter(r=>r.t>=t);
    const complete=span.length===1+n*(mode==='q'?4:1);
    if(!complete || span.some(r=>r.partial || !valid(r[key]) || (r.basis||'')!==(last.basis||'')))return [];
    if(past[key]<=0 || last[key]<=0)return [];
    const pct=(Math.pow(last[key]/past[key],1/n)-1)*100;
    return valid(pct)?[{n,pct,t}]:[];
  });
}
// Keep the same columns when scrubbing, so the plot stays under the pointer.
// Only the prefix through the selected filing may contribute to a return.
function growthAt(records, key, mode, i) {
  const stamp = records[i].t;
  const periods = horizons.filter(n => n * (mode === 'q' ? 4 : 1) < records.length);
  const values = horizon(records.slice(0, i + 1), key, mode);
  const caption = pt(stamp) + (mode === 'q' ? ' · 같은 분기 기준' : ' 기준');
  const rates = periods.map(n => {
    const record = values.find(v => v.n === n);
    if (!record) return '<div title="비교 가능한 자료가 없습니다"><span>' + n +
      '년</span><b aria-label="비교 불가">—</b></div>';
    const { pct, t } = record;
    return '<div title="' + pt(t) + '부터"><span>' + n + '년</span><b class="' +
      (pct > 0 ? 'up' : pct < 0 ? 'down' : '') + '">' +
      (pct > 0 ? '+' : '') + digits(pct) + '%</b></div>';
  }).join('');
  return {stamp, caption, rates};
}
export function horizonPanel(records, key, mode, label, initial) {
  if (!records.length || !['rev','op','ni','cap','assets','equity','cfo','fcf','dps_adj'].includes(key)) return '';
  const selected = initial ? records.findIndex(r => r.t === initial) : -1;
  const {stamp, caption, rates} = growthAt(records, key, mode, selected < 0 ? records.length - 1 : selected);
  if (!rates) return '';
  return '<section class="horizons" data-stamp="' + esc(stamp) + '"><div><b>' + esc(label) +
    ' 연평균 성장률</b><small>' + esc(caption) + '</small></div><div class="rates">' + rates + '</div></section>';
}
export function updateHorizon(box, plot, i) {
  const timeline = box.closest('.timeline');
  const panel = timeline?.previousElementSibling;
  if (!panel?.classList.contains('horizons') || panel.dataset.stamp === plot.data[i].t) return;
  const {stamp, caption, rates} = growthAt(plot.data, plot.items[0].key, timeline.dataset.freq, i);
  panel.dataset.stamp = stamp;
  panel.querySelector('small').textContent = caption;
  panel.querySelector('.rates').innerHTML = rates;
}
