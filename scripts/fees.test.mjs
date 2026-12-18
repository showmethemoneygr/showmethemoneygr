import test from 'node:test';
import assert from 'node:assert/strict';
import {calculate, numberFrom} from '../assets/fees.js';

const base = {amount:1000, commPct:.35, commMin:5, exchPct:.08, saleTax:.1};
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-8, a+' != '+b);

test('Quick estimates use a single rate on the purchase, split equally', () => {
  const r = calculate({amount:1000, sellAmount:1120, flatPct:1.02});
  near(r.fees,10.20);
  near(r.cashOut,1005.10);
  near(r.breakEven,1010.20);
  near(r.net,109.80);
  near(r.rise,1.02);
});

test('A blank sale uses the purchase amount. Apply the minimum twice and tax only the sale', () => {
  const r=calculate(base);
  near(r.cashOut,1005.80);
  near(r.fees,12.60);
  near(r.entry.saleTax,0);
  near(r.exit.saleTax,1);
  near(r.breakEven,1012.63);
  assert.ok(r.entry.minimum && r.exit.minimum);
});

test('VAT applies to commission only. Capital gains tax never applies to a loss', () => {
  const trade={...base,vatOn:true,cgtOn:true};
  const r=calculate({...trade,sellAmount:1250});
  near(r.entry.vat,1.2);
  near(r.exit.gains,37.50);
  near(r.fees,52.95);
  near(r.net,197.05);
  near(calculate({...trade,sellAmount:900}).exit.gains,0);
});

test('Break-even is the first cent that covers both legs, including when the minimum stops applying', () => {
  for (const amount of [.01,5,1000,1427,9000,123456.78]) {
    for (const cgtOn of [true,false]) for (const vatOn of [true,false]) {
      const trade={...base,amount,cgtOn,vatOn};
      const {breakEven}=calculate(trade);
      assert.ok(calculate({...trade,sellAmount:breakEven}).net >= -1e-8);
      assert.ok(calculate({...trade,sellAmount:breakEven-.01}).net < 0);
    }
  }
});

test('No fees, unachievable break-even and local decimal inputs', () => {
  const noFees={amount:999.99,commMin:0,commPct:0,exchPct:0,saleTax:0};
  near(calculate(noFees).breakEven,999.99);
  assert.equal(calculate({...noFees,commPct:100}),null);
  for (const value of ['1.234,56','1,234.56','1234.56','1234,56']) near(numberFrom(value),1234.56);
  for (const value of ['','-10','1.2.3','NaN','1e7','12abc']) assert.ok(Number.isNaN(numberFrom(value)));
});

test('The displayed percentage covers the first attainable cent on small orders', () => {
  const r=calculate({amount:.01, flatPct:1.02});
  near(r.breakEven,.02);
  near(r.rise,100);
});
