import {nightDrive} from './drive.js?v=803025445bac';
const words = {
  play:['Αναπαραγωγή','Play'], pause:['Παύση','Pause'], back:['Προηγούμενο','Previous'],
  next:['Επόμενο','Next'], seek:['Θέση αναπαραγωγής','Seek'], repeat:['Επανάληψη κομματιού','Repeat track'],
  sound:['Σίγαση','Mute'], volume:['Ένταση ήχου','Volume'], 'show-list':['Κασέτες','Tapes'], 'hide-list':['Κλείσιμο','Close'],
  'clean-view':['Μόνο η διαδρομή','Hide controls'], 'drive-motion':['Παύση κίνησης','Pause motion'],
  minimise:['Άκου στο παρασκήνιο','Keep listening'], 'close-room':['Κλείσιμο και παύση','Close and pause'],
  loading:['Φόρτωση…','Loading…'],
  failure:['Δεν παίζει το αρχείο. Δοκίμασε ξανά ή διάλεξε άλλο κομμάτι.','Can’t play this file. Try again or select another track.'],
};
function clock(value) {
  if (!Number.isFinite(value)) return '–:––';
  return Math.floor(value/60)+':'+String(Math.floor(value%60)).padStart(2,'0');
}
const longTitle=track=>track.title.length>18;

export function mount(root, tracks, dialog) {
  const get = s=>root.querySelector(s);
  const audio = get('audio'), wave=get('.wave'), seek=get('.seek'), list=get('.playlist');
  const drive=nightDrive(root);
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let index=0, attempt=0, lang, problem, interrupted=false;
  const text = key=>words[key][lang==='el'?0:1];
  const label = (name,key=name)=>{
    const el=get('.'+name);
    el.title=text(key);
    el.setAttribute('aria-label',el.title);
  };
  function error(key) {
    problem=key;
    get('.audio-error').textContent=key?text(key):'';
    get('.audio-error').hidden=!key;
  }
  function buffering(pending) {
    root.classList.toggle('buffering',pending);
    get('.play-song').setAttribute('aria-busy',String(pending));
    get('.load-song').textContent=pending?text('loading'):'';
  }
  function state() {
    const active=!audio.paused && !audio.ended && !audio.error;
    root.classList.toggle('is-playing',active);
    if(!active)buffering(false);
    label('play-song',active?'pause':'play');
    get('.sound').setAttribute('aria-pressed',String(audio.muted));
    get('.repeat').setAttribute('aria-pressed',String(audio.loop));
    if (dialog) {
      document.body.classList.toggle('room-playing',active);
      document.querySelectorAll('.open-room').forEach(link=>{
        link.title=active?'Vibe Room ('+tracks[index].title+')':'Vibe Room';
      });
    }
  }
  function syncLanguage(language=document.documentElement.lang) {
    lang=language==='en'?'en':'el';
    root.lang=lang;
    get('.room-lang').textContent=lang==='el'?'EN':'ΕΛ';
    get('.minimise span').textContent=text('minimise');
    get('.show-list span').textContent=text('show-list');
    get('.playlist').setAttribute('aria-label',text('show-list'));
    for (const name of ['back','next','seek','repeat','sound','volume','minimise','close-room','show-list','hide-list','clean-view','drive-motion']) label(name);
    state();
    error(problem);
    if(root.classList.contains('buffering'))buffering(true);
  }
  function time() {
    const duration=Number.isFinite(audio.duration)?audio.duration:tracks[index]?.seconds;
    seek.disabled=!duration;
    seek.max=duration||1;
    seek.value=audio.currentTime;
    seek.setAttribute('aria-valuetext',clock(audio.currentTime)+' / '+clock(duration));
    get('.times span').textContent=clock(audio.currentTime);
    get('.times span+span').textContent=clock(duration);
    const fraction=duration?Math.min(1,audio.currentTime/duration):0;
    wave.style.setProperty('--progress',fraction*100+'%');

    // Tape area (not reel radius) is proportional to elapsed time.
    const tape=list.children[index];
    if(tape){
      const hubs=tape.querySelectorAll('.hub');
      for(const [spool,amount,i] of [['.supply',1-fraction,0],['.takeup',fraction,1]]){
        const radius=Math.sqrt(50**2+amount*(81**2-50**2));
        tape.querySelector(spool).setAttribute('r',radius);
        // With constant tape speed, a smaller reel makes more turns per second.
        const reel=hubs[i].getAnimations?.()[0];
        if(reel?.updatePlaybackRate)reel.updatePlaybackRate(78/radius);
      }
    }
  }
  function waveform(bars) {
    wave.classList.toggle('measured',!!bars?.length);
    if (!bars?.length) {
      wave.querySelectorAll('path').forEach(p=>p.removeAttribute('d'));
      return;
    }
    const peak=Math.max(...bars,0.001);
    const path=bars.map((sample,i)=>{
      const h=Math.max(1,Math.round(25*(sample/peak)**1.9));
      return 'M'+(i+.5)*400/bars.length+' '+(26-h)+'v'+(2*h);
    }).join('');
    wave.querySelectorAll('path').forEach(p=>p.setAttribute('d',path));
  }
  async function play() {
    const id=++attempt;
    error();
    drive.listen();
    if(audio.error)audio.load();
    try { await audio.play(); }
    catch(e) { if(id===attempt && e.name!=='AbortError') error('failure'); }
  }
  function toggle() {
    interrupted=false;
    if(audio.paused || audio.error)play();else audio.pause();
  }
  const drawer=get('.tape-rack'), picker=get('.show-list');
  const compact=matchMedia('(max-width: 840px), (max-height: 550px)');
  function showList(open,focus=true) {
    open=compact.matches && open;
    root.classList.toggle('browsing',open);
    picker.setAttribute('aria-expanded',String(open));
    for(const el of [get('header'),get('.radio'),picker])el.inert=open;
    drawer.inert=compact.matches && !open;
    if(focus && compact.matches) (open ? get('.cassette[aria-pressed="true"]') : picker).focus({preventScroll:true});
  }
  compact.addEventListener('change',()=>showList(false,false));
  picker.onclick=()=>showList(true);
  drawer.onclick=e=>{if(!e.target.closest('.cassette'))showList(false)};
  function metadata() {
    if(!('mediaSession' in navigator) || !window.MediaMetadata)return;
    const {title,cover}=tracks[index];
    navigator.mediaSession.metadata=new MediaMetadata({
      title, artist:'Show Me The Money', album:'Vibe Room',
      artwork:cover?[{src:new URL(cover,document.baseURI).href,type:'image/jpeg'}]:[]
    });
  }
  function select(i,start) {
    attempt++;
    interrupted=false;
    index=(i+tracks.length)%tracks.length;
    const track=tracks[index];
    audio.pause();
    audio.src=track.src;
    drive.scene(track.scene,tracks[index+1]?.scene);
    error();
    const title=get('.now h2');
    const switching=!!title.textContent;
    title.textContent=track.title;
    title.classList.toggle('long-title',longTitle(track));
    if(switching && !motion.matches && !root.classList.contains('still')){
      title.animate([{opacity:.05,transform:'translateY(5px)'},{opacity:1,transform:'none'}],
        {duration:370,easing:'cubic-bezier(.22,.61,.36,1)'});
    }
    for(const [n,row] of Array.from(list.children).entries()){
      row.querySelector('button').setAttribute('aria-pressed',String(index===n));
    }
    time();
    waveform(track.peaks);
    if(!dialog) {
      const url=new URL(location.href);
      if(index)url.searchParams.set('track',index+1);
      else url.searchParams.delete('track');
      if(url.href!==location.href)history.replaceState(history.state,'',url);
    }
    state();
    if(start)play();
  }
  function queue() {
    list.replaceChildren();
    for(const [i,track] of tracks.entries()){
      const row=document.importNode(get('#room-tape').content,true);
      const btn=row.querySelector('button');
      btn.setAttribute('aria-label',track.title+' ('+clock(track.seconds)+')');
      const name=btn.querySelector('.tape-title');
      name.textContent=track.title;
      if(longTitle(track)){
        btn.classList.add('long-title');
        name.setAttribute('textLength','278');
        name.setAttribute('lengthAdjust','spacingAndGlyphs');
      }
      btn.querySelector('.tape-number').textContent=String(i+1).padStart(2,'0');
      btn.querySelector('.tape-time').textContent=clock(track.seconds);
      btn.dataset.scene=track.scene;
      btn.onpointerenter=btn.onfocus=()=>drive.warm(track.scene);
      btn.onpointermove=e=>{
        if(e.pointerType!=='mouse')return;
        const box=btn.getBoundingClientRect();
        btn.style.setProperty('--rx',((e.clientY-box.top)/box.height-.5)*16+'deg');
        btn.style.setProperty('--ry',(.5-(e.clientX-box.left)/box.width)*24+'deg');
      };
      btn.onpointerleave=()=>{
        btn.style.removeProperty('--rx');
        btn.style.removeProperty('--ry');
      };
      btn.onclick=()=>{
        if(index!==i)select(i,false);
        if(compact.matches)showList(false,false);
        get('.play-song').focus({preventScroll:true});
      };
      list.append(row);
    }
    const requested=dialog?0:Number(new URLSearchParams(location.search).get('track'))-1;
    select(tracks[requested]?requested:0,false);
    showList(false,false);
  }
  get('.play-song').onclick=toggle;
  const skip=direction=>select(index+direction,!audio.paused);
  get('.back').onclick=()=>skip(-1);
  get('.next').onclick=()=>skip(1);
  if('mediaSession' in navigator){
    for(const [action,move] of [['nexttrack',1],['previoustrack',-1]]){
      try { navigator.mediaSession.setActionHandler(action,()=>skip(move)); } catch {}
    }
  }
  const view=get('.clean-view');
  function clean(value) {
    root.classList.toggle('scenic',value);
    view.setAttribute('aria-pressed',String(value));
  }
  view.onclick=()=>clean(!root.classList.contains('scenic'));
  function exitLayer(){
    if(root.classList.contains('browsing')){showList(false);return true}
    if(root.classList.contains('scenic')){clean(false);return true}
    return false;
  }
  document.addEventListener('keydown',e=>{
    if((dialog && !dialog.open) || e.metaKey || e.ctrlKey || e.altKey)return;
    if(e.key==='Escape' && exitLayer())e.preventDefault();
    if(e.target.matches('input') || root.classList.contains('browsing'))return;
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault();
      skip(e.key==='ArrowLeft'?-1:1);
    }
    if(e.code==='Space' && !e.target.closest('button,a') && !e.repeat){
      e.preventDefault();toggle();
    }
  });
  const volume=get('.volume'), volumeKey='smtm-vibe-volume';
  let lastLevel=100;
  function setVolume(level) {
    drive.volume(level/100);
    audio.muted=level===0;
    volume.value=level;
    volume.style.setProperty('--level',level+'%');
    volume.setAttribute('aria-valuetext',level+'%');
    get('.volume-value').textContent=level;
    get('.sound').setAttribute('aria-pressed',String(audio.muted));
  }
  function saveVolume(){
    if(volume.valueAsNumber>0)lastLevel=volume.valueAsNumber;
    try { localStorage.setItem(volumeKey,JSON.stringify({lastLevel,muted:audio.muted})); } catch {}
  }
  try {
    const saved=JSON.parse(localStorage.getItem(volumeKey));
    if(Number.isInteger(saved?.lastLevel) && saved.lastLevel>0 && saved.lastLevel<=100){
      lastLevel=saved.lastLevel;
      setVolume(saved.muted?0:lastLevel);
    }
  } catch {}
  volume.oninput=()=>setVolume(volume.valueAsNumber);
  volume.onchange=saveVolume;
  get('.sound').onclick=()=>{setVolume(audio.muted?lastLevel:0);saveVolume()};
  get('.repeat').onclick=()=>{audio.loop=!audio.loop;state()};
  seek.oninput=()=>{audio.currentTime=Number(seek.value);time()};
  audio.onloadedmetadata=()=>{
    const track=tracks[index];
    track.seconds=audio.duration;
    time();
  };
  audio.ontimeupdate=time;
  audio.onwaiting=()=>buffering(!audio.paused);
  audio.onplaying=()=>buffering(false);
  audio.onplay=()=>{buffering(audio.readyState<3);state();metadata()};
  audio.onpause=audio.onvolumechange=state;
  audio.onended=()=>{if(index+1<tracks.length)select(index+1,true);else state()};
  audio.onerror=()=>{error('failure');state()};

  if (dialog) {
    get('.room-lang').hidden=true;
    get('.minimise').hidden=get('.close-room').hidden=false;
    get('.minimise').onclick=()=>dialog.close();
    get('.close-room').onclick=()=>{interrupted=false;audio.pause();dialog.close()};
    dialog.oncancel=e=>{if(exitLayer()){e.preventDefault();return}interrupted=false;audio.pause()};
    for (const film of document.querySelectorAll('.cinema')) {
      film.querySelector('video').addEventListener('play',()=>{
        if(!audio.paused){interrupted=true;audio.pause()}
      });
      film.addEventListener('close',()=>{
        if(interrupted){interrupted=false;play()}
      });
    }
    document.addEventListener('languagechange',()=>syncLanguage());
  } else {
    try { document.documentElement.lang=sessionStorage.getItem('smtm-lang')||'el'; } catch {}
    get('.room-lang').onclick=()=>{
      document.documentElement.lang=lang==='el'?'en':'el';
      syncLanguage();
      try { sessionStorage.setItem('smtm-lang',lang); } catch {}
    };
  }
  syncLanguage();

  if(tracks.length)queue();
  return {syncLanguage};
}
