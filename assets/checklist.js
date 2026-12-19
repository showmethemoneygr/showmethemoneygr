import {brokers, calculator} from './fees.js?v=check1';
import {topics, checks, assess} from './broker-checks.js';

const byId = id => document.getElementById(id);
const gr = () => document.documentElement.lang === 'el';
const t = (el, en) => gr() ? el : en;
const choices = brokers.filter(([id]) => !['generic','custom'].includes(id));
const store = 'smtm-broker-checks-v1';
const summary = topics.length;
const defaults = () => ({ids:choices.slice(0,2).map(b => b[0]), names:{}, answers:{}, step:0});
const custom = id => id.startsWith('other');
const allowed = [...choices.map(b => b[0]),'other0','other1'];
let state = defaults();
try {
  const saved = JSON.parse(sessionStorage.getItem(store));
  if (saved && Array.isArray(saved.ids) && saved.ids.length === 2 &&
      saved.ids.every((id,i) => allowed.includes(id) && (!custom(id) || id === 'other'+i)) &&
      saved.ids[0] !== saved.ids[1] && saved.names && saved.answers &&
      Number.isInteger(saved.step) && saved.step >= 0 && saved.step <= summary) state = saved;
} catch {}
function save() {
  try { sessionStorage.setItem(store, JSON.stringify(state)); } catch {}
}

// Quotes and amounts are deliberately kept out of session storage and URLs.
const quotes = new Map();
let quoting = null;
const name = id => custom(id) ? state.names[id]?.trim() || ('Broker '+(id==='other0'?'A':'B'))
  : choices.find(b=>b[0]===id)[gr()?1:2];
const answer = id => state.answers[id] || {};
const scores = () => state.ids.map(id => assess(answer(id)));
const money = n => n.toLocaleString(t('el-GR','en-IE'), {style:'currency',currency:'EUR'});
const title = step => step === summary ? t('Η σύγκρισή σου','Your comparison') : t(...topics[step].title);
const labels = {
  yes:['Ναι','Yes'], no:['Όχι','No'], unsure:['Δεν ξέρω','Unsure'], empty:['Χωρίς απάντηση','Not answered']
};
function element(tag, cls, content) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (content !== undefined) node.textContent = content;
  return node;
}
function icon(path) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 20 20');
  svg.setAttribute('aria-hidden','true');
  const stroke = document.createElementNS(svg.namespaceURI,'path');
  stroke.setAttribute('d',path);
  svg.append(stroke);
  return svg;
}
function action(cls, text, run) {
  const b = element('button',cls,text);
  b.type = 'button';
  b.addEventListener('click',run);
  return b;
}
function go(step) {
  state.step = step;
  save();
  render();
  const panel = byId('topic-content');
  byId('topic-heading').focus({preventScroll:true});
  document.querySelector('.comparison').scrollIntoView({block:'start'});
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    panel.animate([{opacity:.4,transform:'translateY(6px)'},{opacity:1,transform:'none'}],
      {duration:230,easing:'ease-out'});
  }
}
function renderNavigation() {
  const list = byId('topics'), picker = byId('topic-picker');
  list.replaceChildren();
  picker.replaceChildren();
  picker.setAttribute('aria-label',t('Ενότητα ελέγχου','Checklist section'));
  for (let i=0; i<=summary; i++) {
    const b = action('topic-link','',()=>go(i));
    b.append(element('span','topic-n', i===summary ? '→' : i+1), element('span','',title(i)));
    if (state.step===i) b.setAttribute('aria-current','step');
    list.append(b);
    picker.add(new Option((i===summary?'':(i+1)+' / '+summary+'   ')+title(i),i));
  }
  picker.value = state.step;
}
function updateProgress() {
  const totals = scores();
  const done = totals[0].answered + totals[1].answered;
  const max = checks.length*2;
  const progress = byId('check-progress');
  progress.max = max;
  progress.value = done;
  const count = done+' / '+max+t(' απαντήσεις',' answered');
  progress.setAttribute('aria-label',count);
  byId('check-count').textContent = count;
  topics.forEach(({items},i)=>{
    const complete = items.every(([key])=>state.ids.every(id=>answer(id)[key]));
    const link = byId('topics').children[i];
    if (complete !== link.classList.contains('complete')) {
      link.classList.toggle('complete',complete);
      link.firstChild.replaceChildren(complete ? icon('M3 10l4 4L17 4') : String(i+1));
      byId('topic-picker').options[i].textContent = (complete ? '✓ ' : '')+(i+1)+' / '+summary+'   '+title(i);
    }
  });
}
function renderChoices() {
  const row = byId('choices');
  row.replaceChildren();
  state.ids.forEach((id,i) => {
    const box = element('div','broker-choice');
    const label = 'Broker '+(i?'B':'A');
    const select = element('select');
    select.id = 'choice-'+i;
    const caption = element('label','',label);
    caption.htmlFor = select.id;
    for (const [key,el,en] of choices) {
      const option = new Option(t(el,en),key);
      option.disabled = state.ids[1-i] === key;
      select.add(option);
    }
    select.add(new Option(t('Άλλος broker','Other broker'),'other'+i));
    select.value = id;
    select.onchange = () => {
      state.ids[i] = select.value;
      save();
      render();
      byId('choice-'+i).focus({preventScroll:true});
    };
    box.append(caption,select);
    if (custom(id)) {
      const input = element('input');
      input.placeholder = t('Όνομα broker','Broker name');
      input.maxLength = 40;
      input.setAttribute('aria-label',label+t(' όνομα',' name'));
      input.value = state.names[id] || '';
      input.onchange = () => {
        if (state.names[id] && (Object.keys(answer(id)).length || quotes.has(id))) {
          if (!confirm(t('Νέος broker; Η αλλαγή ονόματος θα διαγράψει τις προηγούμενες απαντήσεις και το κόστος του.', 'Changing this broker’s name clears its previous answers and fee estimate. Continue?'))) {
            input.value = state.names[id];
            return;
          }
          delete state.answers[id];
          quotes.delete(id);
          updateProgress();
        }
        state.names[id] = input.value;
        save();
        renderTopic();
      };
      box.append(input);
    }
    row.append(box);
  });
}
function question([key,el,en]) {
  const field = element('fieldset','check-question');
  field.append(element('legend','',t(el,en)));
  const pair = element('div','two-brokers');
  state.ids.forEach(id => {
    const group = element('div','check-answer');
    group.setAttribute('role','group');
    group.setAttribute('aria-label',name(id));
    group.append(element('span','answer-name',name(id)));
    for (const value of ['yes','no','unsure']) {
      const option = action(value,t(...labels[value]),()=>{
        const answers = state.answers[id] ??= {};
        if (answers[key]===value) delete answers[key];
        else answers[key]=value;
        for (const btn of group.querySelectorAll('button')) {
          btn.setAttribute('aria-pressed',btn.className===answers[key]);
        }
        updateProgress();
        save();
      });
      option.setAttribute('aria-pressed',answer(id)[key]===value);
      group.append(option);
    }
    pair.append(group);
  });
  field.append(pair);
  return field;
}
function feeLine(id) {
  const line = element('div','quote');
  line.append(element('strong','',name(id)));
  const quote = quotes.get(id);
  if (quote) {
    const {amount, sellAmount=amount} = quote.inputs;
    line.append(element('span','fee-amount',money(quote.fees)),
      element('small','',money(amount)+' → '+money(sellAmount)));
  }
  const button = action('quote-button',quote?t('Αλλαγή','Edit estimate'):t('Υπολογισμός','Calculate fees'),()=>{
    quoting = id;
    calculator.load(custom(id)?'custom':id,quote);
    location.hash = 'calculator';
  });
  button.setAttribute('aria-label',button.textContent+' / '+name(id));
  line.append(button);
  return line;
}
function showFees(container) {
  const pair = element('div','two-brokers quotes');
  const [a,b] = state.ids.map(id=>quotes.get(id)?.inputs);
  pair.append(...state.ids.map(feeLine));
  container.append(pair);
  if (a && b && (a.amount!==b.amount || (a.sellAmount??a.amount)!==(b.sellAmount??b.amount))) {
    container.append(element('p','warning',t('Τα ποσά διαφέρουν. Βάλε την ίδια αγορά και πώληση και στους δύο για δίκαιη σύγκριση.',
      'The amounts differ. Use the same buy and sale values to compare fees fairly.')));
  }
}
function showReport(container) {
  container.append(element('p','check-tip',t('Κάθε «Ναι» μετράει για έναν βαθμό.', 'Each “Yes” counts as one point.')));
  const pair = element('div','two-brokers report');
  const results = scores();
  results.forEach(({confirmed,answered,important},i)=>{
    const column = element('div');
    column.append(element('strong','',name(state.ids[i])),
      element('div','score',confirmed+' / '+checks.length),
      element('p','',t('επιβεβαιωμένα','confirmed')),
      element('p','',t('Χωρίς απάντηση ','Unanswered ')+(checks.length-answered)));
    if (important.length) {
      const item = important[0];
      const step = topics.findIndex(topic=>topic.items.includes(item));
      const first = action('priority-link',title(step)+' →',()=>go(step));
      column.append(element('h3','warning',t('Πρώτα έλεγξε','Check first')),
        element('p','important',t(item[3],item[4])), first);
    } else {
      column.append(element('p','important',t('Έχεις ελέγξει τα βασικά για την ασφάλεια των χρημάτων σου.',
        'You’ve covered the key safety checks.')));
    }
    pair.append(column);
  });
  container.append(pair);
  if (state.ids.some(id=>quotes.has(id))) {
    container.append(element('h3','report-sub',title(3)));
    showFees(container);
  }
  const details = element('details','answer-list');
  const list = element('div');
  details.append(element('summary','',t('Όλες οι απαντήσεις','All answers')),list);
  topics.forEach((topic,i) => {
    const edit = action('edit-topic',title(i),()=>go(i));
    edit.append(icon('M4 16L16 4M5 4H16V15'));
    edit.setAttribute('aria-label',t('Επεξεργασία ','Edit ')+title(i));
    list.append(edit);
    for (const [key,el,en,helpEl,helpEn] of topic.items) {
      const row = element('div','report-row');
      const prompt = element('span','',t(el,en));
      if (results.some(score=>score.important.some(item=>item[0]===key))) {
        prompt.prepend(element('strong','warning',t('Έλεγξε πριν καταθέσεις','Check before depositing')));
      }
      row.append(prompt);
      const answers = state.ids.map(id=>answer(id)[key] || 'empty');
      for (const [j,value] of answers.entries()) {
        const cell = element('div','result-'+value);
        cell.append(element('small','',name(state.ids[j])), t(...labels[value]));
        row.append(cell);
      }
      if (answers.some(a=>a!=='yes')) row.append(element('small','guidance',t(helpEl,helpEn)));
      list.append(row);
    }
  });
  container.append(details,element('p','hint',t('Το σκορ βασίζεται στις απαντήσεις σου και δεν αποτελεί σύσταση.', 'Scores reflect your answers and aren’t recommendations.')));
}
function renderTopic() {
  const content = byId('topic-content');
  const heading = element('h2','',title(state.step));
  heading.id='topic-heading';
  heading.tabIndex=-1;
  content.replaceChildren(heading);
  if (state.step===summary) showReport(content);
  else {
    const topic = topics[state.step];
    content.append(element('p','check-tip',t(...topic.tip)));
    if (state.step===3) showFees(content);
    content.append(...topic.items.map(question));
  }
  byId('back-step').disabled = state.step === 0;
  byId('next-step').textContent = state.step === summary ? t('Εκτύπωση / PDF','Print / PDF')
    : state.step === summary-1 ? t('Δες τη σύγκριση →','See comparison →') : t('Επόμενο →','Next →');
}
function render() {
  renderNavigation();
  renderChoices();
  renderTopic();
  updateProgress();
}

const saveQuote = byId('save-quote').querySelector('button');
function updateQuote() {
  byId('save-quote').hidden = !quoting;
  if (!quoting) return;
  const quote = calculator.read();
  saveQuote.disabled = !quote || quote.broker !== (custom(quoting)?'custom':quoting);
  saveQuote.textContent = saveQuote.disabled ? t('Έλεγξε τα στοιχεία για ','Check the inputs for ')+name(quoting)
    : t('Κράτησε το κόστος για ','Save fees for ')+name(quoting)+' →';
}
saveQuote.onclick = () => {
  if (!quoting || saveQuote.disabled) return;
  quotes.set(quoting,calculator.read());
  location.hash='checklist';
};
byId('trade').addEventListener('input',updateQuote);
byId('trade').addEventListener('change',updateQuote);
byId('trade').addEventListener('reset',()=>setTimeout(updateQuote,0));
byId('match').addEventListener('click',updateQuote);
byId('topic-picker').onchange = e => go(Number(e.target.value));
byId('next-step').onclick = () => state.step===summary ? window.print() : go(state.step+1);
byId('back-step').onclick = () => go(state.step-1);
byId('clear-checks').onclick = () => {
  if (!confirm(t('Να διαγράψω τις απαντήσεις και τις εκτιμήσεις κόστους για όλους τους broker;',
    'Clear answers and fee estimates for every broker?'))) return;
  state=defaults();
  quotes.clear();
  go(0);
};

let closeAfterPrint = false;
window.addEventListener('beforeprint',()=>{
  const details = document.querySelector('.answer-list');
  closeAfterPrint = details && !details.open;
  if (details) details.open = true;
});
window.addEventListener('afterprint',()=>{
  const details = document.querySelector('.answer-list');
  if (closeAfterPrint && details) details.open = false;
});
function showTool() {
  const titles = {
    '#calculator':t('Υπολογιστής προμηθειών ΧΑ','ATHEX Fee Calculator'),
    '#checklist':t('Σύγκριση broker','Broker checklist'),
    '#dividends':t('Μερισματικές Μετοχές ΧΑ','ATHEX dividend stocks'),
    '#screener':t('Φίλτρο Μετοχών ΧΑ','ATHEX stock screener')
  };
  const hash = location.hash.split('/')[0];
  const active = Object.hasOwn(titles,hash) ? hash : '#calculator';
  document.querySelector('.tool-nav').setAttribute('aria-label',t('Εργαλεία','Tools'));
  document.querySelectorAll('.tool-nav a').forEach(link=>{
    byId(link.hash.slice(1)+'-view').hidden = link.hash!==active;
    if (link.hash===active) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  });
  document.title = titles[active]+' | ShowMeTheMoney.gr';
  if (active==='#checklist') { quoting=null; render(); }
  if (active==='#dividends'||active==='#screener') {
    const screen = active==='#screener';
    const app = byId(screen?'screener-app':'dividend-app');
    if (!app.childElementCount) app.textContent = t('Φόρτωση μετοχών…','Loading stocks…');
    const load = screen ? import('./screener.js') : import('./dividends.js');
    load.then(m => screen?m.showScreener():m.showDividends()).catch(() => {
      app.textContent = t('Δεν έγινε η φόρτωση. Ανανέωσε τη σελίδα.', 'Could not load. Refresh this page.');
      app.setAttribute('aria-busy','false');
    });
  }
  updateQuote();
}
window.addEventListener('hashchange',()=>{
  const returning = quoting && location.hash==='#checklist';
  showTool();
  if (returning) {
    byId('topic-heading').focus({preventScroll:true});
    document.querySelector('.comparison').scrollIntoView({block:'start'});
    return;
  }
  window.scrollTo({top:0,behavior:'instant'});
  document.querySelector('.hero-lite > .shell > div:not([hidden]) > h1').focus({preventScroll:true});
});
document.addEventListener('languagechange',showTool);
showTool();
