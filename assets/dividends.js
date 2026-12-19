import {numberFrom} from './fees.js?v=check1';
import {summarize, compareStocks, nextDate, ordinary, trailingStart, estimate} from './dividend-math.js';

const app = document.getElementById('dividend-app');
const byId = id => document.getElementById('dv-'+id);
const gr = () => document.documentElement.lang === 'el';
const t = (el,en) => gr() ? el : en;
const locale = () => t('el-GR','en-GB');
const athens = {timeZone:'Europe/Athens'};
const today = () => new Intl.DateTimeFormat('sv-SE',athens).format(new Date());
const date = iso => iso ? iso.slice(8,10)+'/'+iso.slice(5,7)+'/'+iso.slice(0,4) : '—';
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const link = (url,label) => /^https:\/\/(athens\.euronext\.com|ir\.titanmaterials\.com)\//.test(url)
  ? '<a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+label+' <svg aria-hidden="true" viewBox="0 0 12 12" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M2 10 10 2M3 2h7v7"/></svg></a>' : label;
const market = 'https://athens.euronext.com/en/market-data/';
const cash = (s,ex) => market+'cash-distribution?years='+ex.slice(0,4)+'&query='+encodeURIComponent(s.ticker);
const fmt = (v,max=2,min=0) => Number(v).toLocaleString(locale(),{minimumFractionDigits:min,maximumFractionDigits:max});
const euros = (v,max=2,min=2) => v == null ? '—' : fmt(v,max,min)+'\u00a0€';
const pct = v => v == null ? '—' : fmt(v,2,2)+'%';
const normalize = str => str.normalize('NFD').replace(/\p{M}/gu,'').toUpperCase().replace(/[^\p{L}0-9]/gu,'');
const aliases = {HTO:'OTE', ETE:'Εθνική NBG', TPEIR:'Πειραιώς', PPC:'ΔΕΗ', ALWN:'OPAP ΟΠΑΠ', BELA:'Τζάμπο', MOH:'Μότορ Όιλ', EEE:'Coca Cola', BOCHGR:'Τράπεζα Κύπρου', TELL:'Τράπεζα Ελλάδος', AIA:'Αεροδρόμιο', TITC:'Τιτάν'};
const kind = key => ({
  ordinary:t('Τακτικό','Ordinary'),interim:t('Προμέρισμα','Interim'),special:t('Έκτακτο','One-off'),
  capital:t('Επιστροφή κεφαλαίου','Capital return'),other:t('Άλλο','Other')
}[key]);
// Familiar trade names. The linked exchange records retain the full registered names.
const names = {
  ACAG:'Austriacard',ADMIE:'ΑΔΜΗΕ Συμμετοχών',AEGN:'Aegean Airlines',AEM:'Alter Ego Media',
  AIA:'Αεροδρόμιο Αθηνών',ALMY:'Alumil',ALPHA:'Alpha Bank',ALWN:'Allwyn',ANDRO:'Alpha Trust Ανδρομέδα',
  ASCO:'AS Company',ASTAK:'Alpha Real Estate Services',ATEK:'Αττικές Εκδόσεις',ATTICA:'Attica Group',
  AVAX:'Άβαξ',BELA:'Jumbo',BIOKA:'Βιοκαρπέτ',BIOSK:'Unibios',BLEKEDROS:'Μπλε Κέδρος',
  BOCHGR:'Τράπεζα Κύπρου',BRIQ:'BriQ Properties',BYLOT:"Bally’s Intralot",CENER:'Cenergy Holdings',
  CNLCAP:'CNL Capital',EEE:'Coca-Cola HBC',EIS:'European Innovation Solutions',EKTER:'Εκτέρ',ELBE:'ΕΛΒΕ',
  ELHA:'ElvalHalcor',ELIN:'Ελινόιλ',ELLAKTOR:'Ελλάκτωρ',ELPE:'HELLENiQ Energy',ELSTR:'Έλαστρον',
  ELTON:'Έλτον',ETE:'Εθνική Τράπεζα',EUROB:'Eurobank',EVROF:'Εβροφάρμα',EXAE:'Euronext Athens',
  EYAPS:'ΕΥΑΘ',EYDAP:'ΕΥΔΑΠ',FAIS:'Fais Group',FLEXO:'Flexopack',FOYRK:'Fourlis',GCMEZZ:'Galaxy Cosmos Mezz',
  GEBKA:'Γενική Εμπορίου',GEKTERNA:'ΓΕΚ ΤΕΡΝΑ',HTO:'ΟΤΕ',IATR:'Ιατρικό Αθηνών',IKTIN:'Ικτίνος Ελλάς',
  ILYDA:'Ίλυδα',INLIF:'Interlife',INTEK:'Ideal Holdings',INTRK:'Intracom Holdings',KARE:'Καρέλια',
  KORDE:'Αφοί Κορδέλλου',KRI:'Κρι Κρι',KYLO:'Λούλη',LAMPS:'Λάμψα',LAVI:'Lavipharm',MASTIHA:'Mediterra',
  MEDIC:'Medicon Hellas',MERKO:'Mermeren Kombinat',MEVA:'Mevaco',MODA:'Moda Bagno',MOH:'Motor Oil',
  MOTO:'Μοτοδυναμική',MTLN:'Metlen Energy & Metals',NAKAS:'Φίλιππος Νάκας',NOVAL:'Noval Property',
  OLTH:'Λιμάνι Θεσσαλονίκης',OPTIMA:'Optima Bank',OPTRON:'Optronics',ORILINA:'Orilina Properties',
  OTOEL:'Autohellas',PAP:'Παπουτσάνης',PERF:'Performance Technologies',PETRO:'Πέτρος Πετρόπουλος',
  PLAKR:'Πλαστικά Κρήτης',PLAT:'Πλαστικά Θράκης',PPA:'Λιμάνι Πειραιά',PPC:'ΔΕΗ',PREMIA:'Premia Properties',
  PRODEA:'Prodea Investments',PROF:'Profile Software',PVMEZZ:'Phoenix Vega Mezz',QLCO:'Qualco Group',
  QUEST:'Quest Holdings',REALCONS:'Real Consulting',REVOIL:'Revoil',SAR:'Σαράντης',SB:'Safe Bulkers',
  SBLK:'Star Bulk Carriers',SPACE:'Space Hellas',SUNMEZZ:'SunriseMezz',TELL:'Τράπεζα της Ελλάδος',
  TITC:'Τιτάν',TPEIR:'Τράπεζα Πειραιώς',TRASTOR:'Trastor',TREK:'Trek',TRESTATES:'Trade Estates',
  VIO:'Viohalco',VOSYS:'Βογιατζόγλου',XYLEP:'Interwood Ξυλεμπορία'
};
const english = {
  ADMIE:'ADMIE Holding',AIA:'Athens International Airport',ANDRO:'Alpha Trust Andromeda',
  ATEK:'Attica Publications',AVAX:'Avax',BIOKA:'Biokarpet',BLEKEDROS:'Blue Cedar',BOCHGR:'Bank of Cyprus',
  EKTER:'Ekter',ELBE:'Elve',ELIN:'Elinoil',ELLAKTOR:'Ellaktor',ELSTR:'Elastron',ELTON:'Elton',
  ETE:'National Bank of Greece',EVROF:'Evrofarma',EYAPS:'Thessaloniki Water',EYDAP:'Athens Water',
  GEBKA:'General Commercial & Industrial',GEKTERNA:'GEK Terna',HTO:'OTE',IATR:'Athens Medical',
  IKTIN:'Iktinos Hellas',ILYDA:'Ilyda',KARE:'Karelia Tobacco',KORDE:'Kordellos Bros',KRI:'Kri Kri',
  KYLO:'Loulis Food Ingredients',LAMPS:'Lampsa',MOTO:'Motodynamics',NAKAS:'Nakas Music',
  OLTH:'Thessaloniki Port',PAP:'Papoutsanis',PETRO:'Petros Petropoulos',PLAKR:'Crete Plastics',
  PLAT:'Thrace Plastics',PPA:'Piraeus Port',PPC:'Public Power Corporation',SAR:'Sarantis',
  TELL:'Bank of Greece',TITC:'Titan',TPEIR:'Piraeus Bank',VOSYS:'Voyatzoglou',XYLEP:'Interwood Xylemporia'
};
const displayName = s => (!gr() && english[s.ticker]) || names[s.ticker] || s.company;
const company = s => esc(displayName(s));
const ticker = s => {
  const local = gr() ? s.local : s.ticker;
  return esc(normalize(local) === normalize(displayName(s)) && local !== s.ticker ? s.ticker : local);
};

const state = {sort:'yield',query:'',limit:10,mode:'capital',capital:'10000',shares:'100',tax:'5',net:false};
let snapshot, stocks, selected, loading, position;
function status() {
  const updated = new Date(snapshot.updated);
  const stamp = new Intl.DateTimeFormat(locale(),{...athens,day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(updated);
  return `<p class="dv-status">${t('Ενημέρωση','Updated')} ${stamp} ${t('ώρα Ελλάδας','Athens time')}</p>`;
}

function render() {
  const prev = selected;
  selected = stocks.find(s=>location.hash==='#dividends/'+s.ticker);
  app.previousElementSibling.hidden = Boolean(selected);
  if (selected) detail();
  else directory();
  if (Date.now()-Date.parse(snapshot.updated) > 48*3600000 || Date.now()-Date.parse(snapshot.asOf) > 5*86400000)
    app.insertAdjacentHTML('afterbegin','<p class="dv-error">'+t('Παλαιότερα στοιχεία. Έλεγξε τις πηγές.','Older snapshot. Check the sources.')+'</p>');
  if (prev && !selected && position) {
    byId('rows').querySelector('[href="#dividends/'+CSS.escape(prev.ticker)+'"]')?.focus({preventScroll:true});
    window.scrollTo({top:position.y,behavior:'instant'});
  } else if (selected && prev!==selected) byId('name').focus({preventScroll:true});
}

function directory() {
  const options = {yield:t('Ιστορική απόδοση 12μήνου','Historical yield, 12m'), dps:t('Μικτό μέρισμα 12μήνου','Gross dividend, 12m'),
    consistency:t('Συνέπεια 5ετίας','Consistency, 5y'),turnover:t('Ρευστότητα (τζίρος)','Liquidity (turnover)')};
  const search = t('Εταιρεία ή σύμβολο','Company or ticker');
  app.innerHTML = `<div class="dv-directory">
    <div class="dv-controls">
      <label class="dv-search">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
        <input type="search" id="dv-query" aria-label="${search}" placeholder="${search}" value="${esc(state.query)}">
      </label>
      <label class="dv-sort">
        <select id="dv-sort" aria-label="${t('Ταξινόμηση','Sort by')}">
          ${Object.entries(options).map(([k,v])=>`<option value="${k}" ${k===state.sort?'selected':''}>${v}</option>`).join('')}
        </select>
      </label>
    </div>
    <div id="dv-rows"></div>
    <button id="dv-more"></button>
    ${status()}
    <details class="dv-guide"><summary>${t('Πηγές και υπολογισμοί','Sources and calculations')}</summary>${guide()}</details>
  </div>`;
  byId('query').oninput = e => {state.query = e.target.value; state.limit=10; list();};
  byId('sort').onchange = e => {state.sort = e.target.value; state.limit=10; list();};
  byId('more').onclick = ()=>{const first=state.limit;state.limit+=15;list();byId('rows').children[first]?.focus({preventScroll:true});};
  byId('rows').onclick = e=>{const link=e.target.closest('a');if(link && !e.ctrlKey && !e.metaKey && !e.shiftKey)position={y:window.scrollY,ticker:link.hash.split('/')[1]};};
  byId('query').onkeydown = e=>{if (e.key==='Enter') byId('rows').querySelector('a')?.click();};
  list();
}

function list() {
  const query = normalize(state.query);
  const rows = stocks.filter(s=>s.search.includes(query)).sort(compareStocks(state.sort));
  if (query) {
    const exact = s => [s.local,s.ticker].some(id=>normalize(id)===query);
    rows.sort((a,b)=>Number(exact(b))-Number(exact(a)));
  }
  const metric = s => {
    if(state.sort==='yield') return pct(s.yield);
    if(state.sort==='consistency') return s.consistency==null?'—':s.consistency+' / 5';
    if(state.sort==='turnover') return euros(s.turnover,2,0);
    return euros(s.dps,5);
  };
  const container = byId('rows');
  byId('more').hidden = rows.length<=state.limit;
  byId('more').textContent = t('Περισσότερες μετοχές ↓','More stocks ↓');
  if (!rows.length) {
    container.innerHTML = `<div class="dv-empty">${t('Δεν βρέθηκε μετοχή.','No matches.')} <button>${t('Καθαρισμός','Clear search')}</button></div>`;
    container.querySelector('button').onclick = () => {byId('query').value = state.query = '';list();byId('query').focus();};
    return;
  }
  container.innerHTML = rows.slice(0,state.limit).map(s=>`
    <a class="dv-row" href="#dividends/${esc(s.ticker)}">
      <span>${company(s)} ${ticker(s)===company(s)?'':'<small>'+ticker(s)+'</small>'}</span>
      <strong>${metric(s)}</strong>
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="m5 2 6 6-6 6"/></svg>
    </a>`).join('');
}

function upcoming(field) {
  const event = nextDate(selected,field,today());
  if (!event) return '<span>'+t('Δεν ανακοινώθηκε','Unannounced')+'</span>';
  const url = event.url?.includes('/fin-cal-api?') ? market+'financial-calendar' : event.url;
  return link(url || cash(selected,event.ex),date(event.date))+(event.kind==='special'?' ('+kind('special')+')':'');
}

function detail() {
  const s = selected, quote = snapshot.markets[s.market];
  document.title = displayName(s)+' | '+t('Μερίσματα ΧΑ','ATHEX dividends');
  app.innerHTML = `
    <a href="#dividends" id="dv-back">← ${t('Όλες οι μετοχές','All stocks')}</a>
    <h1 class="h1" id="dv-name" tabindex="-1">${company(s)}</h1>
    <div class="dv-profile">
      <div class="dv-price">${ticker(s)} <strong>${euros(s.price,4)}</strong> ${link(quote.url,t('Κλείσιμο ','Close ')+date(quote.date))}</div>
      <dl class="dv-facts">
        <div><dt>${t('Ιστορική μικτή απόδοση','Historical gross yield')}</dt><dd>${pct(s.yield)}</dd></div>
        <div><dt>${t('Τακτικό μέρισμα 12μήνου ανά μετοχή','Ordinary dividend per share, 12m')}</dt><dd>${euros(s.dps,5)}</dd></div>
        <div><dt>${t('Επόμενη αποκοπή','Next ex-dividend date')}</dt><dd>${upcoming('ex')}</dd></div>
        <div><dt>${t('Επόμενη πληρωμή','Next payment')}</dt><dd>${upcoming('pay')}</dd></div>
      </dl>
      <details class="dv-calculator"><summary>${t('Υπολόγισε το εισόδημά σου','Estimate your income')}</summary>
        <section class="dv-income">
      <div class="dv-entry">
        <div class="dv-modes">${['capital','shares'].map(mode=>`<button data-mode="${mode}" aria-pressed="${state.mode===mode}">${mode==='capital'?t('Κεφάλαιο','Capital'):t('Μετοχές','Shares')}</button>`).join('')}</div>
        <label class="dv-amount"><input id="dv-amount" autocomplete="off" aria-describedby="dv-cash"><span></span></label>
        <div class="dv-tax">
          <label><input type="checkbox" id="dv-net" ${state.net?'checked':''}> ${t('Υποθετικός φόρος','Assumed tax')}</label>
          <label id="dv-rate" hidden><input id="dv-tax" inputmode="decimal" aria-label="${t('Υποθετικός φόρος %','Assumed tax %')}" value="${esc(state.tax)}"> %</label>
        </div>
      </div>
      <div class="dv-result" role="status"></div>
    </section>
      </details>
      <details class="dv-records"><summary>${t('Ιστορικό και πληρωμές','History and payment dates')}</summary>
        ${chart(s)}${ledger(s)}
      </details>
      <details class="dv-guide"><summary>${t('Στοιχεία και πηγές','Stock details and sources')}</summary>
        <p>${esc(s.company)} (${esc(s.ticker)})</p>
        <p>${t('Τζίρος συνεδρίασης','Session turnover')} ${euros(s.turnover)}</p>
        ${guide()}
      </details>
      ${status()}
    </div>`;
  if (position?.ticker === s.ticker) byId('back').onclick = e=>{
    if (!e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); history.back(); }
  };
  const amount = byId('amount');
  function setMode(mode) {
    state.mode = mode;
    for (const b of app.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed',b.dataset.mode === mode);
    const capital = mode==='capital';
    amount.inputMode = capital?'decimal':'numeric';
    amount.setAttribute('aria-label',capital?t('Κεφάλαιο σε ευρώ','Capital in euros'):t('Αριθμός μετοχών','Number of shares'));
    amount.value = state[mode];
    amount.nextElementSibling.textContent = capital?'€':t('τεμ.','shares');
    calculate();
  }
  app.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>setMode(b.dataset.mode));
  amount.oninput = ()=>{state[state.mode]=amount.value;calculate();};
  byId('net').onchange = e=>{state.net=e.target.checked;calculate();};
  byId('tax').oninput = e=>{state.tax=e.target.value;calculate();};
  setMode(state.mode);
}

function calculate() {
  const raw = state[state.mode].trim();
  const grouped = /^(?:[1-9]\d{0,2}(?:\.\d{3})+|[1-9]\d{0,2}(?:,\d{3})+)$/.test(raw);
  const amount = grouped ? Number(raw.replace(/[.,]/g,'')) : numberFrom(raw);
  const tax = numberFrom(state.tax);
  const validTax = !state.net || (tax >= 0 && tax <= 100);
  byId('rate').hidden = !state.net;
  byId('tax').setAttribute('aria-invalid',!validTax);
  const result = estimate(selected,state.mode,amount,state.net?tax:null);
  const box = app.querySelector('.dv-result');
  byId('amount').setAttribute('aria-invalid',!result);
  if (!result) {
    box.innerHTML = '<span id="dv-cash" class="dv-error">'+(state.mode==='shares'
      ? t('Βάλε ακέραιο αριθμό μετοχών.','Enter a whole number of shares.')
      : !selected.price?t('Λείπει η τιμή. Βάλε αριθμό μετοχών.','Price unavailable. Enter shares instead.')
      : t('Βάλε ποσό σε ευρώ, π.χ. 10000,50.','Enter an amount in euros, e.g. 10000.50.'))+'</span>';
    return;
  }
  const {shares,cash,gross,monthly,net,netMonthly} = result;
  const line = (title,annual,average) => `<div><span>${title}</span><strong>${euros(annual)}</strong><span>${euros(average)} ${t('μ.ό. / μήνα','monthly avg.')}</span></div>`;
  box.innerHTML = `<div id="dv-cash">${fmt(shares)} ${shares===1?t('μετοχή','share'):t('μετοχές','shares')}${cash==null?'':', '+t('υπόλοιπο','cash left')+' '+euros(cash,4)}</div>
    <div class="dv-totals">${line(t('Μικτά ανά έτος','Annual gross'),gross,monthly)}
    ${!state.net?'':validTax?line(t('Καθαρά ανά έτος','Annual net'),net,netMonthly):'<span class="dv-error">'+t('Φόρος από 0 έως 100%.','Tax must be 0 to 100%.')+'</span>'}</div>
    <small>${gross==null?t('Ελλιπή στοιχεία 12μήνου.','Incomplete 12-month data.'):t('Εκτίμηση 12μήνου χωρίς προμήθειες. Δεν πληρώνεσαι κάθε μήνα.','Based on 12 months, before fees. Payments aren’t monthly.')}</small>`;
}

function chart(s) {
  const max = Math.max(...s.history.map(r=>r.amount)) || 1;
  const bars = s.history.map(({year,amount,cut,skipped},i)=>{
    const amountLabel = amount==null?'—':fmt(amount,4);
    const flag = cut?t('Μείωση','Cut'):skipped?t('Χωρίς τακτικό','Skipped'):i===5?t('Έως τώρα','To date'):'';
    return `<div class="dv-year${i===5?' dv-ytd':''}">
      <span>${amountLabel}</span>
      <div class="dv-bar"><i style="--ratio:${amount/max}"></i></div>
      <span>${year}</span><small>${flag}</small></div>`;
  }).join('');
  const excluded = ['special','capital'].flatMap(key=>{
    const items = s.events.filter(e=>e.kind===key && e.ex>trailingStart(snapshot.asOf) && e.ex<=snapshot.asOf);
    if (!items.length) return [];
    const sum = items.reduce((a,e)=>a+Number(e.amount),0);
    return [kind(key)+' '+euros(sum,5)];
  });
  return `<figure class="dv-history"><figcaption>${t('Τακτικά μερίσματα ανά μετοχή (€)','Ordinary dividends per share (€)')}</figcaption>
    <div class="dv-chart">${bars}</div>
    ${excluded.length?`<div class="dv-excluded">${t('Εκτός απόδοσης 12μήνου','Excluded from 12-month yield')}<strong>${excluded.join(', ')}</strong></div>`:''}</figure>`;
}

function ledger(s) {
  const first = String(s.history[0].year);
  const rows = s.events.filter(e=>e.ex>=first && e.ex<=snapshot.asOf);
  const table = (title,items) => !items.length?'':`<table>
    <caption>${title}</caption>
    <thead><tr><th>${t('Είδος','Type')}</th><th>${t('Αποκοπή','Ex-date')}</th><th>${t('Πληρωμή','Payment')}</th><th>${t('Ανά μετοχή','Per share')}</th></tr></thead>
    <tbody>${items.map(e=>`<tr>
      <td>${kind(e.kind)}</td><td><span>${t('Αποκοπή','Ex-date')}</span>${date(e.ex)}</td><td><span>${t('Πληρωμή','Payment')}</span>${date(e.pay)}</td><td>${euros(e.amount,10)}</td></tr>
      <tr><td colspan="4">${e.issuerOnly?'':link(cash(s,e.ex),'Euronext')}
        ${e.notice?link(e.notice,t('Ανακοίνωση','Issuer notice')):''}
        ${e.datesNotice?link(e.datesNotice,t('Ημερομηνίες','Dates')):''}
        ${e.related?link(e.related,t('Σχετική ανακοίνωση','Related notice')):''}
        ${e.calendar?link(e.calendar,t('Ημερολόγιο','Calendar')):''}</td></tr>`).join('')}</tbody></table>`;
  return table(t('Τακτικά και προμερίσματα','Ordinary and interim dividends'),rows.filter(ordinary))+
    table(t('Έκτακτες διανομές','One-off distributions'),rows.filter(e=>e.kind==='special'))+
    table(t('Επιστροφές κεφαλαίου','Capital returns'),rows.filter(e=>e.kind==='capital'))+
    table(t('Άλλες διανομές','Other payments'),rows.filter(e=>e.kind==='other'))+
    (!rows.length?'<p>'+t('Χωρίς καταχωρημένες διανομές.','No distributions recorded.')+'</p>':'');
}

function guide() {
  const day = snapshot.asOf;
  const links = [link(market+'cash-distribution',t('Χρηματικές διανομές','Cash distributions')),
    link(market+'financial-calendar',t('Ημερολόγιο ΧΑ','Exchange calendar')),
    link(market+'announcements?search_api_fulltext=dividend',t('Ανακοινώσεις','Issuer notices')),
    ...Object.values(snapshot.markets).map((m,i)=>link(m.url,i?t('Εναλλακτική','Alternative market'):t('Κύρια αγορά','Regulated market')))];
  return `<div class="dv-text">
    <p>${t('Ιστορική απόδοση = μικτά τακτικά μερίσματα και προμερίσματα ανά μετοχή ÷ τιμή κλεισίματος. Εξαιρούνται τα έκτακτα και οι επιστροφές κεφαλαίου.','Historical yield = ordinary and interim gross dividends per share ÷ closing price. One-offs and capital returns are excluded.')}</p>
    <p>${t('Αποκοπές μετά τις','Ex-dates after')} ${date(trailingStart(day))} ${t('έως και τις','through')} ${date(day)}. ${t('Ποσά χωρίς προσαρμογή για split.','Amounts are not split-adjusted.')}</p>
    <p>${t('Η συνέπεια μετρά έτη με τακτικό μέρισμα στην τελευταία πλήρη πενταετία. Η ρευστότητα βασίζεται στον τζίρο της τελευταίας συνεδρίασης.','Consistency counts the last five full years with ordinary dividends. Liquidity uses the last session’s turnover.')}</p>
    <p>${t('Η παύλα δηλώνει ελλιπή στοιχεία. Το 0 σημαίνει ότι δεν καταγράφηκε τακτικό μέρισμα.','A dash means missing data. Zero means no recorded ordinary dividend.')}</p>
    <div class="dv-links">${links.join(' ')}</div></div>`;
}

export async function showDividends() {
  if (loading) return;
  if (snapshot && Date.now()-snapshot.loaded < 900000) return render();
  loading = true;
  app.setAttribute('aria-busy','true');
  try {
    const response = await fetch(new URL('./dividends.json',import.meta.url),{cache:'no-cache'});
    if (!response.ok) throw Error('No snapshot');
    const data = await response.json();
    if (data.version!==1 || !data.stocks.length) throw Error('Invalid snapshot');
    stocks = data.stocks.map(s=>({...summarize(s,data.asOf),
      search:normalize([s.local,s.ticker,s.company,s.isin,names[s.ticker],english[s.ticker],aliases[s.ticker]||''].join(' '))}));
    snapshot = {...data,loaded:Date.now()};
    if (!app.parentElement.hidden) render();
  } catch {
    snapshot = null;
    app.innerHTML = `<div class="dv-empty" role="alert">${t('Δεν φορτώθηκαν τα στοιχεία.','Data unavailable.')} <button>${t('Δοκίμασε ξανά','Retry')}</button></div>`;
    app.querySelector('button').onclick = showDividends;
  } finally {
    loading = false;
    app.setAttribute('aria-busy','false');
  }
}
