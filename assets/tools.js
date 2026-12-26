import {memberKey,normalize,parsePackage} from './tool-lock.js';

const $=id=>document.getElementById(id);
const t=(el,en)=>document.documentElement.lang==='el'?el:en;
const directory=$('directory'),workbench=$('workbench'),dialog=$('access');
const form=$('access-form'),field=$('member-code'),peek=$('reveal-code');
const dismiss=dialog.querySelector('.gate-dismiss'),submit=form.querySelector('[type=submit]');
const entries=[...document.querySelectorAll('.tool-entry')];
const selected=()=>entries.find(a=>a.hash===location.hash.split('/')[0]);
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let session,prepared,loading,attempt=0,temporary=false;
const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('smtm-tools-access'):null;

// Store a non-exportable CryptoKey using structured cloning. A blocked storage
// request must never prevent someone using the tools in their current tab.
function keyStore(action,value){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('smtm-tools',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('access');
    request.onblocked=request.onerror=()=>reject(Error('Storage unavailable'));
    request.onsuccess=()=>{
      const db=request.result;
      try{
        const tx=db.transaction('access',action==='get'?'readonly':'readwrite');
        const store=tx.objectStore('access');
        const op=action==='set'?store.put(value,'member'):action==='remove'?store.delete('member'):store.get('member');
        tx.oncomplete=()=>resolve(op.result);
        tx.onabort=()=>reject(tx.error);
      }catch(error){reject(error);}
      finally{db.close();}
    };
  });
}

function getPackage(){
  if(!loading)loading=fetch(new URL('tools.pack',import.meta.url),{cache:'no-cache'})
    .then(async response=>{
      if(!response.ok)throw Error('Download failed');
      return parsePackage(new Uint8Array(await response.arrayBuffer()));
    }).catch(error=>{loading=null;throw error;});
  return loading;
}

async function restore(){
  try{
    const saved=await keyStore('get');
    if(!saved)return;
    const archive=await getPackage();
    if(saved.id!==archive.id)return;
    const content=await archive.open(saved.key);
    session={content,modules:new Map()};
  }catch{/* First visit, unavailable storage, changed code or offline. */}
}

function loadModule(name){
  if(!session.modules.has(name)){
    const src=session.content[name+'.js'];
    const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));
    const result=import(url).catch(error=>{
      session.modules.delete(name);
      throw error;
    }).finally(()=>URL.revokeObjectURL(url));
    session.modules.set(name,result);
  }
  return session.modules.get(name);
}

function translate(){
  dismiss.setAttribute('aria-label',t('Κλείσιμο','Close'));
  peek.setAttribute('aria-label',t('Εμφάνιση κωδικού','Show code'));
  if(temporary)$('access-status').textContent=t('Το πρόγραμμα περιήγησης δεν επιτρέπει αποθήκευση. Η πρόσβαση ισχύει σε αυτή την καρτέλα.', 'Storage is blocked. Access is available in this tab only.');
}
function conceal(){
  field.type='password';
  peek.setAttribute('aria-pressed','false');
}
function errorMessage(message,invalid=false){
  $('code-error').textContent=message;
  field.setAttribute('aria-invalid',String(invalid));
}
function pending(busy){
  form.setAttribute('aria-busy',String(busy));
  submit.disabled=busy;
  field.readOnly=busy;
}
function resetDialog(){
  attempt++;
  field.value='';
  conceal();
  pending(false);
  errorMessage('');
  dialog.classList.remove('unlocked');
  dialog.querySelector('.gate-success').hidden=true;
}
function cancel(){
  if(dialog.classList.contains('unlocked'))return;
  const link=selected();
  history.replaceState(history.state,'',location.pathname+location.search);
  dialog.close();
  resetDialog();
  link?.focus({preventScroll:true});
}
dismiss.onclick=cancel;
dialog.oncancel=event=>{event.preventDefault();cancel();};
dialog.onclick=event=>{
  if(event.target!==dialog)return;
  const {top,left,bottom,right}=dialog.getBoundingClientRect();
  if(event.clientX<left||event.clientX>right||event.clientY<top||event.clientY>bottom)cancel();
};
peek.onclick=()=>{
  if(field.type==='password'){
    field.type='text';
    peek.setAttribute('aria-pressed','true');
  }else conceal();
  field.focus();
};
field.oninput=()=>errorMessage('');

async function render(navigate=false,reveal=false){
  translate();
  const link=selected();
  const active=!!link&&!!session;
  $('tools').toggleAttribute('data-member',!!session);
  for(const a of entries){
    if(session)a.removeAttribute('aria-haspopup');
    else a.setAttribute('aria-haspopup','dialog');
  }
  $('member-actions').hidden=!session;
  $('access-status').hidden=!temporary;
  if(!active){
    directory.hidden=false;
    workbench.hidden=true;
    document.title=t('Εργαλεία ΧΑ για προμήθειες, μερίσματα και μετοχές','ATHEX tools for fees, dividends and stock research')+' | ShowMeTheMoney.gr';
    if(link){
      if(!dialog.open){resetDialog();dialog.showModal();}
      return;
    }
    if(dialog.open){dialog.close();resetDialog();}
    if(navigate){
      window.scrollTo({top:0,behavior:'instant'});
      $('directory-title').focus({preventScroll:true});
    }
    return;
  }

  if(dialog.open){dialog.close();resetDialog();}
  try{
    if(!workbench.childElementCount)workbench.innerHTML=session.content['views.html'];
    const module=await loadModule('checklist');
    if(link!==selected())return;
    directory.hidden=true;
    workbench.hidden=false;
    workbench.classList.toggle('reveal',reveal);
    module.openTool(loadModule,navigate);
  }catch{
    workbench.hidden=true;
    directory.hidden=false;
    $('access-status').hidden=false;
    $('access-status').textContent=t('Δεν άνοιξε το εργαλείο. Ανανέωσε τη σελίδα.','The tool could not open. Refresh this page.');
  }
}

form.onsubmit=async event=>{
  event.preventDefault();
  if(submit.disabled||session)return;
  if(!normalize(field.value)){
    errorMessage(t('Συμπλήρωσε τον κωδικό σου.','Enter your code.'),true);
    field.focus();
    return;
  }
  if(!crypto.subtle){
    errorMessage(t('Άνοιξε τον ιστότοπο με ασφαλή σύνδεση HTTPS.','Open the website over HTTPS.'));
    return;
  }
  const ticket=++attempt;
  errorMessage('');
  pending(true);
  try{
    const archive=await getPackage();
    if(ticket!==attempt)return;
    const key=await memberKey(field.value,archive.salt);
    const content=await archive.open(key);
    if(ticket!==attempt)return;
    session={content,modules:new Map()};
    field.value='';
    field.blur();
    dialog.classList.add('unlocked');
    dialog.querySelector('.gate-success').hidden=false;
    const remember=keyStore('set',{id:archive.id,key}).then(()=>channel?.postMessage('remembered')).catch(()=>{temporary=true;});
    const duration=matchMedia('(prefers-reduced-motion: reduce)').matches?0:1370;
    await Promise.all([remember,wait(duration)]);
    if(ticket===attempt)await render(true,true);
  }catch(error){
    if(ticket!==attempt)return;
    pending(false);
    const invalid=error.name==='OperationError';
    errorMessage(invalid?t('Ο κωδικός δεν ταιριάζει. Δοκίμασε ξανά.','That code doesn’t match. Try again.'):
      t('Δεν φορτώθηκαν τα εργαλεία. Δοκίμασε ξανά.','Could not load the tools. Try again.'),invalid);
    field.focus();
    field.select();
  }
};

$('forget-access').onclick=async()=>{
  if(!confirm(t('Να αφαιρέσω την πρόσβαση από αυτό το πρόγραμμα περιήγησης; Οι σημειώσεις σου θα παραμείνουν.',
    'Forget access in this browser? Your notes will stay.')))return;
  try{await keyStore('remove');}
  catch{
    if(!temporary){
      $('access-status').hidden=false;
      $('access-status').textContent=t('Δεν έγινε η διαγραφή. Δοκίμασε ξανά.','Could not remove access. Try again.');
      return;
    }
  }
  channel?.postMessage('forgotten');
  location.replace(location.pathname);
  if(!location.hash)location.reload();
};

const ready=restore();
if(channel)channel.onmessage=async({data})=>{
  if(data==='forgotten'){location.reload();return;}
  if(data==='remembered'&&!session){
    await restore();
    if(session)render();
  }
};
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
window.addEventListener('hashchange',async()=>{await ready;render(true);});
document.addEventListener('languagechange',async()=>{await ready;render();});
ready.then(()=>render());
