/* The engraving is a CSS layer. Only the two winter scenes need canvas. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = reduce.matches;
  const tau = Math.PI * 2;
  const fraction = x => x - Math.floor(x);
  const sparks = Array.from({length:112}, (_,i) => {
    const angle = i * 2.39996 + Math.random() * .06;
    const radius = Math.sqrt(1 - (i / 112) ** 2) * (.8 + Math.random() * .2);
    return {x: Math.cos(angle) * radius, y: Math.sin(angle) * radius,
      life: .64 + Math.random() * .36, seed: Math.random()};
  });

  function scene(opening) {
    const layer = opening.querySelector('.landscape');
    const canvas = layer.querySelector('canvas');
    const button = opening.querySelector('.motion');
    const headline = opening.querySelector('.headline');
    const ctx = canvas.getContext('2d');
    let visible = false, last = 0, frame = 0, time = 0;
    let width, height, season, effects, clearSky;

    // Short warm trails lose speed as the embers fall. Place each burst inside
    // the sky, outside the type and away from the Acropolis.
    function burst(x, y, radius, age) {
      if (age < 0 || age > 1) return;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(radius, radius);
      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(0,0,0,0,0,.74);
      glow.addColorStop(0,'#ffbf6c66');
      glow.addColorStop(1,'#ff8a3000');
      ctx.fillStyle = glow;
      ctx.globalAlpha = (1-age) ** 3;
      ctx.fillRect(-1,-1,2,2);
      ctx.lineCap = 'round';
      const spread = t => 1 - Math.exp(-t * 4.1);
      const end = spread(age);
      for (const s of sparks) {
        const fade = (1 - age/s.life) * Math.min(1,age*12);
        if (fade <= 0) continue;
        const intensity = fade * (.65 + .35*Math.sin(20*age + 37*s.seed));
        const tail = Math.max(0,age-(.07+.19*s.seed));
        const px = s.x*end, py = s.y*end + .61*age*age;
        ctx.lineWidth = Math.max(.007, .8/radius);
        ctx.globalAlpha = .82*intensity;
        ctx.strokeStyle = '#ffb95d';
        ctx.beginPath();
        ctx.moveTo(s.x*spread(tail),s.y*spread(tail)+.61*tail*tail);
        ctx.quadraticCurveTo(px,py-.68*age*(age-tail),px,py);
        ctx.stroke();
        ctx.globalAlpha = intensity;
        ctx.fillStyle = '#fff1cd';
        ctx.beginPath();
        ctx.arc(px,py,Math.max(.006,.66/radius),0,tau);
        ctx.fill();
      }
      ctx.restore();
    }

    function draw() {
      if (!effects) return;
      ctx.clearRect(0,0,width,height);
      if (season === 'newyear') {
        const portrait = width <= height || (width <= 900 && height > 500);
        const size = Math.min(width * .105,height * .185);
        const t = time % 10;
        if (portrait) {
          const y = clearSky * .45;
          const r = Math.min(size,clearSky*.35);
          burst(width*.19,y,r,((t+1)%10)/4.2);
          burst(width*.82,y,r*.89,(t-4)/4.2);
        } else {
          burst(width*.84,height*.386,size,((t+1.38)%10)/4.7);
          burst(width*.746,height*.489,size*.46,((t+.45)%10)/3.8);
          burst(width*.138,height*.43,size*.83,(t-3.65)/4.4);
          burst(width*.205,height*.345,size*.42,(t-4.7)/3.6);
        }
      } else {
        ctx.fillStyle = '#fffbef';
        for (const s of sparks) {
          const v = fraction(s.y+time*s.life/17);
          const u = fraction(s.x+.025*Math.sin(3*s.seed+time*.48)+.07*v);
          ctx.globalAlpha = Math.sin(v*Math.PI)*(.18+.46*s.seed)*(u>.22 && u<.78 ? .35 : 1);
          ctx.beginPath();
          ctx.arc(u*width,v*height,Math.max(.6,Math.min(width/920,2)*s.life),0,tau);
          ctx.fill();
        }
      }
    }
    function tick(stamp) {
      frame = requestAnimationFrame(tick);
      if (stamp-last < 32) return;
      time += Math.min(.08,(stamp-last)/1000);
      last = stamp;
      draw();
    }
    function sync() {
      cancelAnimationFrame(frame);
      button.setAttribute('aria-pressed',String(paused));
      const playing = visible && !document.hidden && !paused && !document.querySelector('dialog[open]');
      layer.classList.toggle('playing',playing);
      if (playing && effects) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }
    function resize() {
      season = document.documentElement.dataset.season;
      width = layer.clientWidth;
      height = layer.clientHeight;
      clearSky = headline.offsetTop;
      // Allow for extra lines on narrow screens and after changing language.
      const gap = Math.max(16, Math.min(48, height * .045));
      layer.style.setProperty('--clearance', (clearSky + headline.offsetHeight + gap) + 'px');
      effects = width && height && ctx && (season === 'newyear' || season === 'christmas');
      if (effects) {
        const ratio = Math.min(2, devicePixelRatio, 4320/width);
        canvas.width = Math.round(width*ratio);
        canvas.height = Math.round(height*ratio);
        ctx.setTransform(ratio,0,0,ratio,0,0);
        draw();
      } else {
        canvas.width = canvas.height = 0;
      }
      sync();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(layer);
    observer.observe(headline);
    new IntersectionObserver(([entry]) => {visible=entry.isIntersecting;sync()}).observe(opening);
    document.addEventListener('campaignchange',resize);
    document.addEventListener('visibilitychange',sync);
    document.addEventListener('motionchange',sync);
    document.querySelectorAll('dialog').forEach(d=>d.addEventListener('toggle',sync));
    button.addEventListener('click',()=>setPaused(!paused));
    resize();
  }
  function setPaused(value) {
    paused=value;
    document.dispatchEvent(new Event('motionchange'));
  }
  reduce.addEventListener('change',e=>setPaused(e.matches));
  document.querySelectorAll('.opening').forEach(scene);
})();
