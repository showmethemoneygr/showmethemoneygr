// Paint the distant landscape once. Only the road and objects near the camera move.
const skies = [
  ['#020e28','#0b2953','#315176','#d88767','#ffcd87','#ffe7ac'],
  ['#030c24','#0a1c44','#224576','#48699c','#96b6d6','#e3efff'],
  ['#040f2c','#263769','#814664','#ef774c','#ffb641','#fff5c5']
];
const tau=2*Math.PI;
function random(seed) {
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
}
function layer(w,h) {
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  return c.getContext('2d');
}
function fade(c,y,h,colors) {
  const g=c.createLinearGradient(0,y,0,y+h);
  colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));
  return g;
}
function glow(c,x,y,w,h,color) {
  c.save();c.translate(x,y);c.scale(w,h);
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
}
function shape(c,color,...points) {
  c.beginPath();
  for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  c.closePath();c.fillStyle=color;c.fill();
}
function temple(c,x,y,s) {
  c.save();c.translate(x,y);c.scale(s,s);
  glow(c,0,-14,118,62,'#ffbb4f66');
  for(let i=-2;i<2;i++){
    c.fillStyle=i%2?'#b27843':'#e2aa60';
    c.fillRect(-65-i*2,i*2,130+i*4,2);
  }
  for(let i=-60;i<=60;i+=10){
    c.fillStyle='#d28c50';c.fillRect(i,-36,5,32);
    c.fillStyle='#ffe4a2';c.fillRect(i,-36,2,32);
    c.fillRect(i-1,-36,7,3);
  }
  c.fillStyle='#f9be6c';c.fillRect(-65,-42,132,6);
  c.fillStyle='#ffe0a1';c.fillRect(-68,-45,138,3);
  shape(c,'#b6733d',-68,-45,-29,-56,42,-56,70,-45);
  shape(c,'#ffdb89',-68,-45,-29,-56,12,-45);
  shape(c,'#8f5434',-59,-46,-29,-54,4,-46);
  c.restore();
}
function backdrop(w,h,skyline,route) {
  const c=layer(w,h), rand=random(150+route), colors=skies[route];
  const city=route===1, sun=route===2;
  const unit=Math.min(w,h*1.6);
  c.fillStyle=fade(c,0,skyline,colors.slice(0,5));c.fillRect(0,0,w,h);
  const mx=.235*w, my=skyline-.145*unit, r=unit*(sun ? .059:.039);
  for(let i=0;i<w*h/1400;i++){
    const x=rand()*w,y=rand()*skyline*.8,size=.3+rand()**5*1.6;
    c.globalAlpha=rand()*(1-y/skyline);
    c.fillStyle='#fff3cd';c.fillRect(x,y,size,size);
    if(size>1.61)glow(c,x,y,size*5,size*5,'#cde6ff99');
  }
  c.globalAlpha=1;
  glow(c,mx,my,r*4.7,r*4.7,colors[5]+'77');
  glow(c,mx,my,r*1.8,r*1.8,colors[5]+'88');
  c.save();c.beginPath();c.arc(mx,my,r,0,tau);c.clip();
  c.fillStyle=fade(c,my-r,2*r,[colors[5],sun?'#ffa032':colors[4]]);c.fillRect(mx-r,my-r,2*r,2*r);
  if(!sun)for(let i=0;i<700;i++){
    const x=rand()*2-1,y=rand()*2-1;
    if(Math.sin(x*8)+Math.cos(y*10-x*2)+Math.sin(14*y+x*5)>0.9){
      c.beginPath();c.arc(mx+x*r,my+y*r,r*.09*rand(),0,tau);
      c.fillStyle='#7c664a0b';c.fill();
    }
  }
  c.restore();
  for(let i=0;i<62;i++){
    const x=rand()*w,y=skyline-rand()*.17*unit;
    for(let j=0;j<8;j++){
      c.fillStyle=rand()<.5?'#ffe2a610':'#0b1b3b12';
      const dx=rand()*unit*.06;
      c.fillRect(x+dx,y+rand()*unit*.005,unit*rand()*.063,unit*.0012);
    }
  }
  // Layered silhouettes around the Saronic Gulf.
  for(let n=0;n<3;n++){
    const phase=rand()*9;
    c.beginPath();c.moveTo(0,skyline);
    for(let x=0;x<w+4;x+=2){
      const a=x/w;
      const ridge=.048+.013*Math.sin(23*a+phase)+.008*Math.cos(43*a)+.004*Math.sin(85*a+phase)+.002*rand();
      c.lineTo(x,skyline-unit*ridge*(1-n*.28)*(.5+Math.abs(a-.4)));
    }
    c.lineTo(w,skyline);c.fillStyle=['#3a3e6177','#242e51bb','#142544'][n];c.fill();
  }
  const water=skyline-.012*unit;
  c.fillStyle=fade(c,water,h*.21,[city?'#25395c':'#5a566c','#113459','#071834','#03122c']);
  c.fillRect(0,water,w,h-water);
  for(let i=0;i<w*1.6;i++){
    const a=rand(),d=rand()**2;
    c.fillStyle=rand()>.5?'#ffdfa733':'#0c214299';
    c.fillRect(w*a,water+d*h*.17,rand()*w*(.004+d*.02),1+d);
  }
  for(let i=0;i<380;i++){
    const d=rand()**2;
    c.fillStyle=colors[5]+(rand()>.4?'55':'aa');
    c.fillRect(mx+(rand()-.55)*r*(.7+d*2),water+d*h*.14,unit*rand()*(.015+d*.02),rand()*1.6);
  }
  // Hilltop landmark and densely spaced windows below it.
  const hillX=.757*w, hillY=skyline-unit*(city ? .118:.087);
  const hill=(x)=>Math.exp(-(((x-hillX)/(.163*w))**2));
  const terrain=x=>skyline-(skyline-hillY)*hill(x)-unit*(.005+.007*Math.sin(x/w*43)+.013*Math.sin(x/w*16)**2);
  c.beginPath();c.moveTo(w*.38,skyline);
  for(let x=.38*w;x<=w+4;x+=3)c.lineTo(x,terrain(x)+rand()*.004*unit);
  c.lineTo(w,skyline+unit*.025);c.fillStyle='#101d39';c.fill();
  temple(c,hillX,hillY-.012*unit,unit/1420);
  for(let j=0;j<(sun?0:10);j++){
    for(let i=0;i<130;i++){
      const x=rand()*w;
      if(!city && x<w*(.49-j*.016))continue;
      const y=skyline+(j-6)*.009*unit-(x>.4*w ? .034:0)*unit*hill(x)+rand()*.02*unit;
      const bw=(.006+rand()*.02)*unit;
      c.fillStyle=['#172442','#14203a','#101932','#091831','#0b162c'][Math.floor(rand()*5)];
      c.fillRect(x,y,bw,unit*.046);
      c.fillRect(x+bw*.27,y-unit*.004,bw*.42,unit*.007);
      for(let k=0;k<4;k++)for(let l=0;l<3;l++){
        if(rand()>.48)continue;
        c.fillStyle=['#ffd592','#f9ae5f','#96afce','#dc8040','#ffedbf'][Math.floor(rand()*5)];
        c.fillRect(x+k*bw/4,y+(l+.5)*unit*.004,rand()*bw*.17,Math.max(1,unit*.0012));
      }
    }
  }
  if(sun){
    for(let i=0;i<75;i++){
      const t=rand(),x=w*(.57+t*.43),y=skyline-unit*(.022+rand()*.025);
      glow(c,x,y,6,4,'#ff9e4c77');
      c.fillStyle='#f2c57a';c.fillRect(x,y,2,1);
    }
  }
  if(!city){
    for(let i=0;i<5;i++){
      const x=rand()*w*.37,y=water+rand()*.041*unit;
      const s=unit*(.006+rand()*.009);
      shape(c,'#101832',x-s,y,x+s,y,x+s*.55,y+s*.24,x-s*.83,y+s*.24);
      c.fillStyle='#343249';c.fillRect(x,y-1.6*s,1,1.6*s);
      c.fillStyle='#ffedbf';c.fillRect(x-1,y-1.6*s,2,2);
    }
  }
  // Subtle dithering in the painted sky.
  const grain=c.getImageData(0,0,w,Math.ceil(skyline));
  for(let i=0;i<grain.data.length;i+=4){
    const d=rand()*6-3;
    grain.data[i]+=d;grain.data[i+1]+=d;grain.data[i+2]+=d;
  }
  c.putImageData(grain,0,0);
  return c.canvas;
}

function palm() {
  const c=layer(620,900), rand=random(24);
  c.translate(305,237);
  c.fillStyle='#061124';c.beginPath();c.moveTo(-13,0);c.quadraticCurveTo(-7,350,-100,663);
  c.lineTo(-43,663);c.quadraticCurveTo(21,305,8,0);c.fill();
  for(let i=0;i<24;i++){
    const dx=(i%2?-1:1)*(45+rand()*215),dy=-105+rand()*290,bend=45+rand()*110;
    c.lineWidth=5;c.strokeStyle='#061124';
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(dx/2,dy/2-2*bend,dx,dy);c.stroke();
    for(let j=0;j<76;j++){
      const t=j/76, x=dx*t, y=dy*t-4*bend*t*(1-t);
      const s=(1-t)*rand()*50+17;
      shape(c,'#061124',x-4,y-3,x+4,y+4,x+Math.sign(dx)*s*.65,y+s*(.7+t*.6));
    }
  }
  return c.canvas;
}
function cypress() {
  const c=layer(112,560),rand=random(416);
  c.fillStyle='#081528';
  c.fillRect(51,410,10,150);
  for(let i=0;i<340;i++){
    const a=i/340;
    const radius=(.4+a)*33*Math.sin(Math.PI*a)**.65;
    const x=56+(rand()-.5)*radius,y=20+a*478;
    c.beginPath();c.arc(x,y,2+rand()*radius,0,tau);c.fill();
    shape(c,'#081528',x-radius,y,x-radius*.65,y-28,x+radius*.7,y+8);
  }
  return c.canvas;
}

function lamp() {
  const c=layer(300,680);
  c.lineWidth=8;c.strokeStyle='#071126';c.beginPath();
  c.moveTo(65,680);c.lineTo(65,157);c.quadraticCurveTo(65,122,96,122);c.lineTo(177,122);c.stroke();
  c.fillStyle='#030a17';c.fillRect(136,115,66,10);
  c.fillStyle='#fff2bd';c.fillRect(144,125,54,6);
  glow(c,171,126,125,113,'#ffa93c55');glow(c,171,126,65,30,'#ffba55aa');
  glow(c,171,126,42,10,'#fff6bacc');
  return c.canvas;
}

export function nightDrive(root) {
  const canvas=root.querySelector('.road'), c=canvas.getContext('2d',{alpha:false});
  const tree=palm(), pine=cypress(), light=lamp(), car=new Image();
  car.src=new URL('./coupe.svg',import.meta.url);
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let w,h,skyline,land,road,unit,route=0,travel=0,frame,last=0,steer=0,target=0;
  let running=!motion.matches,visible=false,context,analyser,bins,beat=0;
  const audio=root.querySelector('audio');

  // Only attach the analyser on an actual user play gesture.
  function listen(){
    if(!window.AudioContext)return;
    try {
      if (!context){
        context=new AudioContext();
        analyser=context.createAnalyser();
        analyser.fftSize=1024;
        analyser.smoothingTimeConstant=.62;
        bins=new Uint8Array(analyser.frequencyBinCount);
        analyser.connect(context.destination);
        context.createMediaElementSource(audio).connect(analyser);
      }
      if(context.state!=='running')context.resume().catch(()=>{});
    } catch { analyser=null; }
  }

  function draw() {
    if(!land)return;
    c.drawImage(land,0,0);
    const bend=Math.sin(travel*.28)*unit*.105;
    const x=(t,side)=>w/2+bend*(1-t)**2+road*t*side;
    const y=t=>skyline+(h-skyline)*t;
    const bands=40;
    function strip(l,r,color,start=0,end=1,steps=bands){
      c.beginPath();
      for(let i=0;i<=steps;i++){
        const t=start+(end-start)*i/steps;
        c.lineTo(x(t,l),y(t));
      }
      for(let i=steps;i>=0;i--){
        const t=start+(end-start)*i/steps;
        c.lineTo(x(t,r),y(t));
      }
      c.fillStyle=color;c.fill();
    }
    c.fillStyle=fade(c,skyline,h*.27,['#03112600','#031126']);
    c.fillRect(0,skyline,w,h-skyline);
    strip(-1.24,1.24,fade(c,skyline,h-skyline,['#5a4b54','#192038','#141d35','#0b1832','#051124']));
    strip(-1,1,fade(c,skyline,h-skyline,['#7a6370','#303450','#17233f','#101b34','#091630']));
    for(const s of [-1,1]){
      strip(s*.975,s*.998,'#ffc87d');
      strip(s*1.012,s*1.025,'#f2ac6060');
      strip(s*1.05,s*1.21,'#0a132a');
      strip(s*1.05,s*1.07,'#fdcb8a');
      strip(s*1.12,s*1.135,'#a67d62');
      strip(s*.57,s*.72,'#8196be0e');
      strip(s*.24,s*.28,'#020a1c40');
    }
    // The same distance projection controls markings, lamps, palms and their reflections.
    for(let j=84;j>=0;j--){
      const z=1+(j-(travel%1))*.42,t=1/z;
      const end=Math.min(1,1/(z-.17));
      if(t>1.7)continue;
      for(const side of [-1,1]){
        strip(side*.33-.012,side*.33+.012,'#ece7d8c9',t,end,1);
        const postX=x(t,side*1.17),postY=y(t);
        if(postX< -unit*t*.25||postX>w+unit*t*.25)continue;
        c.fillStyle='#0c1426';c.fillRect(postX-3*t,postY-h*.095*t,6*t,h*.1*t);
        c.fillStyle='#ffc069';c.fillRect(postX-3*t,postY-h*.09*t,8*t,h*.012*t);
        if(j>45)continue;
        const phase=(j+Math.floor(travel))%12;
        const isLight=route!==2 && phase%4===0;
        const isTree=route===0 && phase%6===(side<0?2:3);
        if(route===2 && side===1 && phase%3===1){
          const tx=x(t,1.48),height=t*unit*(.61+.11*Math.cos(phase));
          c.drawImage(pine,tx-height*.1,postY-height,height*.2,height);
        }
        if(isLight||isTree){
          const sprite=isLight?light:tree;
          const scale=t*Math.min(h*1.33,Math.max(unit,h*.67))/660*(isLight ? .95:1.01);
          const px=x(t,side*(isLight?1.15:1.47));
          c.save();c.translate(px,postY);c.scale(-side*scale,scale);
          c.drawImage(sprite,isLight?-65:-238,-sprite.height);
          c.restore();
          if(isLight){
            glow(c,x(t,side*.84),postY,unit*t*(.16+.06*beat),h*t*(.18+.1*beat),'#ffbd6b44');
            glow(c,x(t,side*.87),postY,unit*t*.036,h*t*.28,'#ffce8033');
          }
        }
      }
    }
    // The guardrails sit in front of the roadside scenery.
    for(const s of [-1,1]){
      const rail=(a,b,color)=>{
        c.beginPath();
        for(let i=0;i<=bands;i++){
          const t=i/bands;
          c.lineTo(x(t,s*1.17),y(t)-a*h*t);
        }
        for(let i=bands;i>=0;i--){
          const t=i/bands;
          c.lineTo(x(t,s*1.17),y(t)-b*h*t);
        }
        c.fillStyle=color;c.fill();
      };
      rail(.086,.067,'#080f24');rail(.086,.081,'#f7ba79');rail(.046,.041,'#c79b7b');
    }
    glow(c,x(0,0),skyline,unit*.17,h*.065,'#ffd38f90');
    const size=Math.min(w*.49,h*.365);
    const cx=x(.41,0)+steer*Math.min(w*.19,road*.22);
    const cy=skyline+(h-skyline)*(root.classList.contains('has-music') ? .407:.473);
    c.save();c.translate(cx,cy);
    glow(c,0,0,size*.68,size*.13,'#00030afd');
    for(const s of [-1,1]){
      glow(c,s*size*.31,-size*.17,size*.3,size*.16,'#fff1bf40');
      c.save();c.translate(s*size*.33,0);c.transform(1,0,s*.6,1,0,0);
      c.globalAlpha=.55+beat*.43;
      glow(c,0,size*.13,size*.15,size*.48,'#ff392982');
      glow(c,0,size*.07,size*.045,size*.37,'#fc5a405e');c.restore();
    }
    if(car.naturalWidth)c.drawImage(car,-size/2,-size*.417,size,size*260/600);
    for(const s of [-1,1]){
      const tx=size*.305*s,ty=-size*.192;
      glow(c,tx,ty,size*(.21+beat*.08),size*(.057+beat*.03),'#ff322dbb');
      glow(c,tx,ty,size*.29,size*.014,'#ffdcc2ce');
    }
    c.restore();
    if(route===1){
      c.fillStyle='#c5def688';
      const rand=random(40);
      for(let i=0;i<w*.28;i++){
        const v=rand(),a=rand()*w,b=(rand()*h+travel*h*(.6+v*.4))%h;
        c.fillRect(a,b,.8,v*unit*.012);
      }
    }
  }
  function layout(){
    if(!canvas.clientWidth||!canvas.clientHeight)return;
    const scale=Math.min(devicePixelRatio,2,Math.sqrt(2200000/(canvas.clientWidth*canvas.clientHeight)));
    w=canvas.width=Math.round(canvas.clientWidth*scale);
    h=canvas.height=Math.round(canvas.clientHeight*scale);
    skyline=h*(w<h ? .49:.505);
    unit=Math.min(w,h*1.6);
    road=Math.min(h*1.35,w*.99);
    land=backdrop(w,h,skyline,route);
    draw();
  }
  function tick(t){
    frame=0;
    if(!visible || document.hidden || !running)return;
    const elapsed=Math.min(75,t-last);
    if(elapsed>=1000/34){
      last=t;
      let bass=0;
      if(analyser && !audio.paused && !audio.muted){
        analyser.getByteFrequencyData(bins);
        bass=Math.max(...bins.subarray(1,6))/255;
      }
      beat=Math.max(beat*.8,bass**3);
      travel+=elapsed*((audio.paused ? .00105:.00156)+beat*.00063);
      steer+=(target-steer)*.12;
      draw();
    }
    frame=requestAnimationFrame(tick);
  }
  function schedule(){
    if(!frame && visible && running && !document.hidden) frame=requestAnimationFrame(tick);
  }
  if('ResizeObserver' in window)new ResizeObserver(layout).observe(canvas);
  else {layout();window.addEventListener('resize',layout)}
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;schedule()}).observe(canvas);
  document.addEventListener('visibilitychange',schedule);
  car.onload=draw;
  const stop=root.querySelector('.drive-motion');
  function setMotion(value){
    running=value;
    stop.setAttribute('aria-pressed',String(!running));
    schedule();
  }
  setMotion(running);
  stop.onclick=()=>setMotion(!running);
  motion.addEventListener('change',()=>setMotion(!motion.matches));
  canvas.onpointerdown=canvas.onpointermove=e=>{
    if(e.pointerType==='touch' && !e.buttons)return;
    target=Math.max(-1,Math.min(1,(e.offsetX/canvas.clientWidth-.5)*2));
    if(!running){steer=target;draw()}
  };
  canvas.onpointerleave=()=>{target=0};
  return {listen,scene(i){route=i;layout()}};
}
