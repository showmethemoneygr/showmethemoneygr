// Indicative online order examples from the Module 3 calculator. Rates are percentages.
export const brokers = [
  ['generic', 'Γρήγορη εκτίμηση', 'Quick estimate'],
  ['piraeus', 'Πειραιώς Securities', 'Piraeus Securities', .35, 5],
  ['eurobank', 'Eurobank Equities', 'Eurobank Equities', .35, 6,
    'Για ενδοημερήσιες ή τηλεφωνικές εντολές άλλαξε την προμήθεια ανάλογα με το τιμολόγιό σου.',
    'Adjust the commission for intraday or phone orders.'],
  ['nbg', 'Εθνική / NBG i-bank', 'National Bank / NBG i-bank', .35, 8,
    'Για την Εθνική Χρηματιστηριακή έλεγξε την κλίμακα χρεώσεων.',
    'Check the applicable tier if you use NBG Securities.'],
  ['alpha', 'Alpha Finance', 'Alpha Finance', .35, 8,
    'Οι ενδοημερήσιες εντολές και οι εντολές μέσω καταστήματος έχουν διαφορετικές χρεώσεις.',
    'Intraday and branch orders have different rates.'],
  ['optima', 'Optima Bank', 'Optima Bank', .35, 5],
  ['depolas', 'Depolas', 'Depolas', .50, 3,
    'Η προμήθεια είναι κλιμακωτή. Βάλε το ποσοστό που αντιστοιχεί στην αξία της εντολής σου.',
    'Fees are tiered. Enter the rate for your order size.'],
  ['ibkr', 'Interactive Brokers', 'Interactive Brokers', .05, 1.25,
    'Η προμήθεια για το ΧΑ δεν έχει επιβεβαιωθεί. Έλεγξε τις χρεώσεις του λογαριασμού σου.',
    'The ATHEX rate is unconfirmed. Check the fees on your account.'],
  ['degiro', 'DEGIRO', 'DEGIRO', 0, 1.50,
    'Σταθερή χρέωση ανά εντολή. Δεν περιλαμβάνεται τυχόν ετήσια χρέωση σύνδεσης.',
    'Fixed charge per order. Any annual connectivity fee is excluded.'],
  ['freedom24', 'Freedom24 (Smart)', 'Freedom24 (Smart)', 0, 2,
    'Αν χρεώνεσαι και 0,02 € ανά μετοχή, πρόσθεσε το ποσό στην ελάχιστη χρέωση κάθε εντολής.',
    'If you also pay €0.02 per share, add the per-share total to the minimum fee per order.'],
  ['custom', 'Δικές μου χρεώσεις', 'Custom fees', .35, 5]
];

// Keep full precision until presentation. The minimum applies separately to each order.
export function calculate({amount: buy, sellAmount: sell = buy, flatPct, commPct, commMin, exchPct, saleTax, vatOn, cgtOn}) {
  let entry, exit, target;
  if (flatPct !== undefined) {
    const half = buy * flatPct / 200;
    entry = exit = { flat: half, total: half };
    target = buy + 2 * half;
  } else {
    const commission = commPct / 100;
    const tax = saleTax / 100;
    const exchange = exchPct / 100;
    const vat = vatOn ? .24 : 0;
    const gains = cgtOn ? .15 : 0;
    function order(value, selling) {
      const fee = Math.max(commMin, value * commission);
      const fees = {
        commission: fee, vat: fee * vat, exchange: value * exchange,
        saleTax: selling ? value * tax : 0,
        gains: selling ? Math.max(0, value - buy) * gains : 0
      };
      return {...fees, minimum: value * commission < commMin, total: Object.values(fees).reduce((a,b) => a+b, 0)};
    }
    entry = order(buy, false);
    exit = order(sell, true);

    // A profitable exit must cover BOTH possible commission floors. Solve each
    // linear case so a change of tier between buy and break-even is handled.
    const proceeds = 1 - exchange - tax - gains;
    const afterCommission = proceeds - commission * (1 + vat);
    if (afterCommission <= 0) return null;
    const base = buy * (1 - gains) + entry.total;
    target = Math.max((base + commMin * (1 + vat)) / proceeds, base / afterCommission);
  }
  const fees = entry.total + exit.total;
  const breakEven = Math.ceil(target * 100 - 1e-7) / 100;
  return {
    entry, exit, fees, cashOut: buy + entry.total, net: sell - buy - fees,
    breakEven, rise: (breakEven - buy) / buy * 100
  };
}

export function numberFrom(text) {
  // Accept comma and point decimals, plus pasted amounts such as 1.234,56.
  const raw = text.trim();
  if (!/^(?:\d{1,3}(?:\.\d{3})+,\d+|\d{1,3}(?:,\d{3})+\.\d+|\d+[.,]?\d*|[.,]\d+)$/.test(raw)) return NaN;
  return Number(raw.replace(/[.,](?=\d{3}[.,])/g, '').replace(',', '.'));
}

function initFees() {
  const el = id => document.getElementById(id);
  const form = el('trade');
  const broker = el('broker');
  const greek = () => document.documentElement.lang === 'el';
  const text = (gr, en) => greek() ? gr : en;
  const decimal = n => String(n).replace(/[.,]/, text(',', '.'));
  let formatter;
  const fmt = n => formatter.format(Math.abs(n) < .005 ? 0 : n);
  const money = n => greek() ? fmt(n) + ' €' : (n <= -.005 ? '−' : '') + '€' + fmt(Math.abs(n));
  const pct = n => fmt(n) + '%';
  let selected = brokers[0], result, inputs;

  function breakdown(r) {
    const table = el('breakdown').querySelector('table');
    const body = table.tBodies[0];
    table.classList.toggle('large-amounts', r.fees >= 10000);
    // Split an odd cent once in quick mode so the two displayed halves add up.
    const sale = r.exit.flat === undefined ? r.exit : {
      flat: (Math.round(r.fees*100) - Math.round(r.entry.total*100))/100
    };
    body.replaceChildren();
    const rows = selected === brokers[0] ? [['flat','Χρεώσεις','Fees']] : [
      ['commission','Προμήθεια','Commission'],
      ['vat','ΦΠΑ','VAT'],
      ['exchange','ΧΑ και εκκαθάριση','Exchange and clearing'],
      ['saleTax','Φόρος πώλησης','Sale tax'],
      ['gains','Φόρος υπεραξίας','Capital gains tax']
    ];
    for (const [key, gr, en] of rows) {
      if ((key === 'vat' && !el('vatOn').checked) || (key === 'gains' && !el('cgtOn').checked)) continue;
      const row = body.insertRow();
      const label = document.createElement('th');
      label.scope = 'row';
      label.textContent = text(gr, en);
      row.append(label);
      for (const side of [r.entry, sale]) {
        const minimum = key === 'commission' && side.minimum;
        row.insertCell().textContent = money(side[key]) + (minimum ? '*' : '');
      }
    }
    el('minNote').hidden = !r.entry.minimum && !r.exit.minimum;
    el('breakdown').querySelectorAll('tfoot td').forEach((cell,i) => {
      cell.textContent = money(i ? (sale.flat ?? sale.total) : r.entry.total);
    });
  }

  function update() {
    const flat = selected === brokers[0];
    el('brokerRates').hidden = flat;
    el('flatRow').hidden = el('flatNote').hidden = !flat;
    el('cgtNote').hidden = !el('cgtOn').checked;
    el('brokerNote').textContent = text(selected[5],selected[6]) || '';
    el('brokerNote').hidden = !selected[5];
    const args = {vatOn:el('vatOn').checked, cgtOn:el('cgtOn').checked};
    let error = '';
    for (const field of form.querySelectorAll('input[inputmode]')) {
      const key = field.id;
      if (field.closest('#flatRow[hidden], #brokerRates[hidden]')) continue;
      const optional = key === 'sellAmount' && !field.value.trim();
      const rate = key.endsWith('Pct') || key === 'saleTax';
      const raw = field.value.trim();
      const grouped = !rate && (greek() ? /^[1-9]\d{0,2}(?:\.\d{3})+$/ : /^[1-9]\d{0,2}(?:,\d{3})+$/).test(raw);
      const n = numberFrom(grouped ? raw.replace(/[.,]/g, '') : raw);
      const min = key === 'amount' ? .01 : 0;
      const max = rate ? 100 : 999999999.99;
      const invalid = !optional && (!Number.isFinite(n) || n < min || n > max || (!rate && !grouped && /[.,]\d{3,}$/.test(raw)));
      field.setAttribute('aria-invalid', String(invalid));
      if (grouped) field.dataset.grouped = n;
      else delete field.dataset.grouped;
      const hint = el(key+'-error');
      hint.hidden = !invalid;
      if (invalid) {
        hint.textContent = rate ? text('Βάλε ποσοστό από 0 έως 100.', 'Enter a percentage from 0 to 100.')
          : text('Βάλε ποσό από '+money(min)+' έως '+money(max)+' με έως δύο δεκαδικά.', 'Enter '+money(min)+' to '+money(max)+' with up to two decimals.');
        error = text('Έλεγξε τα πεδία της συναλλαγής σου.', 'Check the highlighted fields.');
      }
      if (!optional) args[key] = n;
    }
    inputs = args;
    result = error ? null : calculate(args);
    el('invalid').hidden = !!result;
    for (const id of ['summary','match','breakdown']) el(id).hidden = !result;
    if (!result) {
      el('invalid').textContent = error || text('Οι χρεώσεις δεν επιτρέπουν να καλύψεις το κόστος. Έλεγξε τα ποσοστά.', 'These rates make break-even impossible. Check the percentages.');
      return;
    }
    const {fees, cashOut, breakEven, rise, net} = result;
    const total = el('totalFees');
    if (total.textContent !== money(fees)) {
      total.textContent = money(fees);
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        total.getAnimations().forEach(a => a.cancel());
        total.animate([{transform:'translateY(3px)',color:'#ffe4ac'}, {transform:'none',color:'#ffcf75'}],
          {duration:260, easing:'ease-out'});
      }
    }
    el('totalFees').classList.toggle('wide', fees >= 1000);
    el('feePct').textContent = pct(fees/args.amount*100);
    el('cashOut').textContent = money(cashOut);
    el('breakEven').textContent = money(breakEven);
    el('rise').textContent = pct(rise);
    el('net-row').hidden = args.sellAmount === undefined;
    el('net').textContent = (net >= .005 ? '+' : '') + money(net);
    el('net').classList.toggle('loss', net <= -.005);
    el('match').hidden = breakEven > 999999999.99 || args.sellAmount === breakEven;
    breakdown(result);
  }

  function translate() {
    formatter = new Intl.NumberFormat(text('el-GR','en-IE'),{minimumFractionDigits:2,maximumFractionDigits:2});
    broker.replaceChildren(...brokers.map(([id,gr,en]) => new Option(text(gr,en),id)));
    broker.value = selected[0];
    el('sellAmount').placeholder = text('Προαιρετικά','Optional');
    for (const field of form.querySelectorAll('input[inputmode]')) {
      if (field.dataset.grouped) field.value = field.dataset.grouped;
      else if (/^\d*[.,]\d+$/.test(field.value)) field.value = decimal(field.value);
    }
    update();
  }

  broker.addEventListener('change', () => {
    selected = brokers[broker.selectedIndex];
    if (selected[0] !== 'generic' && selected[0] !== 'custom') {
      el('commPct').value = decimal(selected[3]);
      el('commMin').value = decimal(selected[4]);
      el('vatOn').checked = false;
    }
    update();
  });
  form.addEventListener('input', e => { if (e.target !== broker) update(); });
  form.addEventListener('submit', e => e.preventDefault());
  form.addEventListener('reset', () => {
    selected = brokers[0];
    el('advanced').open = el('breakdown').open = false;
    for (const field of form.querySelectorAll('[data-grouped]')) delete field.dataset.grouped;
    // Native reset restores the initial input values after the reset event.
    setTimeout(translate, 0);
  });
  el('match').addEventListener('click', () => {
    el('sellAmount').value = decimal(result.breakEven.toFixed(2));
    update();
    el('net').focus({preventScroll:true});
    el('net').scrollIntoView({block:'nearest'});
  });
  // Stack the same engraved coins used in the homepage savings comparison.
  document.querySelectorAll('.coin-art i').forEach((stack,index) => {
    for (let i=0; i < [3,9,5][index]; i++) stack.append(document.createElement('span'));
  });
  document.addEventListener('languagechange', translate);
  translate();
  el('fees').hidden = false;

  return {
    read: () => result && {inputs, fees:result.fees, broker:selected[0]},
    load(id, previous) {
      broker.value = id;
      broker.dispatchEvent(new Event('change'));
      if (previous) {
        for (const [key,value] of Object.entries(previous.inputs)) {
          if (key === 'amount' || key === 'sellAmount') continue;
          if (typeof value === 'boolean') el(key).checked = value;
          else el(key).value = decimal(value);
        }
      } else if (id === 'custom') {
        el('commPct').value = decimal(selected[3]);
        el('commMin').value = decimal(selected[4]);
        el('vatOn').checked = false;
      }
      update();
    }
  };
}

export const calculator = typeof document === 'undefined' ? null : initFees();
