/* Draw on top of the printing, using the panoramic illustration as the
   coordinate system. No scroll lock or background animation offscreen. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = reduce.matches;
  const tau = Math.PI * 2;
  const gold = '#ffdb90';
  const choose = (a, b) => a + Math.random() * (b - a);
  const fraction = value => value - Math.floor(value);
  const particles = Array.from({length:200}, () => ({
    u:Math.random(), v:Math.random(), speed:choose(.5,1.4), seed:choose(0,tau)
  }));

  function scene(opening) {
    const button = opening.querySelector('.motion');
    const canvas = opening.querySelector('canvas');
    const print = opening.querySelector('.panorama');
    const ctx = canvas.getContext('2d');
    if (!ctx) { button.hidden=true; return; }
    let width, height, bottom, total, scale;
    let frame = 0, visible = false, last = 0, time = 0, wind = 0, aim = 0;
    let season = document.documentElement.dataset.season;

    function size() {
      if (!opening.offsetWidth) return;
      const ratio = Math.min(2,devicePixelRatio || 1);
      width = canvas.clientWidth;
      total = canvas.clientHeight;
      height = print.clientHeight;
      bottom = print.offsetTop + print.clientHeight;
      scale = width/1374;
      canvas.width = Math.round(width*ratio);
      canvas.height = Math.round(total*ratio);
      ctx.setTransform(ratio,0,0,ratio,0,0);
      draw();
    }
    function line(x1,y1,x2,y2) {
      ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke();
    }
    function circle(x,y,r,filled = true) {
      ctx.beginPath(); ctx.arc(x,y,r,0,tau);
      if (filled) ctx.fill(); else ctx.stroke();
    }
    function clock() {
      ctx.save();
      ctx.translate(width*166/1374, bottom-height*306/569);
      ctx.scale(scale,height/569);
      ctx.fillStyle='#071936'; ctx.strokeStyle=gold;
      circle(0,0,141);
      ctx.lineWidth=2; circle(0,0,138,false);
      ctx.lineWidth=.9;
      [134,97,92,77,33,28].forEach(r=>circle(0,0,r,false));
      for (let n=0;n<60;n++) {
        ctx.rotate(tau/60);
        ctx.lineWidth=n%5===4?3:1;
        line(0,-90,0,n%5===4?-79:-86);
      }
      ctx.fillStyle=gold;ctx.font='bold 27px Georgia,serif';ctx.textAlign='center';ctx.textBaseline='middle';
      for (const numeral of ['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI']) {
        ctx.fillText(numeral,0,-114);
        ctx.rotate(tau/12);
      }
      ctx.lineWidth=2;
      for(let i=0;i<12;i++){ctx.rotate(tau/12);line(0,-32,4,-45);line(4,-45,0,-71);line(0,-71,-4,-45);line(-4,-45,0,-32);}
      ctx.lineWidth=7;line(0,5,0,-100);
      ctx.rotate(tau*Math.floor(time)/60);
      ctx.lineWidth=2;line(0,28,0,-89);
      circle(0,0,8);circle(0,18,4);
      ctx.restore();
    }
    function fireworks() {
      const centres = [[.905,.24],[.798,.35],[.96,.447],[.852,.475]];
      centres.forEach(([u,v],i) => {
        const t = fraction(time / 4.6 + i*.27);
        const radius = height * (.08 + (1-(1-t)**3) * (i ? .116 : .185));
        ctx.globalAlpha=Math.sin(t*Math.PI)**2;
        ctx.lineWidth=Math.max(.65,scale*1.45);
        for (let n = 0; n < 59; n++) {
          const p = particles[n];
          const x = Math.cos(n*2.4)*radius*p.speed;
          const y = Math.sin(n*2.4)*radius*p.speed + t*t*height*.115;
          line(u*width+x,v*height+y,u*width+x*.93,v*height+y*.93);
        }
      });
    }
    function weather() {
      const fall = season==='autumn';
      const count = (fall ? 17 : season==='oxiday'?58:160) * Math.min(1, width/1000);
      ctx.fillStyle = '#fff';
      for(let i=0; i<count; i++) {
        const p = particles[i];
        const y = fraction(p.v + time*p.speed/(fall?11:16));
        const x = fraction(p.u + .028*Math.cos(time*.63+p.seed+y) + y*.08 + wind*(p.speed-.4)*.065);
        const clear = x > .235 && x < .765 && y < .71;
        if (fall && clear) continue;
        ctx.globalAlpha = Math.sin(Math.PI*y) * (clear?.22:.76)*(.4+.42*p.speed);
        if (!fall) {
          circle(width*x,height*y,Math.max(.65,scale*p.speed*p.speed*1.85));
        } else {
          ctx.save(); ctx.translate(width*x,height*y);
          ctx.rotate(time*p.speed+p.seed);
          const size=Math.max(.51,scale)*p.speed;
          ctx.scale(size * Math.cos(time+p.seed),size);
          ctx.fillStyle=i%2?'#ffc165':'#d56728';
          ctx.beginPath();ctx.moveTo(-9,0);ctx.quadraticCurveTo(-3,-7,10,1);
          ctx.quadraticCurveTo(0,8,-9,0);ctx.fill();
          ctx.restore();
        }
      }
    }
    function reflections() {
      const summer = season === 'summer';
      ctx.strokeStyle='#fff2c1';
      for (let i=0; i<74; i++) {
        const p = particles[i];
        const x = (summer?.2:.29) + p.u*(summer?.49:.47);
        const y = (summer?.82:.90) + p.v*.08;
        const strength = Math.max(0, Math.cos(p.seed+time*(p.speed+1)));
        ctx.globalAlpha = strength * .7;
        line(x*width, y*height, x*width + (5+strength*18)*scale, y*height);
      }
    }
    function glints() {
      const spring = season==='easter';
      for (let i=0;i<52;i++) {
        const p=particles[i];
        const u = p.u < .5 ? p.u*.45 : 1-(1-p.u)*.45;
        const v = spring ? fraction(p.v - time*.045*p.speed) : p.v;
        const shine = Math.max(0,Math.cos(p.seed+time*.9*p.speed)) ** 9;
        const r = (.8+shine*5)*Math.max(.55,scale);
        const x=width*u, y=height*v;
        ctx.globalAlpha = shine*.88;
        line(x-r*.7,y,x+r*.7,y);
        line(x,y-r,x,y+r);
        circle(x,y,Math.max(.7,r*.28));
      }
    }
    function draw() {
      if (!width) return;
      ctx.clearRect(0,0,width,total);
      ctx.save();
      ctx.strokeStyle = ctx.fillStyle = gold;
      if (season==='newyear') clock();
      ctx.translate(0,bottom-height);
      if (season==='newyear') fireworks();
      if (season==='summer'||season==='march25') reflections();
      glints();
      ctx.restore();
      if (['christmas','autumn','oxiday'].includes(season)) {
        ctx.save(); weather(); ctx.restore();
      }
    }
    function tick(stamp) {
      frame = requestAnimationFrame(tick);
      if (stamp-last<30) return;
      time+=Math.min(.08,(stamp-last)/1000);
      wind+=(aim-wind)*.065;
      last=stamp;
      draw();
    }
    function sync() {
      cancelAnimationFrame(frame);
      button.setAttribute('aria-pressed',String(paused));
      if (visible && !document.hidden && !paused && !document.querySelector('dialog[open]')) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }
    opening.addEventListener('pointermove',e=>{aim=e.clientX/width*2-1;},{passive:true});
    opening.addEventListener('pointerleave',()=>{aim=0;});
    new ResizeObserver(size).observe(opening);
    new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();}).observe(opening);
    document.addEventListener('campaignchange', e=>{season=e.detail.id;size();});
    document.addEventListener('visibilitychange',sync);
    document.addEventListener('motionchange',sync);
    document.querySelectorAll('dialog').forEach(d=>d.addEventListener('toggle',sync));
    button.addEventListener('click',()=>setPaused(!paused));
    size();
    sync();
  }
  function setPaused(value) {
    paused=value;
    document.dispatchEvent(new Event('motionchange'));
  }
  reduce.addEventListener('change',e=>setPaused(e.matches));
  document.querySelectorAll('.opening').forEach(scene);
})();
