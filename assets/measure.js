// Loaded only through a same-origin collector. Never read form values, financial inputs or access codes.
(()=>{
 if(navigator.globalPrivacyControl||navigator.doNotTrack==='1'||!crypto.randomUUID)return;
 const key='smtm.measure.v2',session='smtm.visit',period=180*86400000;
 const orderMatching=new URL(import.meta.url).searchParams.has('orders');
 const el=()=>document.documentElement.lang==='el';
 function choice(){
  try{
   const value=JSON.parse(localStorage.getItem(key));
   return value?.expires>Date.now()?value.answer:null;
  }catch{return null;}
 }
 try{void localStorage.length;void sessionStorage.length;}catch{return;}
 const bar=document.createElement('aside');
 bar.id='analytics-choice';
 bar.setAttribute('aria-labelledby','analytics-question');
 bar.innerHTML='<p id="analytics-question"></p><a href="/privacy.html"></a><div><button type="button"></button><button type="button"></button></div>';
 document.body.append(bar);
 const [no,yes]=bar.querySelectorAll('button');
 const settings=[...document.querySelectorAll('footer')].map(footer=>{
  const btn=document.createElement('button');
  btn.type='button';
  btn.className='measure-options';
  footer.append(btn);
  btn.onclick=()=>{bar.hidden=false;no.focus({preventScroll:true});};
  return btn;
 });
 function translate(){
  bar.querySelector('p').textContent=el()?'Να μετράω από πού ήρθες, ποιες σελίδες βλέπεις και τι πατάς για να βελτιώσω το site;':'May I measure where you came from, pages you view and what you click to improve this site?';
  if(orderMatching)bar.querySelector('p').textContent+=el()?' Θα συνδέω και την επίσκεψη με την αγορά σου.':' I’ll also link your visit to your order.';
  const link=bar.querySelector('a');
  link.href='/privacy.html#analytics-'+(el()?'el':'en');
  link.textContent=el()?'Πώς λειτουργεί':'How it works';
  yes.textContent=el()?'Αποδοχή':'Accept';
  no.textContent=el()?'Απόρριψη':'Decline';
  settings.forEach(btn=>btn.textContent=el()?'Ρυθμίσεις στατιστικών':'Analytics preferences');
 }
 translate();
 new MutationObserver(translate).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 let active=false;
 bar.hidden=!!choice();
 function stop(){
  try{sessionStorage.removeItem(session);}catch{}
  if(active){active=false;location.reload();}
 }
 for(const btn of [no,yes]){
  btn.onclick=()=>{
   bar.hidden=true;
   const answer=btn===yes?'yes':'no';
   try{
    localStorage.setItem(key,JSON.stringify({answer,expires:Date.now()+period}));
    localStorage.removeItem('smtm.measure');
   }catch{stop();return;}
   if(answer==='yes'&&!active)start();
   else if(answer==='no')stop();
  };
 }
 window.addEventListener('storage',e=>{
  if(e.key!==key&&e.key!==null)return;
  bar.hidden=!!choice();
  if(choice()!=='yes')stop();
  else if(!active)start();
 });
 window.addEventListener('pageshow',()=>{if(active&&choice()!=='yes')stop();});
 if(choice()==='yes')start();
 else stop();

 function start(){
  if(active||choice()!=='yes')return;
  const tags={};
  const params=new URLSearchParams(location.search);
  for(const k of ['source','medium','campaign','content','term']){
   const label=params.get('utm_'+k)?.trim();
   if(label&&/^[\p{L}\p{M}0-9 _-]{1,60}$/u.test(label)&&!/\d{7}/.test(label))tags[k]=label;
  }
  let id,first;
  try{
   id=sessionStorage.getItem(session);
   first=!id;
   if(first)id=crypto.randomUUID();
   sessionStorage.setItem(session,id);
  }catch{return;}
  active=true;
  const seen=new Set(),queue=[];
  let timer,attempts=0;
  async function flush(){
   clearTimeout(timer);timer=0;
   if(!queue.length||!active||choice()!=='yes')return;
   const events=queue.splice(0,28);
   try{
    const r=await fetch('/insights/events',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',keepalive:true,
     headers:{'Content-Type':'application/json'},body:JSON.stringify({visit:id,events,tags})});
    if(r.ok){attempts=0;}
    else if(r.status>=500)queue.unshift(...events);
   }catch{queue.unshift(...events);}
   if(queue.length&&!timer&&attempts++<2)timer=setTimeout(flush,2500*attempts);
  }
  function log(event){
   if(!active||seen.has(event)||choice()!=='yes')return;
   seen.add(event);queue.push(event);
   if(queue.length>=24)flush();
   else if(!timer||queue.length===1)timer=setTimeout(flush,650);
  }
  window.addEventListener('pagehide',flush);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});
  log('visit');
  const page=location.pathname.split('/').pop().split('.')[0]||'index';
  log('page.'+(['index','letter','terms','privacy','tools','thankyou'].includes(page)?page:'404'));
  log('language.'+(el()?'el':'en'));
  log('device.'+(innerWidth<800?'mobile':'desktop'));
  if(document.documentElement.dataset.season)log('season.'+document.documentElement.dataset.season);
  const ref=document.referrer&&new URL(document.referrer).hostname;
  if(first){
   const from=tags.source||ref;
   log('source.'+(!from?'direct':/youtube|youtu\.be/i.test(from)?'video':/google|bing|duckduckgo/i.test(from)?'search':/instagram|facebook|tiktok|discord|twitter|^x\.com/i.test(from)?'social':/email|newsletter/i.test(from)?'email':'other'));
  }
  const tools=document.getElementById('tools');
  if(tools){
   const inspect=()=>{
    if(document.querySelector('#access[open]'))log('access.prompt');
    if(!tools.hasAttribute('data-member'))return;
    log('access.unlocked');
    if(document.getElementById('workbench').hidden)return;
    const activeTool=location.hash.slice(1).split('/')[0];
    if(['screener','calculator','checklist','dividends'].includes(activeTool))log('tool.'+activeTool);
   };
   inspect();
   window.addEventListener('hashchange',inspect);
   new MutationObserver(inspect).observe(tools,{attributes:true,subtree:true,attributeFilter:['open','data-member','hidden']});
  }
  const observer=new IntersectionObserver(entries=>{
   for(const {target,isIntersecting} of entries)if(isIntersecting){
    log('section.'+(target.id.split('-')[0]||(target.matches('.reviews')?'reviews':'final')));
    observer.unobserve(target);
   }
  },{rootMargin:'-10% 0px'});
  document.querySelectorAll('section.opening,section.sec').forEach(node=>observer.observe(node));
  let seconds=0;
  const clock=setInterval(()=>{
   if(!document.hidden&&[15,60,180,300].includes(++seconds))log('seconds.'+seconds);
   if(seconds>=300)clearInterval(clock);
  },1000);
  document.addEventListener('click',e=>{
   const a=e.target.closest('a,button,summary');
   if(!a)return;
   const d=a.dataset;
   if(d.discord){log('discord.'+d.discord);flush();}
   else if(a.hostname==='discord.gg'){log('discord.join');flush();}
   if(d.cta){
    log('link.'+d.cta);
    if(a.hostname==='buy.stripe.com'&&choice()==='yes'){
     log('checkout');flush();
    }else if(a.hostname==='showmethemoneygr.lemonsqueezy.com'&&choice()==='yes'){
     if(orderMatching){
      const url=new URL(a.href);
      url.searchParams.set('checkout[custom][visit]',id);
      a.href=url.href;
     }
     log('checkout');flush();
    }else if(d.cta==='elite')log('eligibility');
   }
   if(a.matches('.buy'))log(a.closest('.final')?'action.final':'action.hero');
   if(a.matches('.sticky a,.nav a[href*="core"]'))log('action.nav');
   if(a.matches('.sail a'))log('action.map');
   if(a.matches('[data-setlang]'))log('language.switch');
   if(d.tier)log('plan.'+d.tier);
   if(d.page)log('module.'+(+d.page+1));
   if(a.matches('[data-turn]'))log('module.goal');
   if(a.matches('[data-stop],[data-next],[data-prev]')){
    const map=a.closest('.journey');
    queueMicrotask(()=>log('map.'+(+map.querySelector('[aria-pressed=true]').dataset.stop+1)));
   }
   if(d.chapter)log('chapter.'+d.chapter);
   if(d.s2)log('concern.'+d.s2);
   if(a.matches('[data-topic]:not([open]) summary'))log('faq.'+a.parentElement.dataset.topic);
  });
  document.addEventListener('input',({target:t,isTrusted:eTrusted})=>{
   if(t.matches('[data-money]'))log('graph.budget');
   if(t.matches('.wage input'))log('graph.wage');
   if(eTrusted && t.matches('.race-slider'))log('graph.future');
   if(t.matches('.lock-demo select'))log('lock.compare');

  });
  document.querySelectorAll('.cinema:not(.vault-player) video').forEach(video=>{
   video.addEventListener('play',()=>log('film.play'));
   video.addEventListener('error',()=>log('film.error'));
   video.addEventListener('ended',()=>log('film.end'));
   video.addEventListener('timeupdate',()=>{
    let duration=0;
    for(let i=0;i<video.played.length;i++)duration+=video.played.end(i)-video.played.start(i);
    for(const n of [25,50,75,90])if(duration>=video.duration*n/100)log('watched.'+n);
   });
  });
 }
})();
