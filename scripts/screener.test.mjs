import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {screen,median} from '../assets/screener-math.js';

const base = {values:[0,2,4,8],capitalisation:45,annual:{year:2025,eps:{2021:1,2022:2,2023:3,2024:4,2025:5},
  currentAssets:20,currentLiabilities:10,borrowings:2,equity:8,revenue:[10,11]}};
const evaluate = (annual,market={})=>screen({...base,...market,annual:{...base.annual,...annual}},50,null,'2026-06-30');
test('Four annual rises, one dip, and a reversal are distinct',()=>{
  assert.deepEqual(evaluate({}).groups,['growth','smaller']);
  assert.equal(evaluate({eps:{...base.annual.eps,2023:1.9}}).cuts[0],2023);
  const reversal=evaluate({eps:{...base.annual.eps,2023:1.9,2025:1.5}});
  assert.ok(!reversal.groups.includes('growth'));
  assert.deepEqual(reversal.flags,['fall','uneven']);
  assert.ok(!evaluate({revenue:[12,10]}).groups.includes('smaller'));
  assert.ok(!evaluate({},{capitalisation:50}).groups.includes('smaller'));
});
test('Median session turnover resists a spike. Equity, leverage, liquidity, and losses are separate',()=>{
  assert.equal(median([0,0,200000]),0);
  assert.equal(median([3,2,1,8]),2.5);
  assert.deepEqual(evaluate({currentAssets:9,borrowings:12},{values:[0,0,200]}).flags,['borrowing','current','dry']);
  assert.equal(evaluate({equity:-1}).leverage,null);
  assert.deepEqual(evaluate({},{liquidity:'low'}).flags,['dry']);
  assert.ok(evaluate({eps:{...base.annual.eps,2025:-1}}).flags.includes('loss'));
});
test('Fiscal payout excludes specials and capital and does not assume interim is final',()=>{
  const events=['capital','special','ordinary','interim'].map(kind=>({kind,ex:'2026-04-01',fy:2025,amount:'1'}));
  const r=screen(base,50,{events},'2026-05-01');
  assert.equal(r.payout,40);
  assert.equal(r.dividends.at(-1),null);
  assert.equal(screen(base,50,{events:events.slice(-1)},'2026-05-01').payout,null);
});
test('Published snapshot is backed by five reported years, ten sessions and issuer documents',()=>{
  const data=JSON.parse(readFileSync(new URL('../assets/screener.json',import.meta.url)));
  assert.ok(Object.keys(data.stocks).length>=8);
  assert.equal(new Set(Object.values(data.stocks).map(s=>s.issuer)).size,Object.keys(data.stocks).length);
  for(const [t,s] of Object.entries(data.stocks)){
    const a=s.annual;
    assert.equal(s.ticker,t);
    assert.ok(s.price>0 && s.capitalisation>0 && a.currentLiabilities>0 && a.borrowings>=0,t);
    assert.equal(s.values.length,10);
    assert.ok(s.values.every(n=>Number.isFinite(n)&&n>=0));
    assert.equal(data.quotes[s.market].length,10);
    assert.ok(existsSync(new URL('../assets/issuers/'+s.logo,import.meta.url)),t);
    for(let y=a.year-4;y<=a.year;y++){
      assert.ok(Number.isFinite(a.eps[y]),t);
      assert.match(a.reports[y]||a.reports[y+1],/^https:\/\/athens\.euronext\.com\//);
    }
  }
});
