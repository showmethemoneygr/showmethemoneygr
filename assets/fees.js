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
