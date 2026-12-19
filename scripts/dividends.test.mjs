import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {summarize, trailingStart, compareStocks, estimate, nextDate} from '../assets/dividend-math.js';

const asOf = '2026-06-30';
const event = (ex,amount,kind='ordinary',pay=null) => ({ex,amount,kind,pay});
const stock = (...events) => ({ticker:'TEST',price:'20',events});
const near = (x,y) => assert.ok(Math.abs(x-y)<1e-9);

test('TTM uses ex dates in (prior anniversary, close], including interim but excluding capital and special',()=>{
  const s = summarize(stock(event('2025-06-30',1),event('2025-07-01',.5,'interim'),
    event(asOf,1,'ordinary','2026-07-01'),event('2026-07-01',2),
    event(asOf,2,'special'),event(asOf,2,'capital')),asOf);
  assert.equal(s.dps,1.5);
  near(s.yield,7.5);
  assert.equal(trailingStart('2024-02-29'),'2023-02-28');
});
test('Full year cuts, skips and current partial year are distinct',()=>{
  const s = summarize(stock(event('2020-01-12',1),event('2021-01-12',.8),
    event('2022-04-01',2,'special'),event('2024-01-01',.7),event('2025-01-01',.8),
    event('2026-02-01',.1)),asOf);
  assert.equal(s.consistency,3);
  assert.deepEqual(s.history.filter(y=>y.cut).map(y=>y.year),[2021]);
  assert.deepEqual(s.history.filter(y=>y.skipped).map(y=>y.year),[2022,2023]);
});
test('Missing data remains unknown, zero stays zero and ranks above unknown',()=>{
  const empty=summarize(stock(),asOf);
  const zero=summarize(stock(event('2024-01-01',2,'capital')),asOf);
  assert.equal(empty.dps,null);
  assert.equal(zero.dps,0);
  assert.equal(zero.yield,0);
  assert.equal(zero.history[0].amount,null);
  assert.equal(zero.consistency,null);
  assert.ok(compareStocks('yield')(empty,zero)>0);
  assert.equal(summarize(stock(event(asOf,null)),asOf).dps,null);
  assert.equal(summarize({...stock(event(asOf,1)),price:null},asOf).yield,null);
  assert.equal(estimate(empty,'shares',10,5).net,null);
});
test('Ex and payment dates are independent, including unpaid earlier ex dates',()=>{
  const s = {...stock(event('2026-06-10',1,'ordinary','2026-07-01'),
    event('2026-06-30',1,'capital','2026-06-30')),
    calendar:[{type:'ex',date:'2026-07-10',kind:'special'}]};
  assert.equal(nextDate(s,'pay',asOf).date,'2026-07-01');
  assert.equal(nextDate(s,'ex',asOf).date,'2026-07-10');
  assert.equal(nextDate(s,'pay','2026-07-02'),null);
});
test('Whole shares, 4-decimal quotes, editable tax and monthly equivalents',()=>{
  const a = estimate({price:'0.1000',dps:.02},'capital',.30);
  assert.equal(a.shares,3);
  assert.equal(a.cash,0);
  assert.equal(a.net,null);
  const b = estimate({price:'4.1225',dps:1.2},'capital',100,5);
  assert.equal(b.shares,24);
  near(b.cash,1.06);
  near(b.gross,28.80);
  near(b.net,27.36);
  near(b.monthly,2.4);
  near(b.netMonthly,2.28);
  assert.equal(estimate({price:100,dps:1},'capital',1).shares,0);
  assert.equal(estimate({dps:1},'shares',5,100).net,0);
  assert.equal(estimate({dps:1},'shares',5,0).net,5);
  assert.equal(estimate({dps:1},'shares',5,101).net,null);
  assert.equal(estimate({dps:1},'shares',5.2),null);
  assert.equal(estimate({dps:1},'capital',50),null);
});

test('Published exchange data passes integrity checks before release',()=>{
  const data = JSON.parse(readFileSync(new URL('../assets/dividends.json',import.meta.url)));
  assert.equal(data.version,1);
  assert.ok(data.stocks.length>=85);
  assert.equal(new Set(data.stocks.map(s=>s.ticker)).size,data.stocks.length);
  for(const s of data.stocks){
    const seen=new Set();
    assert.equal(data.markets[s.market].date,data.asOf);
    assert.ok(s.price===null || Number(s.price)>0);
    assert.ok(Number(s.turnover)>=0);
    for(const e of s.events) {
      const key=[e.ex,e.kind,e.amount].join('/');
      assert.ok(!seen.has(key),s.ticker+' duplicate '+key);
      seen.add(key);
      assert.ok(e.ex>=data.start && (!e.pay || e.ex<=e.pay));
      assert.ok(e.amount===null || (e.amount && Number(e.amount)>=0));
      assert.ok(['capital','special','ordinary','interim','other'].includes(e.kind));
    }
    const result=summarize(s,data.asOf);
    assert.ok(result.yield==null || Number.isFinite(result.yield));
    assert.ok(result.history.length===6);
  }
});
