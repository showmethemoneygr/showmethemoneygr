import {nightDrive} from './drive.js?v=0d7dc5e58157';
const words = {
  play:['Αναπαραγωγή','Play'], pause:['Παύση','Pause'], back:['Προηγούμενο','Previous'],
  next:['Επόμενο','Next'], seek:['Θέση αναπαραγωγής','Seek'], repeat:['Επανάληψη κομματιού','Repeat track'],
  sound:['Σίγαση','Mute'], 'show-list':['Λίστα κομματιών','Playlist'],
  'prev-route':['Προηγούμενη διαδρομή','Previous route'], 'next-route':['Επόμενη διαδρομή','Next route'],
  'clean-view':['Μόνο η διαδρομή','Hide controls'], 'drive-motion':['Παύση κίνησης','Pause motion'],
  upcoming:['Τα πρώτα κομμάτια έρχονται σύντομα.','First tracks coming soon.'],
  coast:['Παραλιακή','Athens Riviera'], city:['Αθήνα','Athens'], cape:['Σούνιο','Cape Sounion'],
  minimise:['Άκου στο παρασκήνιο','Keep listening'], 'close-room':['Κλείσιμο και παύση','Close and pause'],
  failure:['Δεν παίζει το αρχείο. Δοκίμασε ξανά ή διάλεξε άλλο κομμάτι.','Can’t play this file. Try again or select another track.'],
};
function clock(value) {
  if (!Number.isFinite(value)) return '–:––';
  return Math.floor(value/60)+':'+String(Math.floor(value%60)).padStart(2,'0');
}

export function mount(root, tracks, dialog) {
  const get = s=>root.querySelector(s);
  const audio = get('audio'), wave=get('.wave'), seek=get('.seek'), list=get('.playlist');
  const drive=nightDrive(root);
  const routes=['coast','city','cape'];
  let route=0,index=0, attempt=0, lang, problem, interrupted=false;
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
  function state() {
    const active=!audio.paused && !audio.ended && !audio.error;
    root.classList.toggle('is-playing',active);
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
    get('.route-name').textContent=text(routes[route]);
    get('.upcoming').textContent=text('upcoming');
    for (const name of ['back','next','seek','repeat','sound','minimise','close-room','show-list','prev-route','next-route','clean-view','drive-motion']) label(name);
    state();
    error(problem);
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

    if (duration && list.children[index]) list.children[index].querySelector('time').textContent=clock(duration);
  }
  function waveform(bars) {
    wave.classList.toggle('measured',!!bars?.length);
    if (!bars?.length) {
      wave.querySelectorAll('path').forEach(p=>p.removeAttribute('d'));
      return;
    }
    const peak=Math.max(...bars,0.001);
    const path=bars.map((sample,i)=>{
      const h=Math.max(1,Math.round(25*sample/peak));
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
  function select(i,start=true) {
    attempt++;
    interrupted=false;
    index=(i+tracks.length)%tracks.length;
    const track=tracks[index];
    audio.pause();
    audio.src=track.src;
    error();
    get('.now h2').textContent=track.title;
    Array.from(list.children).forEach((row,i)=>row.firstChild.setAttribute('aria-current',String(i===index)));
    time();
    waveform(track.peaks);
    if(start)play();
    state();
  }
  function queue() {
    list.replaceChildren();
    for (const [i,track] of tracks.entries()) {
      track.cover = new URL(track.cover || (i%2?'./assets/seasons/summer.webp':'./assets/seasons/athens.webp'),document.baseURI).href;
      track.crop ??= i%2?'100%':'0%';
      const li=document.createElement('li'), btn=document.createElement('button');
      btn.innerHTML='<span class="art"></span><span></span><time></time>';
      btn.firstChild.style.backgroundImage='url("'+track.cover+'")';
      btn.firstChild.style.backgroundPosition=track.crop+' center';
      btn.children[1].textContent=track.title;
      btn.lastChild.textContent=track.seconds?clock(track.seconds):'';
      btn.onclick=()=>{index===i?toggle():select(i);showList(false)};
      li.append(btn);
      list.append(li);
    }
    get('.show-list').hidden=tracks.length<2;
    get('.upcoming').hidden=true;
    get('.now').hidden=false;
    get('.player').hidden=false;
    get('.back').disabled=get('.next').disabled=tracks.length<2;
    root.classList.add('has-music');
    select(0,false);
  }
  get('.play-song').onclick=toggle;
  function showList(visible) {
    list.hidden=!visible;
    get('.show-list').setAttribute('aria-expanded',String(visible));
  }
  get('.show-list').onclick=()=>showList(list.hidden);
  root.addEventListener('click',e=>{if(!e.target.closest('.show-list,.playlist'))showList(false)});
  function changeRoute(direction) {
    route=(route+direction+routes.length)%routes.length;
    get('.route-name').textContent=text(routes[route]);
    drive.scene(route);
  }
  get('.next-route').onclick=()=>changeRoute(1);
  get('.prev-route').onclick=()=>changeRoute(-1);
  const view=get('.clean-view');
  function clean(value) {
    root.classList.toggle('scenic',value);
    view.setAttribute('aria-pressed',String(value));
  }
  view.onclick=()=>clean(!root.classList.contains('scenic'));
  function exitLayer(){
    if(!list.hidden){showList(false);get('.show-list').focus();return true}
    if(root.classList.contains('scenic')){clean(false);return true}
    return false;
  }
  document.addEventListener('keydown',e=>{
    if((dialog && !dialog.open) || e.metaKey || e.ctrlKey || e.altKey)return;
    if(e.key==='Escape' && exitLayer())e.preventDefault();
    if(e.target.matches('input'))return;
    if(e.key==='ArrowRight'||e.key==='ArrowLeft')changeRoute(e.key==='ArrowLeft'?-1:1);
    if(e.code==='Space' && tracks.length && !e.target.closest('button,a') && !e.repeat){
      e.preventDefault();toggle();
    }
  });
  get('.back').onclick=()=>select(index-1);
  get('.next').onclick=()=>select(index+1);
  get('.sound').onclick=()=>{audio.muted=!audio.muted;state()};
  get('.repeat').onclick=()=>{audio.loop=!audio.loop;state()};
  seek.oninput=()=>{audio.currentTime=Number(seek.value);time()};
  audio.onloadedmetadata=()=>{
    const track=tracks[index];
    track.seconds=audio.duration;
    time();
  };
  audio.ontimeupdate=time;
  audio.onplay=audio.onpause=audio.onvolumechange=state;
  audio.onended=()=>{if(index+1<tracks.length)select(index+1);else state()};
  audio.onerror=()=>{error('failure');state()};

  if (dialog) {
    get('.room-lang').hidden=true;
    get('.minimise').hidden=get('.close-room').hidden=false;
    get('.minimise').onclick=()=>dialog.close();
    get('.close-room').onclick=()=>{interrupted=false;audio.pause();dialog.close()};
    dialog.oncancel=()=>{interrupted=false;audio.pause()};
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
