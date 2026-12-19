// All event boundaries are Athens calendar dates, independent of the user's time zone.
export const ordinary = e => e.kind === 'ordinary' || e.kind === 'interim';
export const eligible = e => ordinary(e) || e.kind === 'special';

export function trailingStart(asOf) {
  const year = Number(asOf.slice(0,4)) - 1;
  return year + (asOf.endsWith('02-29') ? '-02-28' : asOf.slice(4));
}

export function summarize(stock, asOf) {
  const year = Number(asOf.slice(0,4));
  const events = stock.events.filter(e => e.ex <= asOf);
  const total = (from, to, exclusive = false) => {
    if (!events.some(e => e.ex <= to)) return null;
    const rows = events.filter(e => (exclusive ? e.ex > from : e.ex >= from) && e.ex <= to && ordinary(e));
    if (rows.some(e => e.amount == null)) return null;
    return Number(rows.reduce((v,e) => v + Number(e.amount),0).toFixed(10));
  };
  const history = [];
  let previous, paid = false;
  for (let y = year-6; y <= year; y++) {
    const amount = total(y+'-01-01', y+'-12-31');
    const cut = y < year && amount > 0 && amount < previous;
    const skipped = y < year && paid && amount === 0;
    if (y !== year-6) history.push({year:y, amount, cut, skipped});
    if (amount > 0) paid = true;
    previous = amount;
  }
  const full = history.slice(0,5);
  const dps = total(trailingStart(asOf),asOf,true);
  const consistency = full.some(row => row.amount == null) ? null : full.filter(row=>row.amount>0).length;
  return {...stock, history, consistency, dps, turnover:stock.turnover == null ? null : Number(stock.turnover),
    yield:dps != null && stock.price > 0 ? dps / Number(stock.price) * 100 : null};
}

export function compareStocks(key) {
  return (a,b) => (b[key] ?? -1) - (a[key] ?? -1)
    || (b.turnover ?? -1) - (a.turnover ?? -1) || a.ticker.localeCompare(b.ticker);
}

export function nextDate(stock, field, today) {
  const dates = stock.events.filter(e => eligible(e) && e[field] >= today)
    .map(e => ({date:e[field], kind:e.kind, url:e.datesNotice || e.notice, ex:e.ex}));
  for (const item of stock.calendar || []) {
    if (eligible(item) && item.type === field && item.date >= today && !dates.some(d => d.date === item.date))
      dates.push(item);
  }
  return dates.sort((a,b) => a.date.localeCompare(b.date))[0] ?? null;
}

export function estimate({price,dps}, mode, amount, tax = null) {
  if (!Number.isFinite(amount) || amount < 0 || amount > 1e10 ||
      (mode === 'shares' && !Number.isInteger(amount))) return null;
  let shares = amount, cash = null;
  if (mode === 'capital') {
    if (!(price > 0)) return null;
    // The exchange quotes to 4 decimals. Divide integer ticks so 0.30 / 0.10 buys 3 shares.
    const ticks = Math.round(Number(price)*10000);
    const funds = Math.round(amount*10000);
    shares = Math.floor(funds/ticks);
    cash = (funds%ticks)/10000;
  }
  const gross = dps == null ? null : shares*dps;
  const net = gross != null && Number.isFinite(tax) && tax >= 0 && tax <= 100 ? gross*(100-tax)/100 : null;
  return {shares,cash,gross,net,monthly:gross == null ? null : gross/12,netMonthly:net == null ? null : net/12};
}
