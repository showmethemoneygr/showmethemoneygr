(() => {
  const scopes=[...document.querySelectorAll('body > .lang')];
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
  savings();
})();

// The pricing cards and shared links can point straight inside the course.
(() => {
  function openMaterial(hash) {
    if (/^#(lessons|progress|discord)-(el|en)$/.test(hash)) {
      document.getElementById(hash.slice(1)).open = true;
    }
  }
  openMaterial(location.hash);
  addEventListener('hashchange', () => openMaterial(location.hash));
  document.querySelectorAll('a[href^="#lessons-"],a[href^="#progress-"],a[href^="#discord-"]').forEach(link => {
    link.addEventListener('click', event => {
      if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) openMaterial(link.hash);
    });
  });

  // Keep the same attempt and the localized feedback when the language changes.
  const examples = [...document.querySelectorAll('.syllabus')];
  examples.forEach(example => {
    example.querySelectorAll('.answers button').forEach((choice, index) => {
      choice.addEventListener('click', () => {
        if (choice.getAttribute('aria-disabled') === 'true') return;
        for (const panel of examples) {
          const options = panel.querySelectorAll('.answers button');
          const selected = options[index];
          for (const button of options) {
            button.setAttribute('aria-pressed',String(button === selected));
            if (selected.hasAttribute('data-correct')) button.setAttribute('aria-disabled','true');
          }
          panel.querySelector('.explain').textContent = selected.dataset.feedback;
        }
      });
    });
  });
})();
