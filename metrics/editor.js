import {screen} from '../assets/screener-math.js';
import {names} from '../assets/athens-names.js';

const $=id=>document.getElementById(id);
const fields=[...document.querySelectorAll('fieldset input')];
const pages=location.pathname.startsWith('/metrics/');
const repo='https://api.github.com/repos/showmethemoneygr/showmethemoneygr';
const file=repo+'/contents/assets/screener-settings.json';
const status=text=>{$('status').textContent=text;};
let key='',sha='',stocks,settings;
if(pages)$('key-label').textContent='GitHub fine-grained token για το showmethemoneygr (Contents: Read and write)';
if(window.top!==window.self || (location.protocol!=='https:'&&!['localhost','127.0.0.1'].includes(location.hostname))){
  $('login').hidden=true;
  status('Άνοιξε τη σελίδα σε ασφαλή σύνδεση.');
}
async function request(url,body){
  const response=await fetch(url,{method:body?'PUT':'GET',redirect:'error',cache:'no-store',
    headers:{Authorization:'Bearer '+key,...(body?{'Content-Type':'application/json'}:{})},
    body:body?JSON.stringify(body):undefined});
  if(!response.ok)throw Error(String(response.status));
  return response.json();
}
function load(reset=false){
  const s=stocks[$('stock').value], cfg=reset?{}:settings[s.isin]||{};
  $('hide').checked=!!cfg.hidden;
  for(const field of fields)field.checked=!cfg.exclude?.includes(field.value);
  for(const lang of ['el','en'])$(lang).value=cfg[lang]||'';
  const labels=fields.filter(f=>s.groups.includes(f.value)).map(f=>f.parentElement.textContent.trim());
  $('matches').textContent=labels.length?labels.join(', '):'Εμφανίζεται μόνο στην πλήρη λίστα.';
  status('');
}
function exit(){
  key=sha='';
  $('key').value='';
  $('edit').hidden=$('exit').hidden=true;
  $('login').hidden=false;
  $('stock').replaceChildren();
  status('');
}
$('exit').onclick=exit;
window.addEventListener('pagehide',exit);
$('stock').onchange=()=>load();
$('reset').onclick=()=>load(true);
$('login').onsubmit=async e=>{
  e.preventDefault();
  key=$('key').value.trim();
  $('key').value='';
  const button=$('login').querySelector('button');
  button.disabled=true;
  status('Σύνδεση…');
  try{
    if(pages){
      const info=await request(repo);
      if(!info.permissions?.push)throw Error('403');
      const data=await request(file+'?ref=main');
      sha=data.sha;
      settings=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(data.content),c=>c.charCodeAt(0))));
    }else settings=await request('./screener');
    const data=await (await fetch('../assets/screener.json',{cache:'no-cache'})).json();
    stocks=Object.create(null);
    for(const s of Object.values(data.stocks)){
      stocks[s.ticker]=screen(s,data.medianCap,null,data.asOf);
      $('stock').add(new Option(s.ticker+'   '+(names[s.ticker]||s.name),s.ticker));
    }
    load();
    $('edit').hidden=$('exit').hidden=false;
    $('login').hidden=true;
  }catch{
    exit();
    status('Η σύνδεση απέτυχε. Έλεγξε το κλειδί και τα δικαιώματα πρόσβασης.');
  }finally{button.disabled=false;}
};
$('edit').onsubmit=async e=>{
  e.preventDefault();
  if(!key)return;
  const isin=stocks[$('stock').value].isin;
  const value={el:$('el').value.trim(),en:$('en').value.trim(),hidden:$('hide').checked,
    exclude:fields.filter(f=>!f.checked).map(f=>f.value)};
  const controls=[...$('edit').elements];
  controls.forEach(c=>c.disabled=true);
  status('Δημοσίευση…');
  try{
    if(pages){
      const next={...settings,[isin]:value};
      if(!value.el&&!value.en&&!value.exclude.length&&!value.hidden)delete next[isin];
      const bytes=new TextEncoder().encode(JSON.stringify(next,null,2)+'\n');
      const content=btoa(Array.from(bytes,n=>String.fromCharCode(n)).join(''));
      const author={name:'ShowMeTheMoney',email:'showmethemoneygr@users.noreply.github.com'};
      const result=await request(file,{message:'Update stock screener settings',content,sha,branch:'main',author,committer:author});
      sha=result.content.sha;
      settings=next;
    }else settings=await request('./screener',{isin,...value});
    status(pages?'Αποθηκεύτηκε. Η σελίδα θα ενημερωθεί σε λίγα λεπτά.':'Δημοσιεύτηκε.');
  }catch(err){
    status(err.message==='409'?'Άλλαξαν οι ρυθμίσεις. Συνδέσου ξανά.':'Δεν έγινε δημοσίευση. Έλεγξε τη σύνδεση και τα δικαιώματά σου.');
  }finally{controls.forEach(c=>c.disabled=false);}
};
