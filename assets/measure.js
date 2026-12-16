// Loaded only on the server-backed site. No identifiers before opt-in.
(()=>{
 if(navigator.globalPrivacyControl||navigator.doNotTrack==='1'||!crypto.randomUUID)return;
 const key='smtm.measure',session='smtm.visit';
 let choice;
 try{choice=localStorage.getItem(key)}catch{return}
 const el=()=>document.documentElement.lang==='el';
 const bar=document.createElement('aside');
 bar.style.cssText='position:fixed;z-index:9999;bottom:12px;left:12px;max-width:min(410px,100vw - 24px);padding:18px;background:#0a2240;color:white;font:16px/1.45 system-ui;box-shadow:0 5px 30px #0005';
 bar.innerHTML='<p style="margin:0 0 12px"></p><a href="/privacy.html" style="color:#ffdb87;text-decoration:underline"></a><div style="display:flex;gap:12px;margin-top:14px"><button></button><button></button></div>';
 document.body.append(bar);
 const [no,yes]=bar.querySelectorAll('button');
 const settings=[...document.querySelectorAll('footer')].map(footer=>{
  const btn=document.createElement('button');
  btn.style.cssText='display:block;margin:16px auto;color:inherit;text-decoration:underline;font-size:15px;padding:10px';
  footer.append(btn);
  btn.onclick=()=>{bar.hidden=false;no.focus({preventScroll:true})};
  return btn;
 });
 function translate(){
  bar.querySelector('p').textContent=el()?'Να μετράμε ποιες ενότητες βλέπεις, τι δοκιμάζεις και αν ολοκληρώνεις αγορά; Τα ποσά που πληκτρολογείς μένουν στη συσκευή σου.':'May we measure which sections you see, what you try and whether you complete a purchase? Your calculator amounts stay on this device.';
  bar.querySelector('a').textContent=el()?'Πολιτική απορρήτου':'Privacy policy';
  yes.textContent=el()?'Ναι':'Allow';
  no.textContent=el()?'Όχι':'Decline';
  settings.forEach(btn=>btn.textContent=el()?'Ρυθμίσεις στατιστικών':'Analytics preferences');
 }
 translate();
 new MutationObserver(translate).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 bar.hidden=!!choice;
 for(const btn of [no,yes]){
  btn.style.cssText='cursor:pointer;flex:1;padding:10px;background:#ffda88;color:#071a32;font:600 16px system-ui;border:0';
  btn.onclick=()=>{
   bar.hidden=true;
   const value=btn===yes?'yes':'no';
   localStorage.setItem(key,value);
   if(value===choice)return;
   if(value==='yes'){choice=value;start()}
   else{sessionStorage.removeItem(session);if(choice==='yes')location.reload();choice=value}
  };
 }
 window.addEventListener('storage',e=>{if(e.key===key||!e.key)location.reload()});
 if(choice==='yes')start();
 function start(){
  const id=sessionStorage.getItem(session)||crypto.randomUUID();
  sessionStorage.setItem(session,id);
  const seen=new Set(),queue=[];
  let timer;
  function flush(){
   clearTimeout(timer);timer=null;
   if(!queue.length||localStorage.getItem(key)!=='yes')return;
   fetch('/insights/events',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',keepalive:true,
    headers:{'Content-Type':'application/json'},body:JSON.stringify({visit:id,events:queue.splice(0)})}).catch(()=>{});
  }
  function log(event){
   if(seen.has(event))return;
   seen.add(event);queue.push(event);
   if(queue.length>=32)flush();
   else if(!timer)timer=setTimeout(flush,900);
  }
  window.addEventListener('pagehide',flush);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});
  log('visit');
  const page=location.pathname.slice(1).split('.')[0]||'index';
  log('page.'+page);
  log('language.'+(el()?'el':'en'));
  log('device.'+(innerWidth<800?'mobile':'desktop'));
  if(document.documentElement.dataset.season)log('season.'+document.documentElement.dataset.season);
  const ref=document.referrer&&new URL(document.referrer).hostname;
  if(!ref||ref!==location.hostname){
   const from=new URLSearchParams(location.search).get('utm_source')||ref;
   log('source.'+(!from?'direct':/youtube|youtu\.be/i.test(from)?'video':/google|bing|duckduckgo/i.test(from)?'search':/instagram|facebook|tiktok|discord|twitter|^x\.com/i.test(from)?'social':/email|newsletter/i.test(from)?'email':'other'));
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
   if(d.cta){
    log('link.'+d.cta);
    if(a.hostname==='showmethemoneygr.lemonsqueezy.com'&&localStorage.getItem(key)==='yes'){
     const url=new URL(a.href);
     url.searchParams.set('checkout[custom][visit]',id);
     a.href=url.href;
     log('checkout');flush();
    }else if(d.cta==='elite')log('eligibility');
   }
   if(a.matches('.buy'))log(a.closest('.final')?'action.final':'action.hero');
   if(a.matches('.sticky a,.nav a[href*="core"]'))log('action.nav');
   if(a.matches('.sail a'))log('action.map');
   if(a.matches('.lang-btn'))log('language.switch');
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
   if(t.matches('[data-concern]'))log('concern.'+t.value);
  });
  document.querySelectorAll('video').forEach(video=>{
   video.onplay=()=>log('film.play');
   video.onerror=()=>log('film.error');
   video.onended=()=>log('film.end');
   video.ontimeupdate=()=>{
    let duration=0;
    for(let i=0;i<video.played.length;i++)duration+=video.played.end(i)-video.played.start(i);
    for(const n of [25,50,75,90])if(duration>=video.duration*n/100)log('watched.'+n);
   };
  });
 }
})();
