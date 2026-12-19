import {ordinary} from './dividend-math.js';

export function median(values) {
  if (!values.length || !values.every(Number.isFinite)) return null;
  const sorted = [...values].sort((a,b)=>a-b);
  const middle = Math.floor(sorted.length/2);
  return sorted.length%2 ? sorted[middle] : (sorted[middle-1]+sorted[middle])/2;
}

export function screen(stock, capMedian, distributions, asOf) {
  const f = stock.annual;
  const years = Array.from({length:5},(_,i)=>f.year-4+i);
  const eps = years.map(y=>f.eps[y]);
  const gains = years.filter((_,i)=>i && eps[i]>eps[i-1]);
  const cuts = years.filter((_,i)=>i && eps[i]<eps[i-1]);
  const profitable = eps.every(x=>x>0);
  const current = f.currentAssets/f.currentLiabilities;
  const leverage = f.equity>0 ? f.borrowings/f.equity : null;
  const growth = (f.revenue[1]/f.revenue[0]-1)*100;
  const turnover = median(stock.values);
  const dry = stock.values.filter(v=>v===0).length;
  const flags = [];
  if (f.equity<=0) flags.push('equity');
  if (eps[4]<=0) flags.push('loss');
  if (leverage>1) flags.push('borrowing');
  if (current<1) flags.push('current');
  if (eps[4]<eps[3]) flags.push('fall');
  if (cuts.length>=2 || Math.min(...eps)<0 && Math.max(...eps)>0) flags.push('uneven');
  if (turnover===0 || stock.liquidity==='low') flags.push('dry');
  const groups = [];
  if (profitable && gains.length>=3 && eps[4]>eps[0]) groups.push('growth');
  if (stock.capitalisation<capMedian && profitable && current>=1 && leverage!=null &&
      leverage<=1 && growth>0 && eps[4]>eps[0]) groups.push('smaller');
  if (flags.length) groups.push('caution');

  // Dividend history follows exchange ex-dates. Payout instead matches the issuer's fiscal year.
  const cash = (distributions?.events||[]).filter(e=>e.ex<=asOf);
  const sum = events=>events.some(e=>e.amount==null)?null:
    Number(events.reduce((s,e)=>s+Number(e.amount),0).toFixed(10));
  const dividends = years.map(y=>cash.some(e=>e.ex.slice(0,4)<=String(y))
    ? sum(cash.filter(e=>ordinary(e) && e.ex.startsWith(y+'-'))) : null);
  const declared = cash.filter(e=>ordinary(e) && e.fy===f.year);
  const dps = declared.some(e=>e.kind==='ordinary') ? sum(declared) : null;
  const payout = dps!=null && eps[4]>0 ? dps/eps[4]*100 : null;
  return {...stock,local:stock.local||distributions?.local||stock.ticker,years,eps,gains,cuts,current,leverage,
    growth,turnover,dry,groups,flags,dividends,dps,payout,declared};
}
