const words = {
  play:['Αναπαραγωγή','Play'], pause:['Παύση','Pause'], back:['Προηγούμενο','Previous'],
  next:['Επόμενο','Next'], seek:['Θέση αναπαραγωγής','Seek'], repeat:['Επανάληψη κομματιού','Repeat track'],
  sound:['Σίγαση','Mute'], choose:['Διάλεξε μουσική','Choose music'], change:['Αλλαγή αρχείων','Change files'],
  private:['Τα αρχεία παίζουν μόνο στη συσκευή σου.','Your files play only on this device.'],
  minimise:['Άκου στο παρασκήνιο','Keep listening'], 'close-room':['Κλείσιμο και παύση','Close and pause'],
  failure:['Δεν παίζει το αρχείο. Δοκίμασε ξανά ή διάλεξε άλλο κομμάτι.','Can’t play this file. Try again or select another track.'],
  file:['Διάλεξε ένα αρχείο ήχου.','Choose an audio file.']
};
function clock(value) {
  if (!Number.isFinite(value)) return '–:––';
  return Math.floor(value/60)+':'+String(Math.floor(value%60)).padStart(2,'0');
}

// Derive the preview waveform locally. A long recording can always use the plain seek bar.
async function peaksFor(file) {
  if (!window.OfflineAudioContext || file.size > 16*1024*1024) return;
  const ctx = new OfflineAudioContext(1, 1, 11025);
  const decoded = await ctx.decodeAudioData(await file.arrayBuffer());
  const samples = decoded.getChannelData(0);
  const step = Math.max(1,Math.floor(samples.length/100));
  return Array.from({length:100},(_,i)=>{
    let sum=0;
    for(let j=i*step;j<Math.min(samples.length,(i+1)*step);j++) sum+=samples[j]**2;
    return Math.sqrt(sum/step);
  });
}

export function mount(root, releases, dialog) {
  const get = s=>root.querySelector(s);
  const audio = get('audio'), wave=get('.wave'), seek=get('.seek'), list=get('.playlist');
  const local = !releases.length;
  let tracks = releases, index=0, attempt=0, lang, problem, interrupted=false;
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
    get('.choose').textContent=text(tracks.length?'change':'choose');
    get('.audition p').textContent=text('private');
    for (const name of ['back','next','seek','repeat','sound','minimise','close-room']) label(name);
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
    root.style.setProperty('--angle',(10+19*fraction)+'deg');
    if (duration && list.children[index]) list.children[index].querySelector('time').textContent=clock(duration);
  }
  function waveform(bars) {
    wave.classList.toggle('measured',!!bars?.length);
    if (!bars?.length) return;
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
    get('.now p').textContent=track.genre||'';
    get('.now p').hidden=!track.genre;
    root.style.setProperty('--cover','url("'+track.cover+'")');
    root.style.setProperty('--crop',track.crop);
    Array.from(list.children).forEach((row,i)=>row.firstChild.setAttribute('aria-current',String(i===index)));
    time();
    waveform(track.peaks);
    if(start)play();
    state();
  }
  function queue(items) {
    tracks=items;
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
      btn.onclick=()=>index===i?toggle():select(i);
      li.append(btn);
      list.append(li);
    }
    list.hidden=tracks.length<2;
    get('.player').hidden=false;
    get('.back').disabled=get('.next').disabled=tracks.length<2;
    root.classList.add('has-music');
    get('.choose').textContent=text('change');
    select(0,local);
  }
  get('.play-song').onclick=toggle;
  get('.turntable').onclick=()=>{if(tracks.length)toggle()};
  get('.back').onclick=()=>select(index-1);
  get('.next').onclick=()=>select(index+1);
  get('.sound').onclick=()=>{audio.muted=!audio.muted;state()};
  get('.repeat').onclick=()=>{audio.loop=!audio.loop;state()};
  seek.oninput=()=>{audio.currentTime=Number(seek.value);time()};
  audio.onloadedmetadata=()=>{
    const track=tracks[index];
    track.seconds=audio.duration;
    time();
    if (track.file && audio.duration<540 && !track.peaks) {
      peaksFor(track.file).then(bars=>{
        track.peaks=bars;
        if (track===tracks[index])waveform(bars);
      }).catch(()=>{}); // A missing decoder doesn't affect playback or seeking.
    }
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

  if (local) {
    const picker=get('input[type=file]');
    get('.audition').hidden=false;
    get('.choose').onclick=()=>picker.click();
    function importFiles(files) {
      const music=Array.from(files).filter(f=>f.type.startsWith('audio/')||/\.(mp3|wav|m4a|flac|ogg|opus)$/i.test(f.name));
      if(!music.length)return error('file');
      const previous=tracks;
      queue(music.map(file=>({file,src:URL.createObjectURL(file),title:file.name.replace(/\.[^.]+$/,'')})));
      previous.forEach(track=>URL.revokeObjectURL(track.src));
    }
    picker.onchange=()=>{importFiles(picker.files);picker.value=''};
    root.ondragover=e=>{e.preventDefault();root.classList.add('dragging')};
    root.ondragleave=e=>{if(!root.contains(e.relatedTarget))root.classList.remove('dragging')};
    root.ondrop=e=>{e.preventDefault();root.classList.remove('dragging');importFiles(e.dataTransfer.files)};
    get('.console').append(get('.audition'));
  } else queue(releases);
  return {syncLanguage};
}
