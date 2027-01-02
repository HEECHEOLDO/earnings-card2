import assert from 'node:assert/strict';
import fs from 'node:fs';
import {find, prepare} from '../web/model.js';

const companies = JSON.parse(fs.readFileSync('web/db/index.json')).items.map(prepare);
const ids = q => find(companies,q).map(c=>c.id);
const terms = {
  '삼성ㅈㅈ':'KR-005930', 'ㅅㅅ전자':'KR-005930', '삼전 5930':'KR-005930',
  'KRX:005930':'KR-005930','A005930':'KR-005930','005930.KS':'KR-005930',
  'KR-005930':'KR-005930', '삼성전자(005930)':'KR-005930',
  '００５９３０':'KR-005930','tkatjdwjswk':'KR-005930',
  '에스케이 하이닉스':'KR-000660','SK ㅎㅇ닉스':'KR-000660',
  'ㅎㄷㅊ':'KR-005380', 'ㄴㅇㅂ':'KR-035420', 'A0099X0':'KR-0099X0',
  '247540.KQ':'KR-247540','NASDAQ:AAPL':'US-AAPL', 'US-AAPL':'US-AAPL',
  'NYSE:BRK.B':'US-BRK-B','BRK-B':'US-BRK-B','마소 MSFT':'US-MSFT',
  'SKT':'US-SKT','KRX:017670':'KR-017670', 'US-SKT':'US-SKT',
  '공인중개사':'UL-00875875','에듀윌':'UL-00875875',
  'UL-01917211':'UL-01917211','초코쉘':'UL-01917211',
  '에프알엘코리아':'UL-00553399', '유니클로':'UL-00553399',
};
for(const [q,id] of Object.entries(terms))assert.equal(ids(q)[0],id,q);
assert.deepEqual(ids('SKT').slice(0,2),['US-SKT','KR-017670']);
assert.equal(ids('US-SKT').length,1);
assert.ok(ids('ㅇㄷㅇ').slice(0,3).includes('UL-00875875'));
assert.ok(ids('ㅇㅇㅈ').slice(0,3).includes('UL-01917211'));
for(const q of ['005930.KQ','247540.KS','KRX:AAPL','US-005930','삼성전자(000660)','!!!','no-such-999-company'])assert.deepEqual(ids(q),[],q);
assert.equal(find(companies,'  '),companies);
assert.equal(find(companies.filter(c=>c.market==='KR'),'US-AAPL').length,0);
console.log('검색 통과',Object.keys(terms).length, '코드·초성·브랜드·별칭과 시장 혼동 방지');
for (const c of companies) assert.deepEqual(ids(c.id),[c.id],c.id);
console.log('전체 시장별 고유 코드 확인', companies.length);
