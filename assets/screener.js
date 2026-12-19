import {names,english} from './athens-names.js';
import {screen} from './screener-math.js';

const app=document.querySelector('#screener-app');
const heading=app.previousElementSibling;
const $=id=>document.getElementById('xa-'+id);
const el=()=>document.documentElement.lang==='el';
const t=(gr,en)=>el()?gr:en;
const locale=()=>t('el-GR','en-GB');
const esc=text=>String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const norm=text=>String(text).normalize('NFD').replace(/\p{M}/gu,'').toUpperCase().replace(/[^\p{L}\d]/gu,'');
const fmt=(n,max=2,min=0)=>Number.isFinite(n)?n.toLocaleString(locale(),{maximumFractionDigits:max,minimumFractionDigits:min}):'—';
const pct=n=>Number.isFinite(n)?fmt(n,1)+'%':'—';
const ratio=n=>Number.isFinite(n)?fmt(n,2,2)+'×':'—';
const cash=(n,precision=2)=>Number.isFinite(n)?fmt(n,precision)+'\u00a0€':'—';
const money=n=>n>=1e9?fmt(n/1e9,2)+t(' δισ. €','bn €'):n>=1e6?fmt(n/1e6,1)+t(' εκατ. €','m €'):cash(n,0);
const date=str=>str.slice(0,10).split('-').reverse().join('/');
const company=s=>esc((!el()&&english[s.ticker])||names[s.ticker]||s.name);
const ticker=s=>esc(el()?s.local:s.ticker);
const exchange='https://athens.euronext.com/en/market-data/';
const source=(url,label)=>typeof url==='string'&&url.startsWith('https://athens.euronext.com/')?
  `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`:'';
const sector=s=>s.sector.split('/')[0].trim();
const industries={
  'Consumer Products & Services':'Καταναλωτικά προϊόντα και υπηρεσίες','Media':'Μέσα ενημέρωσης',
  'Travel & Leisure':'Ταξίδια και αναψυχή','Construction & Materials':'Κατασκευές και υλικά',
  'Retail':'Λιανική','Real Estate':'Ακίνητα','Industrial Goods & Services':'Βιομηχανία',
  'Food Beverage & Tobacco':'Τρόφιμα και ποτά','Basic Resources':'Πρώτες ύλες','Energy':'Ενέργεια',
  'Utilities':'Κοινή ωφέλεια','Technology':'Τεχνολογία','Personal Care, Drug & Grocery Stores':'Καταναλωτικά αγαθά',
  'Telecommunications':'Τηλεπικοινωνίες','Health Care':'Υγεία','Financial Services':'Χρηματοοικονομικά'
};
const industry=k=>esc(el()?industries[k]||k:k);
const groupName=key=>({
  growth:t('Σταθερή αύξηση κερδών','Consistent earnings growth'),
  smaller:t('Μικρότερες εταιρείες με προοπτικές','Smaller companies with growth potential'),
  caution:t('Μετοχές που θέλουν προσοχή','Stocks to examine carefully')
})[key];
const icon=(name,filled=false)=>`<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="${filled?'currentColor':'none'}" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${{
  save:'M6 3h12v18l-6-4-6 4Z',compare:'M3 5h7v14H3zM14 5h7v14h-7z',search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  exercise:'M8 4H4v17h16V4h-4M8 2h8v5H8zM8 13l3 3 5-6',next:'m9 5 7 7-7 7',filter:'M3 7h5m4 0h9M3 17h10m4 0h4M8 4v6m9 4v6'
}[name]}"/></svg>`;

const key='smtm-research-v1';
let data,stocks=Object.create(null),refreshing=false,loaded=0,local=true;
let query='',filter='all',sectorFilter='',expanded='',returnTo=null,feedbackTimeout;
let saved=[],compare=[],notes={},decisions={};
try{
  const state=JSON.parse(localStorage.getItem(key)||'{}');
  if (Array.isArray(state.saved)) saved=state.saved;
  if (Array.isArray(state.compare)) compare=state.compare.slice(0,3);
  for (const [id,text] of Object.entries(state.notes||{})) if (typeof text==='string') notes[id]=text.slice(0,3000);
  for (const [id,choice] of Object.entries(state.decisions||{}))
    if (['keep','pass'].includes(choice)) decisions[id]=choice;
}catch{local=false;}
function persist(){
  try {localStorage.setItem(key,JSON.stringify({saved,compare,notes,decisions}));local=true;}
  catch {local=false;}
  if ($('storage')) $('storage').hidden=local;
}
const route=()=>location.hash.split('/').slice(1);
const count=()=>available(Object.keys(decisions)).length;
const stockById=id=>Object.values(stocks).find(s=>s.isin===id);
const available=list=>list.map(stockById).filter(Boolean);
const action=(s,kind)=>{
  const isSave=kind==='save', on=(isSave?saved:compare).includes(s.isin);
  const label=isSave?(on?t('Αφαίρεση από τη λίστα','Remove from watchlist'):t('Αποθήκευση','Save to watchlist')):
    (on?t('Αφαίρεση από σύγκριση','Remove from comparison'):t('Προσθήκη στη σύγκριση','Add to comparison'));
  return `<button class="xa-action" data-${kind}="${s.ticker}" aria-pressed="${on}" aria-label="${label} ${company(s)}" title="${label}">${icon(kind,on&&isSave)}</button>`;
};
const logo=s=>`<img loading="lazy" class="xa-logo" src="./assets/issuers/${esc(s.logo)}" alt="" width="76" height="44">`;
const links=()=>`<nav class="xa-links" aria-label="${t('Η έρευνά μου','My research')}">
  <a href="#screener/saved">${icon('save')}${t('Λίστα','Watchlist')} <span id="xa-saved">${available(saved).length||''}</span></a>
  <a href="#screener/compare">${icon('compare')}${t('Σύγκριση','Compare')} <span id="xa-compared">${compare.length?compare.length+'/3':''}</span></a>
  <a href="#screener/exercise">${icon('exercise')}${t('Άσκηση','Exercise')} ${count()}/10</a></nav>`;
const back=(href='#screener',label=t('Όλες οι μετοχές','All stocks'))=>`<a class="xa-back" href="${href}">← ${label}</a>`;
const footer=()=>`<p class="xa-stamp">${t('Κλείσιμο','Close')} ${date(data.asOf)}. ${t('Ενημέρωση','Updated')} ${new Date(data.updated).toLocaleString(locale(),{timeZone:'Europe/Athens',day:'numeric',month:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:false})} ${t('ώρα Ελλάδας','Athens time')}.</p>`;
const flagNames=()=>({
  loss:t('Ζημιές ή μηδενικά κέρδη','Loss or break-even'),equity:t('Αρνητικά ίδια κεφάλαια','Negative equity'),
  borrowing:t('Υψηλός δανεισμός','High borrowing'),current:t('Χαμηλή ρευστότητα','Short-term funding gap'),
  fall:t('Μείωση κερδών','Earnings decline'),uneven:t('Ασταθή κέρδη','Uneven earnings'),dry:t('Αραιές συναλλαγές','Thin trading')
});
function sortNames(list){return list.sort((a,b)=>company(a).localeCompare(company(b),locale()));}
function row(s,group=''){
  let detail=industry(sector(s));
  if(group==='growth') detail=s.gains.length===4?t('Άνοδος κάθε έτος','Up every year'):t('Άνοδος 3 στα 4 έτη','Up 3 of 4 years');
  if(group==='smaller') detail=t('Πωλήσεις +','Sales +')+pct(s.growth);
  if(group==='caution') detail=flagNames()[s.flags[0]]||detail;
  return `<div class="xa-row"><a href="#screener/${group==='exercise'?'exercise/':''}${s.ticker}" data-stock>
    ${logo(s)}<span><b>${company(s)}</b><small>${ticker(s)}<span>${detail}</span></small></span></a>${action(s,'save')}${action(s,'compare')}</div>`;
}
function directory(){
  return links()+`<div class="xa-tools">
    <label class="xa-search">${icon('search')}<input id="xa-query" type="search" autocomplete="off" value="${esc(query)}" aria-label="${t('Εταιρεία ή σύμβολο','Company or ticker')}" placeholder="${t('Εταιρεία ή σύμβολο','Company or ticker')}"></label>
    <button id="xa-filter" aria-expanded="${filter!=='all'||!!sectorFilter}" aria-controls="xa-options">${icon('filter')}${t('Φίλτρα','Filters')}</button>
    </div>
    <div id="xa-options" ${filter==='all'&&!sectorFilter?'hidden':''}>
      <select id="xa-sector" aria-label="${t('Κλάδος','Sector')}"><option value="">${t('Όλοι οι κλάδοι','All sectors')}</option>
      ${[...new Set(Object.values(stocks).map(sector))].sort().map(k=>`<option value="${esc(k)}" ${sectorFilter===k?'selected':''}>${industry(k)}</option>`).join('')}</select>
      <select id="xa-rule" aria-label="${t('Κριτήριο','Criteria')}">
        ${Object.entries({all:t('Όλες οι εταιρείες','All companies'),steady:t('Άνοδος κερδών κάθε έτος','EPS up every year'),profit:t('Κερδοφορία 5 ετών','Profitable all five years'),sales:t('Αύξηση πωλήσεων','Rising sales'),debt:t('Δάνεια κάτω από ίδια κεφάλαια','Borrowings below equity'),liquid:t('Συναλλαγές κάθε μέρα','Traded every session')}).map(([k,v])=>`<option value="${k}" ${filter===k?'selected':''}>${v}</option>`).join('')}
      </select>
      <button data-clear>${t('Καθαρισμός','Reset')}</button></div>
    <div id="xa-list"></div>${method()}${footer()}`;
}
function list(){
  const q=norm(query);
  const results=sortNames(Object.values(stocks).filter(s=>(!sectorFilter||sector(s)===sectorFilter)&&
    [s.ticker,s.local,s.name,names[s.ticker],english[s.ticker],s.isin].some(v=>v&&norm(v).includes(q)) &&
    ({all:true,steady:s.gains.length===4,profit:s.eps.every(n=>n>0),sales:s.growth>0,debt:s.leverage!=null&&s.leverage<1,liquid:s.dry===0})[filter]));
  if (q||sectorFilter||filter!=='all'||expanded==='all'){
    const close=expanded==='all'?`<button data-clear class="xa-back">← ${t('Κατηγορίες','Categories')}</button>`:'';
    $('list').innerHTML=results.length ? close+results.map(s=>row(s)).join('') :
    `<p class="xa-empty">${t('Δεν βρέθηκε εταιρεία.','No matches.')} <button data-clear>${t('Καθαρισμός','Clear filters')}</button></p>`;
    return;
  }
  const rules={
    growth:t('Κέρδη ανά μετοχή που αυξήθηκαν σε 3 ή 4 από τις 4 χρονιές.','Earnings per share rose in three or four of the last four years.'),
    smaller:t('Κερδοφόρες εταιρείες κάτω από τη διάμεση κεφαλαιοποίηση, με αύξηση πωλήσεων.','Profitable companies below the median market cap with rising sales.'),
    caution:t('Δανεισμός, αστάθεια κερδών ή χαμηλή ρευστότητα.','Borrowing, uneven earnings or limited liquidity.')
  };
  $('list').innerHTML=Object.entries(rules).map(([k,rule])=>{
    const rows=results.filter(s=>s.groups.includes(k));
    if(k==='growth') rows.sort((a,b)=>b.gains.length-a.gains.length);
    if(k==='smaller') rows.sort((a,b)=>b.growth-a.growth);
    return `<details class="xa-group" data-group="${k}" ${expanded===k?'open':''}><summary>
      <span>${groupName(k)}<small>${rule}</small></span><span class="xa-count">${rows.length}</span>
      </summary>${rows.length?rows.map(s=>row(s,k)).join(''):`<p class="xa-empty">${t('Καμία αντιστοιχία αυτή την περίοδο.','No current matches.')}</p>`}</details>`;
  }).join('')+`<button class="xa-all" data-all>${t('Δες και τις','View all')} ${results.length} ${t('εταιρείες','companies')} ↓</button>`;
  for(const d of app.querySelectorAll('[data-group]'))d.ontoggle=()=>{
    if(!d.isConnected)return;
    if(d.open) expanded=d.dataset.group;
    else if(expanded===d.dataset.group) expanded='';
  };
}
function method(){
  return `<details class="xa-method"><summary>${t('Πώς λειτουργεί το φίλτρο','How the filters work')}</summary>
  <p>${t('Το φίλτρο συγκρίνει πέντε πλήρεις χρήσεις με στοιχεία ομίλου. Η ίδια μετοχή μπορεί να εμφανίζεται σε περισσότερες ενότητες.','The screen uses five full years of group accounts. A company can match more than one section.')}</p>
  <p>${t('Για την πρώτη ομάδα χρειάζονται κέρδη κάθε χρόνο, τουλάχιστον τρεις αυξήσεις και κέρδη ανά μετοχή υψηλότερα από την αρχή της πενταετίας.','Growth requires positive EPS throughout, at least three increases and EPS above year one.')}</p>
  <p>${t('Οι μικρότερες είναι κάτω από τη διάμεσο του δείγματος','Smaller companies are below the sample median')} (${money(data.medianCap)}). ${t('Χρειάζονται πενταετή κερδοφορία, υψηλότερα κέρδη ανά μετοχή από το πρώτο έτος, άνοδο πωλήσεων, γενική ρευστότητα τουλάχιστον 1 και δάνεια έως τα ίδια κεφάλαια.','They need five profitable years, higher EPS than year one, sales growth, a current ratio of at least 1 and borrowings no greater than equity.')}</p>
  <p>${t('Προσοχή όταν τα δάνεια ξεπερνούν τα ίδια κεφάλαια, η γενική ρευστότητα πέφτει κάτω από 1, τα κέρδη μειώθηκαν τελευταία ή τουλάχιστον δύο φορές, υπήρξαν ζημιές ή το ΧΑ κατατάσσει τη μετοχή στη χαμηλή ρευστότητα. Μετράει επίσης ο μηδενικός διάμεσος τζίρος 10 συνεδριάσεων.','Caution flags include borrowings above equity, a current ratio below 1, a recent EPS decline, two or more declines, losses, a low exchange liquidity class or zero median turnover over ten sessions.')}</p>
  <p>${t('Τα κριτήρια είναι εκπαιδευτικά. Εξαιρούνται οι τράπεζες, οι ασφαλιστικές και οι εταιρείες χωρίς επαρκή συγκρίσιμα στοιχεία.','These are research criteria. Banks, insurers and companies without sufficient comparable data are excluded.')}</p></details>`;
}

function research(s){
  const f=s.annual, end=s.eps[4], prior=s.eps[3];
  const change = s.growth>0?t('αυξήθηκαν','rose'):s.growth<0?t('μειώθηκαν','fell'):t('έμειναν σταθερές','were flat');
  const sales=t('Οι πωλήσεις','Sales')+' '+change+(s.growth?' '+pct(Math.abs(s.growth)):'')+' '+t('το','in')+' '+f.year+'.';
  const trajectory=s.gains.length===4?t('Τα κέρδη ανά μετοχή αυξήθηκαν κάθε χρόνο.','Earnings per share rose every year.'):
    s.cuts.length?t('Τα κέρδη ανά μετοχή μειώθηκαν το ','EPS fell in ')+s.cuts.join(', ')+'.':t('Μία ή περισσότερες χρήσεις έμειναν στάσιμες.','EPS was flat in at least one year.');
  const risks={
    borrowing:t('Τα δάνεια ξεπερνούν τα ίδια κεφάλαια κατά ','Borrowings exceed equity by ')+money(f.borrowings-f.equity)+'.',
    equity:t('Τα ίδια κεφάλαια είναι αρνητικά.','Equity is negative.'),
    current:t('Οι βραχυπρόθεσμες υποχρεώσεις ξεπερνούν το κυκλοφορούν ενεργητικό κατά ','Current liabilities exceed current assets by ')+money(f.currentLiabilities-f.currentAssets)+'.',
    loss:t('Το αποτέλεσμα ανά μετοχή είναι ','Earnings per share are ')+cash(end,5)+'.',
    fall:t('Το κέρδος ανά μετοχή έπεσε από ','EPS fell from ')+cash(prior,5)+t(' σε ',' to ')+cash(end,5)+'.',
    uneven:t('Οι μεταβολές των κερδών κάνουν την τελευταία χρήση λιγότερο αντιπροσωπευτική.','Volatile earnings make the latest year a less reliable baseline.'),
    dry:s.turnover>0?t('Το ΧΑ κατατάσσει τη μετοχή στην κατηγορία χαμηλής ρευστότητας.','The exchange classifies the stock as low liquidity.'):t('Χωρίς συναλλαγές σε ','No trades in ')+s.dry+t(' από τις 10 τελευταίες συνεδριάσεις.',' of the last 10 sessions.')
  };
  const next={
    borrowing:t('Δες πότε λήγουν τα δάνεια και αν οι ταμειακές ροές καλύπτουν τους τόκους.','Check debt maturities and whether cash flow covers interest.'),
    equity:t('Έλεγξε πώς θα καλυφθούν οι ανάγκες χρηματοδότησης.','Check how the funding gap will be covered.'),
    current:t('Σύγκρινε τις εισπράξεις με τις πληρωμές που λήγουν μέσα στο έτος.','Compare expected receipts with payments due within a year.'),
    loss:t('Δες αν βελτιώνεται το καθαρό αποτέλεσμα στην επόμενη έκθεση.','Check whether net earnings improve in the next report.'),
    fall:t('Έλεγξε αν υποχώρησε το περιθώριο κέρδους ή υπήρχε έκτακτο έσοδο πέρσι.','Check whether margins fell or last year included a one-off gain.'),
    uneven:t('Ξεχώρισε τα επαναλαμβανόμενα κέρδη από τις πωλήσεις περιουσιακών στοιχείων.','Separate recurring earnings from gains on asset sales.'),
    dry:t('Έλεγξε τον όγκο συναλλαγών και τη διαφορά ανάμεσα στις τιμές αγοράς και πώλησης.','Check traded volume and the gap between bid and ask prices.')
  };
  const drivers={
    'Technology':t('Δες πόσες πωλήσεις προέρχονται από ανανεώσεις συμβολαίων.','Look for contract renewals behind the increase.'),
    'Food Beverage & Tobacco':t('Σύγκρινε τον όγκο πωλήσεων με το κόστος πρώτων υλών.','Compare sales volume with raw material costs.'),
    'Travel & Leisure':t('Δες αν αυξήθηκαν οι κρατήσεις και τι κόστισαν τα καύσιμα.','Check booking growth and fuel costs.'),
    'Construction & Materials':t('Πόσα από τα έργα που έχει αναλάβει μπορούν να γίνουν έσοδα την επόμενη χρονιά;','How much of the order book could turn into revenue next year?'),
    'Utilities':t('Σύγκρινε την παραγωγή με τις τιμές διάθεσης και το κόστος ενέργειας.','Compare output, selling prices and energy costs.'),
    'Real Estate':t('Έλεγξε αν αυξήθηκαν τα ενοίκια και η πληρότητα των ακινήτων.','Check whether occupancy and rental income grew.'),
    'Industrial Goods & Services':t('Δες αν η αύξηση προήλθε από περισσότερες παραγγελίες ή από υψηλότερες τιμές.','Separate higher order volumes from price increases.'),
    'Retail':t('Έλεγξε αν η ανάπτυξη συνεχίζεται χωρίς μεγαλύτερες εκπτώσεις ή αύξηση αποθεμάτων.','Check whether growth can continue without deeper discounts or more inventory.')
  };
  const driver=drivers[sector(s)]||t('Σύγκρινε όγκους πωλήσεων και τιμές για να δεις αν η αύξηση μπορεί να συνεχιστεί.','Compare volumes and pricing to test whether the growth can continue.');
  const flag=s.flags[0];
  const fallback=s.growth<0?t('Οι χαμηλότερες πωλήσεις πιέζουν τα κέρδη αν τα έξοδα μείνουν ίδια.','Lower sales can squeeze margins if expenses stay flat.'):
    s.payout>100?t('Το μέρισμα ξεπέρασε τα κέρδη της χρήσης. Έλεγξε πώς χρηματοδοτήθηκε.','The dividend exceeded annual earnings. Check how it was funded.'):
    s.growth>0&&end>0&&prior>0&&s.growth>(end/prior-1)*100?
    t('Οι πωλήσεις αυξήθηκαν ταχύτερα από τα κέρδη ανά μετοχή. Έλεγξε το κόστος και τον αριθμό μετοχών.','Sales grew faster than EPS. Check costs and the number of shares.'):
    t('Αν καθυστερήσουν οι εισπράξεις, η κάλυψη των βραχυπρόθεσμων υποχρεώσεων μπορεί να μειωθεί. Σήμερα ο δείκτης είναι ','Slow collections can reduce short-term coverage. The latest current ratio is ')+ratio(s.current)+'.';
  return {why:trajectory+' '+sales, risk:risks[flag]||fallback,
    watch:next[flag]||(s.groups.includes('smaller')?
      t('Σύγκρινε το περιθώριο κέρδους με το περσινό.','Compare the profit margin with last year’s.'):driver),
    driver:s.groups.includes('smaller')?driver:''};
}
const line=(label,value)=>`<div><dt>${label}</dt><dd>${value}</dd></div>`;
function chart(s){
  const max=Math.max(0,...s.eps),min=Math.min(0,...s.eps),range=max-min||1;
  const zero=Math.abs(min)/range*100;
  return `<figure class="xa-chart"><figcaption>${t('Κέρδη ανά μετοχή','Earnings per share')} (€)</figcaption><div class="xa-bars" style="--zero:${zero}%">
    ${s.years.map((y,i)=>`<div><b>${fmt(s.eps[i],4)}</b>
    <div class="xa-axis"><i class="${s.eps[i]<0?'negative':s.cuts.includes(y)?'down':''}" style="bottom:${Math.min(zero,zero+s.eps[i]/range*100)}%;height:${Math.abs(s.eps[i])/range*100}%"></i></div>
    <span>${y}</span></div>`).join('')}</div></figure>`;
}
function profile(s,task){
  const f=s.annual,analysis=research(s),chosen=decisions[s.isin];
  const liquidity={low:t('Χαμηλή','Low'),medium:t('Μεσαία','Medium'),high:t('Υψηλή','High')};
  const comment=s.comments[el()?'el':'en'];
  const prev=task?'exercise':['saved','compare'].includes(returnTo?.from)?returnTo.from:'';
  const link=back(prev?'#screener/'+prev:'#screener',task?t('Άσκηση','Exercise'):prev==='saved'?t('Λίστα','Watchlist'):prev?t('Σύγκριση','Compare'):undefined);
  const cashUrl=exchange+'cash-distribution?query='+encodeURIComponent(s.ticker);
  const n=notes[s.isin]||'';
  return `${link}
    <div class="xa-company">${logo(s)}<div><h1 tabindex="-1">${company(s)}</h1>
      <small>${ticker(s)} <span>${industry(sector(s))}</span></small></div>${action(s,'save')}${action(s,'compare')}</div>
    <div class="xa-quote">${cash(s.price,4)} <small>${t('Κλείσιμο','Close')} ${date(data.asOf)}</small></div>
    ${s.delayed?'<p class="xa-alert">'+t('Τελευταία διαθέσιμη έκθεση','Last available filing')+' '+f.year+'</p>':''}
    ${chart(s)}
    <p class="xa-insight">${analysis.why} ${analysis.driver}</p>
    ${comment?`<blockquote><strong>${t('Ανέστης','Anestis')}</strong> ${esc(comment)}</blockquote>`:''}
    <details><summary>${t('Οικονομικά στοιχεία','Financials')}</summary>
      <dl>${line(t('Κεφαλαιοποίηση','Market cap'),money(s.capitalisation))}
      ${line(t('Διάμεσος τζίρος 10 συνεδριάσεων','Median turnover, 10 sessions'),cash(s.turnover,0))}
      ${liquidity[s.liquidity]?line(t('Εμπορευσιμότητα ΧΑ','Exchange liquidity class'),liquidity[s.liquidity]):''}
      ${line(t('Πωλήσεις','Sales')+' '+f.year,money(f.revenue[1]))}
      ${line(t('Δάνεια','Borrowings')+' '+f.year,money(f.borrowings))}
      ${line(t('Ίδια κεφάλαια','Equity')+' '+f.year,money(f.equity))}
      ${line(t('Δάνεια / ίδια κεφάλαια','Borrowings / equity'),ratio(s.leverage))}
      ${line(t('Γενική ρευστότητα','Current ratio'),ratio(s.current))}</dl>
      ${s.issues>1?'<p>'+t('Η κεφαλαιοποίηση περιλαμβάνει όλες τις κατηγορίες μετοχών. Τα υπόλοιπα στοιχεία συναλλαγών αφορούν τη μεγαλύτερη σε πλήθος μετοχών.','Market cap includes all share classes. Trading data covers the largest class by share count.')+'</p>':''}
      <p>${t('Κυκλοφορούν ενεργητικό','Current assets')} ${money(f.currentAssets)}. ${t('Βραχυπρόθεσμες υποχρεώσεις','Current liabilities')} ${money(f.currentLiabilities)}.</p>
    </details>
    <details><summary>${t('Μερίσματα και διανομή κερδών','Dividend history and payout')}</summary>
      ${data.dividendDate<data.asOf?'<p class="xa-alert">'+t('Μερίσματα έως ','Distributions as of ')+date(data.dividendDate)+'</p>':''}
      <dl>${line(t('Ποσοστό διανομής','Payout ratio')+' '+f.year,pct(s.payout))}</dl>
      <p>${s.payout!=null?cash(s.dps,5)+' / '+cash(s.eps[4],5)+' '+t('ανά μετοχή για την ίδια χρήση.','per share for the same financial year.'):t('Χρειάζονται θετικά κέρδη και δημοσιευμένο τακτικό μέρισμα για την ίδια χρήση.','Requires positive earnings and a reported ordinary dividend for the same financial year.')}</p>
      <dl>${s.years.map((y,i)=>line(y,cash(s.dividends[i],5))).join('')}</dl>
      <p>${t('Μικτά τακτικά μερίσματα ανά μετοχή με βάση το έτος αποκοπής. Η παύλα σημαίνει ότι λείπουν στοιχεία.','Gross ordinary dividends per share by ex-date year. A dash means unavailable.')}</p>
      ${s.hasCash?`<a class="xa-text-link" href="#dividends/${s.ticker}">${t('Όλες οι πληρωμές','All distributions')} →</a>`:''}
    </details>
    <details><summary>${t('Κίνδυνοι και επόμενος έλεγχος','Risks and what to check next')}</summary>
      <p>${analysis.risk}</p>${s.flags.length>1?`<p>${s.flags.slice(1).map(key=>flagNames()[key]).join(', ')}.</p>`:''}
      <p>${analysis.watch}</p></details>
    <details ${task?'open':''} class="xa-note"><summary>${t('Οι σημειώσεις μου','My notes')}</summary>
      <label for="xa-note">${t('Τι αξίζει να ψάξεις περισσότερο;','What deserves more research?')}</label>
      <textarea id="xa-note" maxlength="3000" rows="3" autocomplete="off">${esc(n)}</textarea>
      <small id="xa-private">${t('Μόνο σε αυτό το πρόγραμμα περιήγησης.','Only in this browser.')}</small>
    </details>
    ${task?`<div class="xa-choose"><button data-choice="keep" aria-pressed="${chosen==='keep'}">${t('Στην τελική λίστα','Shortlist')}</button>
      <button data-choice="pass" aria-pressed="${chosen==='pass'}">${t('Προσπερνώ','Pass')}</button>
      ${chosen?`<button data-choice="remove">${t('Αναίρεση','Undo')}</button>`:''}</div>`:''}
    <details class="xa-sources"><summary>${t('Πηγές','Sources')}</summary>
      <p>${esc(s.name)} (${esc(s.ticker)})</p>
      ${Object.entries(f.reports).reverse().map(([y,url])=>source(url,t('Ετήσια έκθεση','Annual report')+' '+y+' (iXBRL)')).join('')}
      ${source(exchange+'instruments/stocks/'+s.ticker,t('Τιμή και κεφαλαιοποίηση','Price and market cap'))}
      ${source('https://athens.euronext.com/sites/default/files/json_data_files/stocks_details_en.json',t('Στοιχεία μετοχών ΧΑ','Exchange stock data'))}
      ${source(s.issuer,t('Εκδότης','Issuer'))}${source(cashUrl,t('Διανομές ΧΑ','Cash distributions'))}
      <p>${t('Δελτία συναλλαγών','Trading bulletins')}</p><div class="xa-bulletins">${data.quotes[s.market].map(url=>{const d=url.split('/').at(-2);return source(url,d.slice(6)+'/'+d.slice(4,6)+'/'+d.slice(0,4))}).join('')}</div>
    </details>${footer()}`;
}
function comparison(){
  const set=available(compare);
  const tr=(k,fn)=>`<tr><th scope="row">${k}</th>${set.map(s=>`<td>${fn(s)}</td>`).join('')}</tr>`;
  const years=[...new Set(set.flatMap(s=>s.years))].sort().reverse();
  return back()+`<h1 tabindex="-1">${t('Σύγκριση','Compare')} ${set.length}/3</h1>
    ${set.length?`<div class="xa-table" style="--stocks:${set.length}" tabindex="0"><table><thead><tr><td></td>${set.map(s=>`<th scope="col"><a data-stock href="#screener/${s.ticker}">${logo(s)}${ticker(s)}</a>
    <button data-compare="${s.ticker}" aria-label="${t('Αφαίρεση','Remove')} ${company(s)}">×</button></th>`).join('')}</tr></thead><tbody>
    ${tr(t('Χρήση','FY'),s=>s.annual.year)}
    ${tr(t('Τιμή','Price'),s=>cash(s.price,4))}
    ${tr(t('Κεφαλαιοποίηση','Market cap'),s=>money(s.capitalisation))}
    ${tr(t('Διάμεσος τζίρος 10 ημ.','Median turnover, 10 sessions'),s=>cash(s.turnover,0))}
    ${tr(t('Γενική ρευστότητα','Current ratio'),s=>ratio(s.current))}
    ${tr(t('Δάνεια / ίδια','Borrowings / equity'),s=>ratio(s.leverage))}
    ${tr(t('Διανομή κερδών','Payout ratio'),s=>pct(s.payout))}
    ${years.map(y=>tr('EPS '+y,s=>cash(s.annual.eps[y],4))).join('')}
    ${years.map(y=>tr(t('Μέρισμα ','Dividend ')+y,s=>cash(s.dividends[s.years.indexOf(y)],4))).join('')}
    </tbody></table></div>`:''}
    ${set.length<3?`<label class="xa-add">${t('Πρόσθεσε μετοχή','Add a stock')}<select id="xa-add"><option value="">${t('Διάλεξε εταιρεία','Select a company')}</option>${sortNames(Object.values(stocks)).filter(s=>!compare.includes(s.isin)).map(s=>`<option value="${s.ticker}">${company(s)}</option>`).join('')}</select></label>`:''}
    ${footer()}`;
}
function exercise(){
  const done=available(Object.keys(decisions));
  const shortlist=done.filter(s=>decisions[s.isin]==='keep');
  const availableRows=sortNames(Object.values(stocks).filter(s=>!decisions[s.isin]));
  return back()+`<h1 tabindex="-1">${t('Η δική σου δεκάδα','Your ten companies')}</h1>
    <p>${t('Ενότητα 4, Μάθημα 1. Διάλεξε δέκα εταιρείες. Σημείωσε τι θα έλεγχνες και αποφάσισε ποιες θα κρατήσεις για έρευνα.','Module 4, Lesson 1. Research ten companies. Note what you would check and shortlist the ones you want to study further.')}</p>
    <div class="xa-progress"><progress value="${done.length}" max="10"></progress> ${done.length}/10</div>
    ${shortlist.length||done.length===10?`<h2>${t('Η τελική σου λίστα','Your shortlist')}</h2>${shortlist.map(s=>row(s,'exercise')).join('')||t('Δεν κράτησες καμία εταιρεία.','You did not shortlist any companies.')}`:''}
    ${done.length>shortlist.length?`<details><summary>${t('Όσες προσπέρασες','Passed over')}</summary>${done.filter(s=>!shortlist.includes(s)).map(s=>row(s,'exercise')).join('')}</details>`:''}
    ${done.length?`<button class="xa-all" data-reset>${t('Επανάληψη άσκησης','Restart exercise')}</button>`:''}
    ${done.length<10?`<h2>${t('Διάλεξε εταιρεία','Choose a company')}</h2>${availableRows.map(s=>row(s,'exercise')).join('')}`:''}`;
}

function render(){
  const [part,taskTicker]=route();
  const open=app.dataset.hash===location.hash?
    Array.from(app.querySelectorAll('details:not([data-group])'),d=>d.open):[];
  app.dataset.hash=location.hash;
  const task=part==='exercise'&&taskTicker;
  const s=stocks[task||part];
  const main=!s&&!['saved','exercise','compare'].includes(part);
  heading.hidden=!main;
  let content;
  if(s) content=profile(s,task);
  else if(part==='compare') content=comparison();
  else if(part==='exercise') content=exercise();
  else if(part==='saved') content=back()+`<h1 tabindex="-1">${t('Η λίστα μου','Watchlist')}</h1>
    ${available(saved).map(s=>row(s)).join('')||`<p class="xa-empty">${t('Πάτησε το εικονίδιο σελιδοδείκτη σε μια μετοχή για να τη βρεις εδώ.','Use the bookmark on a stock to save it here.')}</p>`}
    <a class="xa-text-link" href="#screener/compare">${t('Σύγκριση','Compare')} →</a>
    <details><summary>${t('Προσωπικά δεδομένα','Personal data')}</summary>
    <p>${t('Η λίστα, οι σημειώσεις και η άσκηση μένουν σε αυτό το προφίλ περιήγησης.','The watchlist, notes and exercise stay in this browser profile.')}</p>
    <button class="xa-all" data-erase>${t('Διαγραφή των δεδομένων μου','Clear my screener data')}</button></details>`;
  else content=directory();
  app.innerHTML=`<p id="xa-storage" class="xa-alert" ${local?'hidden':''}>${t('Η αποθήκευση δεν είναι διαθέσιμη. Κράτησε αντίγραφο πριν φύγεις.','Storage unavailable. Copy your notes before leaving.')}</p>
    ${Date.now()-Date.parse(data.updated)>48*3600000||Date.now()-Date.parse(data.asOf)>5*86400000?'<p class="xa-alert">'+t('Τα στοιχεία μπορεί να έχουν αλλάξει.','This snapshot may be out of date.')+'</p>':''}
    ${content}<div id="xa-feedback" role="status"></div>`;
  if(main){
    list();
    $('query').oninput=e=>{query=e.target.value;list();};
    $('filter').onclick=()=>{$('options').hidden=!$('options').hidden;$('filter').setAttribute('aria-expanded',!$('options').hidden);};
    $('sector').onchange=e=>{sectorFilter=e.target.value;list();};
    $('rule').onchange=e=>{filter=e.target.value;list();};
  }
  if(open.length)app.querySelectorAll('details:not([data-group])').forEach((d,i)=>{d.open=!!open[i];});
  if($('add'))$('add').onchange=e=>{if(e.target.value)toggle(e.target.value,'compare');};
  if($('note'))$('note').oninput=e=>{
    if(e.target.value)notes[s.isin]=e.target.value;
    else delete notes[s.isin];
    persist();
    if(local)$('private').textContent=t('Αποθηκεύτηκε σε αυτό το πρόγραμμα περιήγησης.','Saved in this browser.');
  };
  if (returnTo && location.hash===returnTo.hash){
    window.scrollTo({top:returnTo.y,behavior:'instant'});
    returnTo=null;
  }
}

function toggle(symbol,kind){
  const s=stocks[symbol], isSave=kind==='save';
  const items=isSave?saved:compare, i=items.indexOf(s.isin);
  clearTimeout(feedbackTimeout);
  if (i===-1&&!isSave&&compare.length>=3){
    $('feedback').innerHTML=`<a href="#screener/compare">${t('Έχεις ήδη 3 μετοχές. Άλλαξε τη σύγκριση','Three stocks selected. Edit comparison')} →</a>`;
    return;
  }
  if(i===-1)items.push(s.isin);else items.splice(i,1);
  persist();
  if(['compare','saved'].includes(route()[0]))return render();
  for(const b of app.querySelectorAll('[data-'+kind+'="'+symbol+'"]')){
    const focus=document.activeElement===b, parent=b.parentNode;
    b.outerHTML=action(s,kind);
    if(focus)parent.querySelector('[data-'+kind+']').focus({preventScroll:true});
  }
  if($('saved'))$('saved').textContent=available(saved).length||'';
  if($('compared'))$('compared').textContent=compare.length?compare.length+'/3':'';
  $('feedback').innerHTML=isSave?`<a href="#screener/saved">${t('Η λίστα μου','Watchlist')} (${available(saved).length}) →</a>`:
    `<a href="#screener/compare">${t('Σύγκριση','Compare')} ${compare.length}/3 →</a>`;
  const message=$('feedback');
  feedbackTimeout=setTimeout(()=>{if(!message.matches(':focus-within,:hover'))message.replaceChildren();},3300);
}

app.addEventListener('click',event=>{
  const node=event.target.closest('button,a');
  if(!node)return;
  const d=node.dataset;
  if('stock'in d) returnTo={y:window.scrollY,hash:location.hash,from:route()[0]};
  if(d.save||d.compare)toggle(d.save||d.compare,d.save?'save':'compare');
  if('clear'in d){query=sectorFilter=expanded='';filter='all';render();$('query').focus();}
  if('all'in d){expanded='all';list();$('list').querySelector('button').focus();window.scrollTo({top:0,behavior:'instant'});}
  if('choice'in d){
    const id=stocks[route()[1]].isin;
    if(!decisions[id]&&count()>=10){
      $('feedback').textContent=t('Έχεις ήδη εξετάσει 10 εταιρείες.','You have already reviewed ten companies.');return;
    }
    if(d.choice==='remove')delete decisions[id];else decisions[id]=d.choice;
    persist();returnTo=null;location.hash='#screener/exercise';
  }
  if('reset'in d&&confirm(t('Νέα άσκηση; Οι σημειώσεις σου θα μείνουν.','Start again? Your notes will be kept.'))){decisions={};persist();render();}
  if('erase'in d&&confirm(t('Διαγραφή λίστας, σημειώσεων και άσκησης από αυτή τη συσκευή;','Delete your watchlist, notes and exercise on this device?'))){
    saved=[];compare=[];notes={};decisions={};persist();render();
  }
  if('retry'in d) showScreener();
});

export async function showScreener(){
  if(refreshing)return;
  if(data && Date.now()-loaded<900000)return render();
  refreshing=true;
  app.setAttribute('aria-busy','true');
  try{
    const json=async path=>{
      const r=await fetch(new URL(path,import.meta.url),{cache:'no-cache'});
      if(!r.ok)throw Error(path);
      return r.json();
    };
    const [snapshot,distributions,edits]=await Promise.all([
      json('screener.json'),json('dividends.json'),json('screener-settings.json')]);
    data=snapshot;
    data.dividendDate=distributions.asOf;
    stocks=Object.create(null);
    for(const raw of Object.values(data.stocks)){
      if(!/^[A-Z0-9]+$/.test(raw.ticker))continue;
      const settings=edits[raw.isin]||{};
      if(settings.hidden)continue;
      const stockDiv=distributions.stocks.find(s=>s.isin===raw.isin);
      const s=screen(raw,data.medianCap,stockDiv,data.asOf);
      s.hasCash=!!stockDiv;
      if(Array.isArray(settings.exclude))s.groups=s.groups.filter(k=>!settings.exclude.includes(k));
      s.comments=settings;
      stocks[s.ticker]=s;
    }
    if(!Object.keys(snapshot.stocks).length)throw Error('empty');
    compare=available(compare).map(s=>s.isin);
    decisions=Object.fromEntries(available(Object.keys(decisions)).slice(0,10).map(s=>[s.isin,decisions[s.isin]]));
    loaded=Date.now();
    if(!app.parentElement.hidden)render();
  }catch(error){
    data=null;
    app.innerHTML=`<p class="xa-empty" role="alert">${t('Δεν φορτώθηκαν τα στοιχεία.','Data unavailable.')} <button data-retry>${t('Δοκίμασε ξανά','Retry')}</button></p>`;
  }finally{refreshing=false;app.setAttribute('aria-busy','false');}
}
