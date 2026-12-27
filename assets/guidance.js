(() => {
  const scopes=[...document.querySelectorAll('body > .lang')];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let step=0;
  function move(n) {
    const previous=step;
    step=Math.max(0,Math.min(4,n));
    for (const scope of scopes) {
      const map=scope.querySelector('.journey');
      map.querySelectorAll('.pin').forEach((el,i)=>el.setAttribute('aria-pressed',String(step===i)));
      const paths=map.querySelectorAll('.chart-map path');
      paths.forEach((path,i)=>path.classList.toggle('crossed',i<step));
      if(previous!==step && !reduced.matches && map.offsetWidth){
        const svg=map.querySelector('svg');
        svg.querySelector('circle')?.remove();
        const cursor=document.createElementNS(svg.namespaceURI,'circle');
        cursor.setAttribute('r','12');cursor.setAttribute('stroke','#081b39');cursor.setAttribute('fill','#fff1bc');
        svg.append(cursor);
        const a=Math.min(previous,step),b=Math.max(previous,step);
        const route=[...paths].slice(a,b).map(p=>[p,p.getTotalLength()]);
        const start=performance.now();
        function sail(now){
          if(!cursor.isConnected)return;
          const t=Math.min(1,Math.max(0,(now-start)/(500+150*(b-a-1))));
          const d=(step>previous?t:1-t)*route.length;
          const i=Math.min(route.length-1,Math.floor(d));
          const point=route[i][0].getPointAtLength((d-i)*route[i][1]);
          cursor.setAttribute('cx',point.x);cursor.setAttribute('cy',point.y);
          if(t<1)requestAnimationFrame(sail);else cursor.remove();
        }
        requestAnimationFrame(sail);
      }
      map.querySelectorAll('article').forEach((panel,i)=>{
        panel.hidden=i!==step;
        if (!panel.hidden && !reduced.matches) panel.animate([{opacity:.35},{opacity:1}],{duration:320});
      });
      map.querySelector('.sail span').textContent=(step+1)+' / 5';
      const next=map.querySelector('[data-next]');
      const finish=map.querySelector('.sail a');
      const lastFocused=next===document.activeElement;
      next.hidden=step===4;
      finish.hidden=!next.hidden;
      if (lastFocused && next.hidden) finish.focus({preventScroll:true});
      map.querySelector('[data-prev]').disabled=step===0;
    }
  }
  const format=(n,el)=>new Intl.NumberFormat(el?'el-GR':'en-GB',{maximumFractionDigits:1,useGrouping:'always'}).format(n);
  function calculate(scope){
    const el=scope.lang==='el';
    const [income,rent,saving]=[...scope.querySelectorAll('[data-money]')].map(input=>input.value===''?null:input.valueAsNumber);
    const out=scope.querySelector('.money-result');
    let result='';
    if ([income,rent,saving].some(v=>v!==null && (!Number.isFinite(v)||v<0||v>1000000)) || income===0) {
      result=el?'Έλεγξε τα ποσά σου.':'Check the amounts entered.';
    } else {
      if (income && rent!==null) {
        const share=format(100*rent/income,el);
        result=el?'Το νοίκι απορροφά το '+share+'% του μισθού σου. ':'Rent takes '+share+'% of your pay. ';
      }
      if (saving!==null && rent>0) {
        const months=format(12*saving/rent,el);
        result+=el?'Σε έναν χρόνο βάζεις στην άκρη €'+format(12*saving,el)+', δηλαδή '+months+' μηνιαία νοίκια.':'A year of savings adds up to €'+format(12*saving,el)+', equivalent to '+months+' months of rent.';
      } else if(saving!==null) result+= (el?'Ετήσια αποταμίευση €':'Annual savings €')+format(12*saving,el)+'.';
      if(income && rent+saving>income) result+=el?' Το σύνολο ξεπερνά τον μισθό σου.':' The total exceeds your pay.';
    }
    out.textContent=result;
  }
  const comparisonFields=['[data-hypo]','[data-years]'];
  function savings(){
    for(const scope of scopes){
      const el=scope.lang==='el';
      const price=Number(scope.querySelector('.plan--core [data-price]').textContent.slice(1));
      const tuition=[...scope.querySelectorAll('[data-tuition]')].map(total=>Number(total.textContent.slice(1)));
      scope.querySelector('[data-tuition-gap]').textContent=tuition.map(cost=>'€'+(cost-price)).join('–');
      const rate=scope.querySelector('[data-hypo]');
      if(rate.dataset.base!==String(price)){
        rate.dataset.base=price;
        rate.replaceChildren(...[89,129,199,249].filter(n=>n>price).slice(0,3).map(n=>new Option('€'+n+(el?'/μήνα':'/mo'),n)));
      }
      const total=format((Number(rate.value)-price)*12*scope.querySelector('[data-years]').value,el);
      scope.querySelector('.saving-result').textContent=el?'Εσύ μένεις στα €'+price+'/μήνα. Γλιτώνεις €'+total+'.':'You stay at €'+price+'/month and save €'+total+'.';
    }
  }
  for (const scope of scopes){
    scope.querySelectorAll('[data-stop]').forEach(btn=>btn.onclick=()=>move(+btn.dataset.stop));
    scope.querySelector('[data-next]').onclick=()=>move(step+1);
    scope.querySelector('[data-prev]').onclick=()=>move(step-1);
    scope.querySelectorAll('[data-money]').forEach(input=>input.oninput=()=>{
      for(const target of scopes){
        if(scope!==target) target.querySelector('[data-money='+input.dataset.money+']').value=input.value;
        calculate(target);
        if(input.dataset.money==="rent")target.querySelector(".race-slider").dispatchEvent(new Event("input"));
      }
    });
    const details=scope.querySelector('.personal');
    details.ontoggle=()=>{if(scope.offsetWidth) scopes.forEach(s=>s.querySelector('.personal').open=details.open)};
    for (const selector of comparisonFields) {
      const field=scope.querySelector(selector);
      field.onchange=()=>{scopes.forEach(s=>s.querySelector(selector).value=field.value);savings()};
    }
    scope.querySelectorAll('[data-chapter]').forEach(button=>button.onclick=()=>{
      const dialog=scope.querySelector('.cinema'),video=dialog.querySelector('video');
      dialog.showModal();
      const seek=()=>{video.currentTime=Number(button.dataset.chapter)};
      if(video.readyState) seek();
      else video.addEventListener("loadedmetadata",seek,{once:true});
      video.play().catch(()=>{});
    });
  }
  // History navigation can restore the controls after the initial render.
  window.addEventListener('pageshow',()=>requestAnimationFrame(()=>{
    const current=scopes.find(scope=>scope.lang===document.documentElement.lang);
    for (const selector of comparisonFields) {
      const value=current.querySelector(selector).value;
      for (const scope of scopes) scope.querySelector(selector).value=value;
    }
    savings();
  }));
  document.addEventListener('campaignchange',savings);
  move(0); savings();
})();

// Show the final step as it enters the viewport. The public question is a demo only.
(() => {
  const locks = document.querySelectorAll('.study-steps li:last-child .study-art');
  if ('IntersectionObserver' in window) {
    const reveal = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.closest('.assessment').classList.add('unlocked');
        reveal.unobserve(entry.target);
      }
    }, {threshold:.8});
    locks.forEach(lock => reveal.observe(lock));
  } else {
    locks.forEach(lock => lock.closest('.assessment').classList.add('unlocked'));
  }

  const examples = document.querySelectorAll('.syllabus');
  function answer(percent) {
    const amount = 80 * (100 + percent) / 100;
    const correct = amount === 100;
    for (const example of examples) {
      const greek = example.closest('.lang').lang === 'el';
      example.querySelectorAll('.answers button').forEach(button => {
        button.setAttribute('aria-pressed', String(parseInt(button.textContent,10) === percent));
        if (correct) button.setAttribute('aria-disabled','true');
      });
      const message = example.querySelector('.explain');
      if (!correct) {
        message.textContent = greek
          ? 'Με άνοδο '+percent+'% φτάνεις στα €'+amount+'. Ξαναδοκίμασε. Τι ποσοστό των €80 είναι τα €20 που θέλεις να ανακτήσεις;'
          : 'A '+percent+'% rise takes you to €'+amount+'. Try again. What percentage of €80 is the €20 you need to recover?';
        continue;
      }
      example.classList.add('solved');
      example.querySelector('[data-rise]').textContent = '+'+percent+'%';
      example.querySelector('.sample-label span').textContent = greek ? 'Πέρασες τη δοκιμή!' : 'Sample passed!';
      message.textContent = greek
        ? 'Σωστά! Χρειάζεσαι €20 πάνω στα €80. Άρα €20 ÷ €80 = 25%.'
        : 'Correct! You need €20 on top of €80. That’s €20 ÷ €80 = 25%.';
      example.querySelector('.passed-note').hidden = false;
    }
  }
  document.querySelectorAll('.answers button').forEach(button => {
    button.addEventListener('click', () => {
      if (!button.hasAttribute('aria-disabled')) answer(parseInt(button.textContent,10));
    });
  });
})();
