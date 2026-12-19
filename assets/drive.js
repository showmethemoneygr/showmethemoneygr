// Vanishing point in source pixels and shoulder distance per pixel below it.
// Portrait plates have their own perspective. Only ever scale a plate uniformly.
const plates={
  riviera:{wide:[835,574,3.92], tall:[446,1016,1.96]},
  athens: {wide:[830,482,3.94], tall:[448,883,2.43]},
  rio:    {wide:[830,526,3.42], tall:[450,932,2.30]},
  sounion:{wide:[838,609,2.92], tall:[421,1058,1.97]}
};
const imageURL=file=>new URL('./drive/'+file+'.webp',import.meta.url).href;
const clamp=(x,min,max)=>Math.max(min,Math.min(x,max));

function bloom(color){
  const sprite=document.createElement('canvas');
  sprite.width=sprite.height=128;
  const ctx=sprite.getContext('2d'), gradient=ctx.createRadialGradient(64,64,0,64,64,64);
  gradient.addColorStop(0,color+'ff');
  gradient.addColorStop(.22,color+'87');
  gradient.addColorStop(.56,color+'32');
  gradient.addColorStop(1,color+'00');
  ctx.fillStyle=gradient;
  ctx.fillRect(0,0,128,128);
  return sprite;
}
const red=bloom('#ff1910'), amber=bloom('#ffaf54'), teal=bloom('#77e4e4'), shadow=bloom('#020207');

// Light sources are placed in world space. Their pools, highlights and the
// guardrail markers move past the camera at the same speed as the tarmac.
const lampGlow=bloom('#ffdc99');
function roadLamp(ctx,x,y,size,side,brightness){
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(-side*size,size);
  ctx.lineCap='round';
  ctx.beginPath();
  ctx.moveTo(0,.28);
  ctx.lineTo(0,-2.45);
  ctx.quadraticCurveTo(.01,-2.68,.32,-2.74);
  ctx.lineTo(.88,-2.82);
  ctx.strokeStyle='#10131c';
  ctx.lineWidth=.056;
  ctx.stroke();
  ctx.translate(.016,.008);
  ctx.lineWidth=.013;
  ctx.strokeStyle='#bc9566';
  ctx.stroke();
  ctx.translate(.92,-2.82);
  ctx.fillStyle='#16151a';
  ctx.fillRect(-.22,-.05,.46,.073);
  ctx.globalAlpha=brightness;
  ctx.drawImage(amber,-1.2,-1.2,2.4,2.4);
  ctx.drawImage(lampGlow,-.52,-.37,1.04,.8);
  ctx.fillStyle='#fffde1';
  ctx.fillRect(-.17,0,.37,.04);
  ctx.restore();
}

// A strip of wet pavement, with short broken highlights in the reflection.
function lightPool(){
  const sprite=bloom('#ffaf54');
  const c=sprite.getContext('2d');
  for(let i=0;i<210;i++){
    const x=Math.random()*128, y=Math.random()*128;
    const falloff=Math.max(0,1-Math.hypot(x-64,y-64)/64);
    c.globalAlpha=falloff*.45;
    c.fillStyle=i%3?'#231927':'#fff4da';
    c.fillRect(x-7,y,14,.35+Math.random());
  }
  return sprite;
}
const reflection=lightPool();

export function nightDrive(root){
  const canvas=root.querySelector('.road'), ctx=canvas.getContext('2d');
  const audio=root.querySelector('audio'), stop=root.querySelector('.drive-motion');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const car=new Image();
  const pictures=new Map();
  let w=0,h=0, horizon=0, shoulder=0, sceneKey, upNext, current, plateId;
  let frame=0, last=0, visible=false, running=!motion.matches, travel=0, steer=0, target=0, beat=0;
  let context, analyser, bins, output, gain=1, speed=0;
  const rimLight=[0,0];

  // Some mobile browsers lock media element volume at 1. Use gain only for the difference.
  function volume(value){
    try { audio.volume=value; } catch {}
    gain=audio.volume>0 ? Math.min(1,value/audio.volume) : 1;
    if(output)output.gain.setTargetAtTime(gain,context.currentTime,.01);
  }

  // Audio stays native unless playback was requested. Only read bass while visible.
  function listen(){
    if(!window.AudioContext)return;
    try {
      if(!context){
        context=new AudioContext();
        analyser=context.createAnalyser();
        analyser.fftSize=1024;
        analyser.smoothingTimeConstant=.58;
        bins=new Uint8Array(analyser.frequencyBinCount);
        output=context.createGain();
        output.gain.value=gain;
        analyser.connect(output);
        output.connect(context.destination);
        context.createMediaElementSource(audio).connect(analyser);
      }
      if(context.state!=='running')context.resume().catch(()=>{});
    } catch { analyser=null; }
  }

  function photograph(id,priority='auto'){
    if(!pictures.has(id)){
      const img=new Image();
      img.alt='';
      img.className='night-sky';
      img.fetchPriority=priority;
      img.src=imageURL(id);
      pictures.set(id,img);
    }
    return pictures.get(id);
  }
  function place(img){
    const [x,y,edge]=plates[sceneKey][plateId.endsWith('-tall')?'tall':'wide'];
    // Anchor the road to the camera. A dark fade extends below the print on tall displays.
    const scale=Math.max(w/(2*Math.min(x,img.naturalWidth-x)),horizon/y,(h*.84-horizon)/(img.naturalHeight-y));
    img.style.width=100*img.naturalWidth*scale/w+'%';
    img.style.left=100*(.5-x*scale/w)+'%';
    img.style.top=100*(horizon-y*scale)/h+'%';
    shoulder=edge;
  }
  async function loadPlate(){
    if(!sceneKey||!w)return;
    const tall=w/h<.94;
    const id=sceneKey+(tall?'-tall':'');
    if(plateId===id){
      if(current===pictures.get(id))place(current);
      return;
    }
    plateId=id;
    const img=photograph(id);
    try {await img.decode()} catch {
      if(plateId===id && tall){plateId=sceneKey;return usePlate(photograph(sceneKey))}
      return;
    }
    if(plateId!==id)return;
    usePlate(img);
    // Only warm the upcoming scene. Other artwork loads on intent.
    warm(upNext);
  }
  function warm(key){
    if(key && w && !navigator.connection?.saveData)photograph(key+(w/h<.94?'-tall':''),'low');
  }
  function usePlate(img){
    if(!img.naturalWidth){
      img.onload=()=>{if(pictures.get(plateId)===img)usePlate(img)};
      return;
    }
    place(img);
    if(current!==img){
      const previous=current;
      current=img;
      canvas.before(img);
      if(previous){
        const resized=previous.src.endsWith('-tall.webp')!==img.src.endsWith('-tall.webp');
        if(running && !resized){
          const fade=img.animate([{opacity:0},{opacity:1}],{duration:520,easing:'ease-in-out'});
          fade.onfinish=()=>{if(current!==previous)previous.remove()};
        }else previous.remove();
      }
    }
    draw();
  }

  // Ground-plane projection. Depth is in metres and the spacing is independent of FPS.
  const flecks=Array.from({length:340},()=>({
    x:Math.random()*2-1, z:Math.random()*40, length:.08+Math.random()*.24
  }));
  function road(){
    const focal=h*1.28, cx=w/2, lane=Math.min(1.37,shoulder*.55);
    const project=z=>focal/(2.1+z);
    const city=sceneKey==='athens', scenic=root.classList.contains('scenic');
    const reflector=sceneKey==='rio'?teal:amber;
    function dash(side,slope,depth,end,half){
      ctx.beginPath();
      ctx.moveTo(cx+(slope-half)*depth*side,horizon+depth);
      ctx.lineTo(cx+(slope+half)*depth*side,horizon+depth);
      ctx.lineTo(cx+(slope+half)*end*side,horizon+end);
      ctx.lineTo(cx+(slope-half)*end*side,horizon+end);
      ctx.fill();
    }
    for(let side=-1;side<=1;side+=2){
      // Interrupted white paint, then the amber reflectors along the guardrail.
      for(let i=-1;i<20;i++){
        const z=i*11+11-travel%11;
        if(z+2.6<0)continue;
        const near=project(Math.max(0,z)),far=project(z+2.6);
        ctx.fillStyle='rgba(255,240,213,'+Math.min(.46,near*6/h)+')';
        dash(side,lane,near,far,.036);
      }

      for(let i=0;i<22;i++){
        const dy=project(i*8+8-travel%8),x=cx+side*dy*shoulder*1.055;
        if(x<0||x>w)continue;
        const y=horizon+dy*(city ? .23:.435);
        ctx.fillStyle='#14151c';
        ctx.fillRect(x-dy*.05,y-dy*.18,.10*dy,dy*(city ? .75:.46));
        ctx.fillStyle='#595456';
        ctx.fillRect(x-dy*.048,y-dy*.18,dy*.018,dy*.42);
        ctx.drawImage(reflector,x-dy*.20,y-dy*.25,.40*dy,.3*dy);
        ctx.fillStyle=sceneKey==='rio'?'#d1ffff':'#ffe3a7';
        ctx.fillRect(x-dy*.032,y-dy*.145,dy*.064,dy*.09);
        ctx.globalAlpha=.44;
        ctx.drawImage(reflector,x-dy*.27,horizon+.82*dy,dy*.54,dy*.49);
        ctx.globalAlpha=1;
      }

      // Street lamps over the city road. At the coast the reflectors stand alone.
      const lampOffset=(side<0?14:31)-travel%38;
      // Side light sweeps over the coupe as the nearest lamp passes.
      const delta=lampOffset+38*Math.round((3.3-lampOffset)/38)-3.3;
      rimLight[side<0?0:1]=Math.exp(-delta*delta/22)*(city ? .48:.21);
      for(let i=0;i<6;i++){
        const distance=i*38+lampOffset;
        if(distance<0)continue;
        const depth=project(distance);
        const x=cx+side*(shoulder*1.07)*depth;
        const poleOverhang=Math.min(.92,shoulder*.36);
        if(Math.abs(x-cx)>cx+depth*2.4)continue;
        if(city){
          // Attenuate the moving highlights behind the song title, never the road.
          const lampY=(horizon-2.82*depth)/h;
          const fromTitle=Math.abs(x-side*.92*depth-cx)/w;
          const brightness=clamp(Math.max((lampY-.255)*12,(fromTitle-.3)*15),.12,1);
          roadLamp(ctx,x,horizon,depth,side,scenic?1:brightness);
        }
        ctx.save();
        ctx.translate(x-side*poleOverhang*depth,horizon+depth*1.26);
        ctx.transform(1,0,side*.28,1,0,0);
        ctx.globalAlpha=city ? .49:.26;
        ctx.drawImage(reflection,-depth*.92,-depth*.44,depth*1.84,depth*1.75);
        ctx.globalAlpha=city ? .46:.18;
        ctx.drawImage(reflection,-depth*.32,-depth*.35,depth*.64,depth*1.44);
        ctx.restore();
      }
    }
    ctx.strokeStyle='#ffe6bb29';
    ctx.lineWidth=Math.max(.7,h/1300);
    ctx.beginPath();
    for(const f of flecks){
      const z=(f.z+40-travel%40)%40;
      const a=project(z), b=project(z+f.length), slope=f.x*shoulder;
      const x=cx+slope*a;
      if(x<0||x>w||a<h*.07)continue;
      ctx.moveTo(x,horizon+a);
      ctx.lineTo(cx+slope*b,horizon+b);
    }
    ctx.stroke();
  }
  function draw(){
    if(!w||!h)return;
    ctx.clearRect(0,0,w,h);
    if(shoulder)road();
    if(!car.naturalWidth)return;
    const width=Math.min(w*.64,h*.375);
    const height=width*car.naturalHeight/car.naturalWidth;
    const cx=w/2+steer*Math.min(w*.143,width*.37);
    const ground=horizon+h*.236;
    const bounce=Math.sin(travel*.9)*height*.004*speed/14;
    const y=ground-height*.982+bounce;
    const taillight=y+height*.59;
    ctx.save();
    ctx.translate(cx,ground);
    ctx.drawImage(shadow,-width*.61,-height*.29,width*1.22,height*.52);
    ctx.drawImage(shadow,-width*.58,-height*.18,width*1.16,height*.23);
    for(let side=-1;side<=1;side+=2){
      // Light pools follow the wheels and recede from the vanishing point on wet tarmac.
      ctx.save();
      ctx.translate(side*width*.276,-height*.07);
      ctx.transform(1,0,side*.34+steer*.16,1,0,0);
      ctx.globalAlpha=.45+beat*.35;
      ctx.drawImage(red,-width*.15,-height*.43,width*.30,height*1.44);
      ctx.globalAlpha=.27+beat*.26;
      ctx.drawImage(red,-width*.055,-height*.46,width*.11,height*1.55);
      ctx.restore();
    }
    ctx.restore();
    ctx.drawImage(car,cx-width/2,y,width,height);
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    for(let side=-1;side<=1;side+=2){
      const x=cx+width*side*.288;
      ctx.globalAlpha=rimLight[side<0?0:1];
      ctx.drawImage(amber,x-width*.22,y+height*.20,width*.44,height*.64);
      ctx.drawImage(lampGlow,cx+width*(side*.2-.18),y-height*.014,width*.36,height*.17);
      ctx.globalAlpha=.42+beat*.44;
      ctx.drawImage(red,x-width*.19,taillight-height*.16,width*.38,height*.32);
      ctx.globalAlpha=.32+beat*.34;
      ctx.drawImage(red,x-width*.31,taillight-height*.02,width*.62,height*.04);
    }
    ctx.restore();
  }
  function layout(){
    if(!canvas.clientWidth||!canvas.clientHeight)return;
    const scale=Math.min(devicePixelRatio,2,Math.sqrt(2600000/(canvas.clientWidth*canvas.clientHeight)));
    w=canvas.width=Math.round(canvas.clientWidth*scale);
    h=canvas.height=Math.round(canvas.clientHeight*scale);
    horizon=h*.49;
    loadPlate();
    draw();
  }
  function tick(t){
    frame=0;
    if(!visible || document.hidden || !running)return;
    const dt=Math.min(.08,(t-last)/1000);
    last=t;
    steer+=(target-steer)*(1-Math.exp(-7*dt));
    let bass=0;
    if(!audio.paused){
      if(analyser && !audio.muted){
        analyser.getByteFrequencyData(bins);
        bass=Math.max(...bins.subarray(1,6))/255;
      }
    }
    const cruising=!audio.paused && audio.readyState>=3;
    speed+=((cruising?14:0)-speed)*(1-Math.exp(-dt*(cruising?2.6:7)));
    travel+=dt*speed;
    beat=Math.max(beat*Math.exp(-9*dt),bass**4);
    draw();
    schedule();
  }
  function schedule(){
    if(!frame && visible && running && !document.hidden &&
       (!audio.paused || speed>.05 || Math.abs(steer-target)>.001 || beat>.01)){
      frame=requestAnimationFrame(tick);
    }
  }
  function setMotion(value){
    running=value;
    stop.setAttribute('aria-pressed',String(!running));
    root.classList.toggle('still',!running);
    if(!running){target=steer=beat=speed=0;draw()}
    schedule();
  }
  new ResizeObserver(layout).observe(canvas);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;schedule()}).observe(canvas);
  document.addEventListener('visibilitychange',schedule);
  audio.addEventListener('play',schedule);
  root.querySelector('.clean-view').addEventListener('click',()=>requestAnimationFrame(draw));
  car.onload=draw;
  car.src=imageURL('carrera');
  setMotion(running);
  stop.onclick=()=>setMotion(!running);
  motion.addEventListener('change',()=>setMotion(!motion.matches));
  canvas.onpointerdown=canvas.onpointermove=e=>{
    if(!running || (e.pointerType==='touch' && !e.buttons))return;
    target=clamp((e.offsetX/canvas.clientWidth-.5)*2,-1,1);
    schedule();
  };
  canvas.onpointerleave=canvas.onpointercancel=()=>{target=0;schedule()};
  return {listen,warm,volume,scene(key,next){sceneKey=key;upNext=next;loadPlate()}};
}
