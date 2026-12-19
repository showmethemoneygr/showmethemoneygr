const form=document.querySelector('form'),input=form.querySelector('[type=password]');
const days=form.querySelector('select'),exit=form.querySelector('[type=button]');
const files=document.getElementById('files'),privateFile=document.getElementById('private'),saved=document.getElementById('saved');
const local=location.pathname!=='/insights/';
const statusLine=document.querySelector('[role=status]'),out=document.querySelector('main');
if(local)document.querySelector('a').hidden=true;
let key='',generation=0,report=null;
function clear(){
 generation++;
 key='';report=null;
 input.value=privateFile.value=saved.value='';
 input.hidden=local;input.required=!local;
 files.hidden=!local;privateFile.required=local;
 exit.hidden=true;out.replaceChildren();statusLine.textContent='';
}
clear();
exit.onclick=()=>{clear();(local?privateFile:input).focus()};
window.addEventListener('pagehide',clear);
async function load(request){
 if(local){
  if(!report){
   const {readReport}=await import('./report-box.js?v=6954309e0852');
   const keyFile=privateFile.files[0],backup=saved.files[0];
   let box;
   if(backup)box=JSON.parse(await backup.text());
   else{
    const response=await fetch('/insights/summary.json',{cache:'no-store',credentials:'omit'});
    if(!response.ok)throw Error(response.status===404?'Collection is inactive. Connect the site collector or choose a saved report.':'Report unavailable. Try a saved report.');
    box=await response.json();
   }
   const summary=await readReport(box,JSON.parse(await keyFile.text())).catch(()=>{throw Error('Check the key and report file.')});
   if(request!==generation)return;
   report=summary;
   privateFile.required=false;privateFile.value=saved.value='';files.hidden=true;
  }
  return report.periods[days.value];
 }
 key=input.value||key;input.value='';
 const response=await fetch('./report?days='+days.value,{headers:{Authorization:'Bearer '+key},cache:'no-store'});
 if(!response.ok)throw Error(response.status===401?'Check your reporting key.':'Report unavailable.');
 return response.json();
}
function add(tag,text){const node=document.createElement(tag);node.textContent=text;out.append(node);return node}
function table(name,headers,rows){
 if(!rows.length)return;
 add('h2',name);
 const t=add('table',''),h=t.createTHead().insertRow();
 for(const text of headers){const th=document.createElement('th');th.textContent=text;h.append(th)}
 const b=t.createTBody();
 for(const values of rows){
  const row=b.insertRow();for(const text of values)row.insertCell().textContent=text;
 }
}
form.onsubmit=async e=>{
 e.preventDefault();
 const request=++generation;
 out.replaceChildren();statusLine.textContent='Loading…';
 try{
  const data=await load(request);
  if(request!==generation)return;
  const {rows,daily,campaigns,orders,webhook}=data;
  input.hidden=true;input.required=false;exit.hidden=false;
  const total=rows.find(r=>r.event==='visit');
  statusLine.textContent='Last '+days.value+' days. '+(local?'Report generated '+new Date(report.created).toLocaleString()+'. ':'')+(webhook?'Paid orders require a signed checkout match.':'Checkout counts clicks only.');
  if(!total)return add('p','No consenting visits in this period.');
  const rate=n=>(100*n/total.visits).toFixed(1)+'%';
  add('strong',total.visits+' visits, '+total.clicks+' checkout visits'+(webhook?', '+orders+' paid orders':''));
  add('p',rate(total.clicks)+' reached a checkout link. '+(webhook?rate(total.paid)+' had a confirmed purchase. ':'')+'Each row counts distinct consenting visit IDs, once per action. Columns show outcomes in the same visit, regardless of order.');
  if(campaigns?.length)table('Campaigns',['Source / medium / campaign / content / term','Visits','Pricing','Checkout','Invite'],
   campaigns.map(r=>[[r.source,r.medium,r.campaign,r.content,r.term].map(x=>x||'–').join(' / '),r.visits,r.pricing,r.clicks,r.discord]));
  function group(name,items){
   table(name,['Action','Visits','Reach','Checkout',...(webhook?['Paid visits']:[])],items.map(r=>[r.event.replaceAll('.',' '),r.visits,rate(r.visits),r.clicks,...(webhook?[r.paid]:[])]));
  }
  const order='top truth agitate alternatives curriculum anestis reviews pricing faq final'.split(' ');
  group('Page reach',order.map(s=>rows.find(r=>r.event==='section.'+s)).filter(Boolean));
  for(const [title,pattern] of Object.entries({'Acquisition and audience':/^(source|device|language|season|page)\./,'Membership':/^(action|plan|link|eligibility|lock)/,'Guided path and calculators':/^(map|module|graph)/,'Film and reading time':/^(film|chapter|watched|seconds)/,'Questions and concerns':/^(faq|concern)/}))group(title,rows.filter(r=>pattern.test(r.event)));
  group('Onboarding and tools',rows.filter(r=>/^(tool|access|discord)\./.test(r.event)));
  table('New visits',['Date (UTC)','Visits'],daily.map(d=>[d.day,d.visits]));
 }catch(err){if(request===generation){exit.onclick();statusLine.textContent=err.message}}
};
