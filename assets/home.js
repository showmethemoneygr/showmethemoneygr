(function(){
  const mail=SMTM.contactEmail;
  const plans={core:'Core', elite:'Elite', otoStd:'Standard Access', otoFull:'Full Access'};
  const checkoutButtons=[...document.querySelectorAll('.plan [data-cta]')];
  checkoutButtons.forEach(button=>button.dataset.label=button.firstChild.textContent);
  document.querySelectorAll('[data-discord="join"]').forEach(link=>{
    link.href=SMTM.free;
    link.target='_blank';
    link.rel='noopener noreferrer';
  });

  const opensAt = Date.parse(SMTM.paidOpensAt);
  const timers = [];
  let waiting = Date.now() < opensAt;
  let latestOffer;

  function openingDate(lang) {
    return new Intl.DateTimeFormat(lang === 'el' ? 'el-GR' : 'en-GB', {
      day:'numeric', month:'long', timeZone:'Europe/Athens'
    }).format(opensAt);
  }

  function addCountdown(button) {
    const scope = button.closest('.lang');
    const greek = scope.lang === 'el';
    const tier = button.closest('.plan').querySelector('h3').textContent;
    const date = openingDate(scope.lang);
    const labels = greek ? ['Ημέρες','Ώρες','Λεπτά','Δευτ.'] : ['Days','Hours','Minutes','Seconds'];
    const timer = document.createElement('div');
    timer.className = 'launch-clock';
    timer.tabIndex = -1;
    timer.innerHTML = `
      <time datetime="${SMTM.paidOpensAt}">
        <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">
          <rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>
        </svg>
      </time>
      <div role="timer">${labels.map(label => '<span><b></b>'+label+'</span>').join('')}</div>`;
    timer.querySelector('time').append(greek ? `Το ${tier} ανοίγει στις ${date}` : `${tier} opens on ${date}`);
    const invite = scope.querySelector('.headline [data-discord]').cloneNode(true);
    invite.classList.remove('buy');
    timer.append(invite, scope.querySelector('.plan--free .discord-path').cloneNode(true));
    button.before(timer);
    timers.push({timer,button,digits:timer.querySelectorAll('[role=timer] b')});
  }

  // One deadline for every plan, language and visitor, including tabs left open.
  let tick;
  function updateLaunch() {
    clearTimeout(tick);
    const remaining = opensAt - Date.now();
    if (remaining <= 0) {
      waiting = false;
      document.removeEventListener('visibilitychange', updateLaunch);
      window.removeEventListener('pageshow', updateLaunch);
      const active = document.activeElement;
      const action = active?.closest('[data-before-open]');
      applyOffer(latestOffer);
      if (action) {
        const replacement = action.parentElement.querySelector('a.btn[data-when-open]:not([hidden]), [data-when-open] .btn');
        replacement?.focus({preventScroll:true});
      }
      for (const {timer,button} of timers) {
        if (timer.contains(active)) button.focus({preventScroll:true});
        timer.remove();
      }
      timers.length = 0;
      return;
    }
    const s = Math.ceil(remaining / 1000);
    const units = [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60];
    timers.forEach(({digits}) => digits.forEach((digit,i) => {
      const value = String(units[i]).padStart(2,'0');
      if (digit.textContent !== value) digit.textContent = value;
    }));
    tick = setTimeout(updateLaunch, remaining % 1000 || 1000);
  }

  function setCheckouts(prices){
    document.querySelectorAll('.seat-modal[open]').forEach(modal=>modal.close());
    checkoutButtons.forEach(button=>{
      if(button.dataset.cta==='free')return;
      if (waiting) return;
      button.hidden=false;
      const plan=button.closest('.plan');
      const key=plan.querySelector('[data-price]').dataset.price;
      const amount=prices[key];
      const url=SMTM.checkout[key][amount];
      const el=button.closest('.lang').lang==='el';
      const subject=(el?'Σύνδεσμος πληρωμής για ':'Payment link for ')+plans[key]+' €'+amount;
      const destination=url
        ? url+'?locale='+(el?'el':'en')
        : 'mailto:'+mail+'?subject='+encodeURIComponent(subject);
      const note=plan.querySelector('.order-info small');
      if(!note.dataset.label)note.dataset.label=note.textContent;
      note.textContent=url?note.dataset.label:(el?'Ζήτησε σύνδεσμο πληρωμής με email.':'Request a payment link by email.');
      if(key==='elite'){
        button.href='#';
        button.dataset.destination=destination;
        return;
      }
      button.href=destination;
      button.rel='noopener noreferrer';
      button.target=url?'_blank':'_self';
      button.firstChild.textContent=url?button.dataset.label:(el?'Ζήτησε σύνδεσμο ':'Request link ');
    });
  }
  document.querySelectorAll('[data-mailto]').forEach(function(a){if(mail)a.href='mailto:'+mail});

  function showDiscount(previous, regular, amount, offer, lang) {
    const row = previous.parentElement;
    row.querySelectorAll('.discount-tag,.discount-note').forEach(node => node.remove());
    const saving = regular - amount;
    if (waiting || !offer.sale || saving <= 0) return;
    const tier = previous.dataset.was;
    const monthly = tier === 'core' || tier === 'elite';
    const greek = lang === 'el';
    const tag = document.createElement('span');
    tag.className = 'discount-tag';
    tag.textContent = '−' + Math.round(100 * saving / regular) + '%';
    row.append(tag);

    // The calendar returns noon UTC on the first regular-price day. Use the
    // preceding Athens calendar day, even if the seasonal artwork changes sooner.
    if (!offer.regularDate || (tier === 'elite' && SMTM.seatsTaken >= 10)) return;
    const lastDay = new Date(offer.regularDate);
    lastDay.setUTCDate(lastDay.getUTCDate() - 1);
    const until = lastDay.toLocaleDateString(greek ? 'el-GR' : 'en-GB', {
      day:'numeric', month:'long', timeZone:'Europe/Athens'
    });
    const note = document.createElement('span');
    note.className = 'discount-note';
    const value = document.createElement('strong');
    value.textContent = '€' + saving + (monthly ? (greek ? '/μήνα' : '/month') : '');
    if (greek) {
      note.append('Γλιτώνεις ', value, monthly ? ' με\u00a0εγγραφή έως ' : ' με\u00a0αγορά έως ', until, '.');
    } else {
      note.append(monthly ? 'Join by ' : 'Buy by ', until, ' to save ', value, '.');
    }
    row.append(note);
  }

  function applyOffer(offer) {
    document.documentElement.classList.toggle('sales-open', !waiting);
    const regular={core:89,elite:299,otoStd:497,otoFull:597};
    const current=offer.sale ? {core:49,elite:199,otoStd:297,otoFull:327} : regular;
    setCheckouts(current);
    ['en','el'].forEach(function(lang){
      var scope=document.querySelector('.lang-'+lang);if(!scope)return;
      scope.querySelector('[data-vault-difference]').textContent='€'+(current.otoFull-current.otoStd);
      var campaign=lang==='el' ? offer.heroEl : offer.heroEn;
      scope.querySelector('[data-plan-offer]').textContent=waiting
        ? (lang==='el' ? 'Οι εγγραφές ανοίγουν στις ' : 'Paid plans open on ')+openingDate(lang)+'.'
        : '';
      const closing=scope.querySelector('[data-closing]');
      if (offer.regularDate) {
        const when=offer.regularDate.toLocaleDateString(lang==='el'?'el-GR':'en-GB', {
          timeZone:'Europe/Athens',day:'numeric',month:'long',year:'numeric'
        });
        const price='€'+regular.core;
        closing.textContent=lang==='el'
          ? 'Από '+when+' το Core επιστρέφει στα '+price+'/μήνα για νέες εγγραφές.'
          : 'Core returns to '+price+'/month for new members on '+when+'.';
      } else closing.textContent=campaign;
      for(const [key,amount] of Object.entries(current)){
        scope.querySelectorAll('[data-price="'+key+'"]').forEach(price=>price.textContent='€'+amount);
        const previous=scope.querySelector('[data-was="'+key+'"]');
        previous.hidden=!offer.sale;
        previous.textContent='€'+regular[key];
        showDiscount(previous,regular[key],amount,offer,lang);
      }
    });
    var json=document.querySelector('script[type="application/ld+json"]');
    var schema=JSON.parse(json.textContent);
    var course=schema['@graph'].find(item=>item['@type']==='Course');
    course.offers.forEach(function(item){
      const key=Object.keys(plans).find(key=>plans[key]===item.name);
      const tier=current[key];
      if(!tier)return;
      item.price=String(tier);
      const available=SMTM.checkout[key][tier]&&(key!=='elite'||SMTM.seatsTaken<10);
      if (waiting) {
        item.availability = 'https://schema.org/OutOfStock';
        item.availabilityStarts = SMTM.paidOpensAt;
        return;
      }
      delete item.availabilityStarts;
      item.availability='https://schema.org/'+(available?'InStock':'OutOfStock');
    });
    json.textContent=JSON.stringify(schema);
  }
  Campaigns.watch(offer => {
    latestOffer = offer;
    applyOffer(offer);
  });
  if (waiting) {
    checkoutButtons.filter(button => button.dataset.cta !== 'free').forEach(addCountdown);
    document.addEventListener('visibilitychange', updateLaunch);
    window.addEventListener('pageshow', updateLaunch);
    updateLaunch();
  }

  /* Keep the shared lesson preview tied to the plan that opened it. */
  document.querySelectorAll('.cinema').forEach(dialog=>{
    const scope=dialog.closest('.lang');
    const video=dialog.querySelector('video');
    const vault=dialog.classList.contains('vault-player');
    if(vault) {
      // The course excerpt leads into practice. Plan previews keep their own action.
      const practice=scope.querySelector('.assessment a').cloneNode(true);
      practice.className='btn btn--gold try-example';
      practice.hidden=true;
      dialog.querySelector('.movie-foot').append(practice);
      const status=dialog.querySelector('[role=status]');
      video.addEventListener('error',()=>{status.hidden=false});
      video.addEventListener('playing',()=>{status.hidden=true});
    }
    scope.querySelectorAll(vault?'.course-sample, .vault-preview, .trial-play':'.watch').forEach(button=>{
      button.addEventListener('click',event=>{
        if (button.matches('a')) {
          if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
          event.preventDefault();
        }
        if(vault){
          const sample=button.classList.contains('course-sample');
          dialog.querySelector('.try-example').hidden=!sample;
          dialog.querySelector('[data-before-open]').hidden=sample;
          dialog.querySelector('[href^="#core-"]').hidden=!button.classList.contains('trial-play');
          dialog.querySelector('[href^="#full-"]').hidden=!button.classList.contains('vault-preview');
        }
        dialog.showModal();
        if(video.error)video.load();
        if(video.ended)video.currentTime=0;
        video.play().catch(()=>{ /* Native controls remain available. */ });
      });
    });
    dialog.addEventListener('close',()=>video.pause());
    dialog.addEventListener('click',event=>{
      if(event.target===dialog||event.target.closest('a'))dialog.close();
    });
  });

  /* language */
  const greekTitle = document.title;
  function rememberPosition(from, to){
    const landmarks = 'section, .library, .library details, .syllabus, .prices, .model, .counsel, .reply, .tier-picker, .plan, .lock-demo, .core-value, .questions details, footer';
    const before = [...from.querySelectorAll(landmarks)];
    const after = to.querySelectorAll(landmarks);
    const index = before.findLastIndex(element => element.offsetHeight && element.getBoundingClientRect().top <= innerHeight * .32);
    const offset = index < 0 ? 0 : before[index].getBoundingClientRect().top;
    const atStart = scrollY === 0;
    return function(){
      if (atStart || index < 0) scrollTo({top:0, behavior:'instant'});
      else scrollBy({top:after[index].getBoundingClientRect().top-offset, behavior:'instant'});
    };
  }
  function setLang(l,scroll){
    const to=document.querySelector('.lang-'+l);
    const from=document.querySelector('.lang-'+document.documentElement.lang);
    const restore=scroll && rememberPosition(from,to);
    if (scroll) {
      const slider=to.querySelector('.race-slider');
      slider.value=from.querySelector('.race-slider').value;
      slider.dispatchEvent(new Event('input'));
      to.querySelector('.lock-demo').open=from.querySelector('.lock-demo').open;
      const material=from.querySelectorAll('.library details');
      to.querySelectorAll('.library details').forEach((item,i)=>item.open=material[i].open);
      const answers=from.querySelectorAll('.questions details');
      to.querySelectorAll('.questions details').forEach((detail,index)=>{
        detail.open=answers[index].open && !answers[index].classList.contains('is-closing');
        detail.classList.toggle('is-open',detail.open);
      });
    }
    document.body.classList.remove('en','el');document.body.classList.add(l);
    document.documentElement.lang=l==='el'?'el':'en';
    document.title=l==='el'?greekTitle:'Greek stock market lessons for beginners | ShowMeTheMoney.gr';
    try{sessionStorage.setItem('smtm-lang',l)}catch(e){}
    document.dispatchEvent(new Event('languagechange'));
    if(scroll){
      const hash=location.hash.replace(/-(el|en)$/, '-'+l);
      if(hash!==location.hash)history.replaceState(null,'',hash);
      restore();
      to.querySelector('.lang-btn').focus({preventScroll:true});
    }
    if(navs)onScroll();
  }
  // Land directly on shared sections, then restore smooth in-page navigation.
  if (/^#(faq|compare|curriculum|lessons|progress|practice|anestis|free|core|elite|standard|full|pricing)-(el|en)$/.test(location.hash)) {
    const style=document.documentElement.style;
    style.scrollBehavior='auto';
    addEventListener('pageshow',()=>requestAnimationFrame(()=>style.removeProperty('scroll-behavior')),{once:true});
  }
  var targetLang=location.hash.match(/-(el|en)$/);
  if(targetLang)setLang(targetLang[1]);
  else if(document.referrer.startsWith(location.origin+'/')){
    try{if(sessionStorage.getItem('smtm-lang')==='en')setLang('en')}catch(e){}
  }else{
    try{sessionStorage.removeItem('smtm-lang')}catch(e){}
  }
  addEventListener('hashchange',function(){
    const lang=location.hash.match(/-(el|en)$/)?.[1];
    if (!lang || lang===document.documentElement.lang) return;
    setLang(lang);
    document.getElementById(location.hash.slice(1))?.scrollIntoView({behavior:'instant'});
  });
  document.querySelectorAll('[data-setlang]').forEach(function(b){
    b.addEventListener('click',function(){setLang(b.dataset.setlang,true)});
  });

  /* Navigation and mobile checkout */
  var navs=document.querySelectorAll('.nav'),
      sections=[...document.querySelectorAll('.navlinks a[href^="#"]:not(.menu-free)')].map(function(link) {
        return {link:link, target:document.getElementById(link.hash.slice(1))};
      }),
      stickies=document.querySelectorAll('.sticky'),
      rafTick=false;
  function updateScroll(){
    rafTick=false;
    var y=scrollY||0;
    navs.forEach(function(n){
      n.classList.toggle('stuck',y>30);
      const headline=n.parentElement.querySelector('.headline');
      n.classList.toggle('past-headline',headline.getBoundingClientRect().bottom <= n.offsetHeight);
    });
    let active;
    for (const entry of sections) {
      if (entry.target.offsetWidth && entry.target.getBoundingClientRect().top <= innerHeight * .4) active = entry;
    }
    for (const entry of sections) {
      entry.link.classList.toggle('current', active === entry);
    }
    stickies.forEach(function(sticky){
      var show=false;
      if(innerWidth<=680 && sticky.parentElement.offsetWidth && y>innerHeight*.85){
        var pricing=sticky.parentElement.querySelector('[data-pricing-sec]').getBoundingClientRect();
        var closing=sticky.parentElement.querySelector('.final').getBoundingClientRect();
        var chart=sticky.parentElement.querySelector(".model").getBoundingClientRect();
        const course=sticky.parentElement.querySelector('.course').getBoundingClientRect();
        const mentor=sticky.parentElement.querySelector('.mentor').getBoundingClientRect();
        const faq=sticky.parentElement.querySelector('.faq').getBoundingClientRect();
        show=[course,mentor,chart,pricing,faq].every(rect=>rect.top>innerHeight || rect.bottom<0) && closing.top>innerHeight;
      }
      sticky.classList.toggle('show',show);
    });
  }
  function onScroll(){
    if(!rafTick){rafTick=true;requestAnimationFrame(updateScroll)}
  }
  addEventListener('scroll',onScroll,{passive:true});
  addEventListener('resize',onScroll,{passive:true});
  updateScroll();

  /* year */
  var yr=new Date().getFullYear();
  document.querySelectorAll('.yr').forEach(function(s){s.textContent=yr});

  /* FAQ disclosures */
  var reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  function setupSmoothAccordions(detailsList,singleOpen){
    detailsList.forEach(function(det){
      var sum=det.querySelector('summary'),
          wrap=det.querySelector('.acc-wrap');
      if(!sum||!wrap)return;
      function closeDet(d){
        var w=d.querySelector('.acc-wrap');
        if(!d.open||!w)return;
        if(d._anim){d._anim.cancel();d._anim=null}
        d.classList.remove('is-open');
        if(reducedMotion.matches){d.open=false;return}
        d.classList.add('is-closing');
        var h=w.offsetHeight;
        d._anim=w.animate(
          [{height:h+'px',opacity:1,transform:'translateY(0)'},
           {height:'0px',opacity:0,transform:'translateY(-6px)'}],
          {duration:300,easing:'cubic-bezier(0.22, 1, 0.36, 1)'}
        );
        d._anim.onfinish=function(){d.open=false;d.classList.remove('is-closing');w.style.height='';d._anim=null};
        d._anim.oncancel=function(){d.classList.remove('is-closing')};
      }
      function openDet(d){
        var w=d.querySelector('.acc-wrap');
        if(!w)return;
        if(d._anim){d._anim.cancel();d._anim=null}
        d.classList.remove('is-closing');
        d.open=true;d.classList.add('is-open');
        if(reducedMotion.matches)return;
        var targetH=w.scrollHeight;
        d._anim=w.animate(
          [{height:'0px',opacity:0,transform:'translateY(-8px)'},
           {height:targetH+'px',opacity:1,transform:'translateY(0)'}],
          {duration:380,easing:'cubic-bezier(0.22, 1, 0.36, 1)'}
        );
        d._anim.onfinish=function(){w.style.height='';d._anim=null};
      }
      sum.addEventListener('click',function(e){
        e.preventDefault();
        if(det.open&&!det.classList.contains('is-closing')){closeDet(det)}
        else{
          if(singleOpen){detailsList.forEach(function(other){if(other!==det&&other.open)closeDet(other)})}
          openDet(det);
        }
      });
    });
  }

  // A single turn represents the 365 days in the closing question.
  const elapsedObserver = new IntersectionObserver(entries=>{
    for (const entry of entries) {
      const dial=entry.target;
      if(reducedMotion.matches)continue;
      if(!entry.isIntersecting || entry.intersectionRatio<.15){
        cancelAnimationFrame(dial.frame);
        dial.querySelector('.year-figure').textContent='0';
        dial.querySelector('.elapsed').style.opacity=0;
        continue;
      }
      const number=dial.querySelector('.year-figure');
      const progress=dial.querySelector('.elapsed');
      const start=performance.now();
      function tick(now) {
        const fraction=reducedMotion.matches ? 1 : Math.min(1,Math.max(0,(now-start)/2150));
        const days=365 * (1 - (1-fraction)**2);
        number.textContent=Math.floor(days);
        progress.setAttribute('stroke-dasharray',days+' 365');
        progress.style.opacity=1;
        if (fraction<1) dial.frame=requestAnimationFrame(tick);
      }
      dial.frame=requestAnimationFrame(tick);
    }
  }, {threshold:.15});
  document.querySelectorAll('.year-dial').forEach(dial=>elapsedObserver.observe(dial));

  var RACE_STR={
    en:{yr:function(y){return '+'+y+(y===1?' yr':' yrs')},
        zero:'Same €10,000 today. Drag right to see what time does.',
        verdict:function(y,m){return 'In <b>'+y+(y===1?' year':' years')+'</b>, the investment would cover <b>'+m+'×</b> as much rent as the bank balance.'}},
    el:{yr:function(y){return '+'+y+(y===1?' έτος':' έτη')},
        zero:'Τα ίδια €10.000 σήμερα. Σύρε δεξιά για να δεις τη διαφορά.',
        verdict:function(y,m){return 'Σε <b>'+y+(y===1?' χρόνο':' χρόνια')+'</b>, η επένδυση θα κάλυπτε <b>'+m+' φορές</b> το νοίκι που θα κάλυπτε η κατάθεση.'}}
  };

  /* Answers by prior experience and concern. */
  var QUIZ_DATA={
    el:{
      ctaFree:'Δες τα δωρεάν μαθήματα →',
      ctaCore:'Δες τι περιλαμβάνει το Core →',
      combos:{
        'zero:time':{ans:"Πόση ώρα χάνεις ψάχνοντας ποιο βίντεο αξίζει να δεις; Εδώ αυτή τη δουλειά την έχω κάνει εγώ. Ξεκινάς από το μηδέν και κάθε μάθημα πατάει στο προηγούμενο. Ακόμα κι αν έχεις μόνο ένα τέταρτο σήμερα, αύριο ξέρεις ακριβώς πού συνεχίζεις.",tier:'core'},
        'zero:budget':{ans:"Για να μάθεις πώς κινείται μια μετοχή, πόσα χρήματα πρέπει να βάλεις; Ούτε ένα ευρώ. Μπορείς να σημειώσεις στο χαρτί τι θα αγόραζες σήμερα, σε ποια τιμή και γιατί. Αύριο η αγορά θα σου δείξει τι θα είχε συμβεί, χωρίς να έχεις βάλει σε κίνδυνο τα χρήματά σου.",tier:'free'},
        'zero:fear':{ans:"Λογικό να φοβάσαι. Θα έκανες το πρώτο σου μάθημα οδήγησης με Ferrari; Κι εγώ θα φοβόμουν.\n\nΓι’ αυτό σου δείχνω πρώτα πώς να κάνεις δοκιμές στο χαρτί με πραγματικές τιμές. Έτσι βλέπεις τι θα σου κόστιζε ένα λάθος χωρίς να χάσεις ούτε ευρώ. Με αληθινά χρήματα, ακόμα και με €10, υπάρχει ρίσκο.",tier:'free'},
        'zero:youtube':{ans:"Το καλό με το YouTube είναι ότι βρίσκεις τα πάντα. Το δύσκολο είναι πως δύο άνθρωποι που λένε ακριβώς τα αντίθετα μπορεί να ακούγονται εξίσου πειστικοί. Είναι σαν να φτιάχνεις ένα τεράστιο παζλ χωρίς να βλέπεις την εικόνα στο κουτί.\n\nΣτα μαθήματά μου σε καθοδηγώ βήμα βήμα από το μηδέν. Αν κάτι σε μπερδέψει, στο Core μπορείς να ρωτήσεις τους ειδικούς της ομάδας μου. Για κάθε ερώτηση παίρνεις μία απάντηση.",tier:'core'},
        'zero:free':{ans:"Πριν πληρώσεις, έχει νόημα να δεις αν σου ταιριάζει ο τρόπος που εξηγώ. Μπες στο Free χωρίς κάρτα και δες ένα μάθημα. Αν μετά μπορείς να το εξηγήσεις με δικά σου λόγια σε έναν φίλο, θα ξέρεις αν συνεννοούμαστε.",tier:'free'},

        'tried:time':{ans:"Μια μετοχή που κοιτάς κάθε πέντε λεπτά μπορεί να σου φάει όλο το απόγευμα. Τι περιμένεις όμως να αλλάξει για να πάρεις απόφαση; Θα σου δείξω πώς βάζω από πριν κανόνες για το τι ελέγχω και πότε αξίζει να ξανακοιτάξω.",tier:'core'},
        'tried:budget':{ans:"Αν από μια συναλλαγή κέρδισες €5 και πλήρωσες €4 σε προμήθειες, στην τσέπη σου έμεινε €1 πριν από φόρους. Όσο μικρότερο είναι το ποσό, τόσο περισσότερο μετράει αυτή η διαφορά. Θα σου δείξω πώς να κάνεις τον υπολογισμό πριν πατήσεις «αγορά».",tier:'core'},
        'tried:fear':{ans:"Αν έχεις ήδη χάσει χρήματα, καταλαβαίνω γιατί διστάζεις. Κι εγώ έχω πληρώσει ακριβά τα λάθη μου. Πάρε μια παλιά σου αγορά. Όταν μπήκες, ήξερες τι θα σε έκανε να πουλήσεις; Θα σου δείξω πώς να δοκιμάσεις έναν κανόνα εξόδου στο χαρτί, χωρίς να ξαναρισκάρεις χρήματα.",tier:'core'},
        'tried:youtube':{ans:"Μπορεί να έχεις μαζέψει πολλά σωστά κομμάτια του παζλ και πάλι να μη βγαίνει εικόνα. Ο ένας μιλάει για μέρισμα δεκαετίας κι ο άλλος για το αυριανό άνοιγμα. Φυσικά και διαφωνούν. Σου δείχνω πώς να βάλεις τα κομμάτια στη σειρά από την αρχή, για να ξέρεις πότε σε αφορά αυτό που ακούς.",tier:'core'},
        'tried:free':{ans:"Κράτα στο μυαλό σου μια αγορά που σε μπέρδεψε. Δες ένα δωρεάν μάθημα και γύρνα σ’ εκείνη την απόφαση. Υπάρχει κάτι που θα έλεγχνες σήμερα και τότε σου είχε ξεφύγει; Έτσι θα κρίνεις αν σου προσφέρω κάτι καινούργιο. Το Free δεν ζητάει κάρτα.",tier:'free'},

        'active:time':{ans:"Αν παρακολουθείς δεκαπέντε μετοχές, μάλλον ξέρεις πόσο εύκολα χάνεται ένα βράδυ. Πόσες από αυτές χρειάζονται πράγματι την προσοχή σου σήμερα; Θα δεις πώς ξεχωρίζω ποιες αξίζει να εξετάσω πιο προσεκτικά και ποιες αφήνω για άλλη μέρα.",tier:'core'},
        'active:budget':{ans:"Τα €100 μπορεί να φαίνονται λίγα. Σε χαρτοφυλάκιο €500, όμως, είναι το ένα πέμπτο των χρημάτων σου σε μία θέση. Θα σου δείξω πώς υπολογίζω τα ποσοστά για να βλέπεις τι σημαίνει κάθε κίνηση για ολόκληρο το χαρτοφυλάκιό σου.",tier:'core'},
        'active:fear':{ans:"Σου έχει τύχει να θέλεις να πουλήσεις και να μη βρίσκεις αγοραστή στην τιμή που βλέπεις στην οθόνη; Στο ΧΑ αυτό μπορεί να σου κοστίσει. Θα σου δείξω πώς ελέγχω τη ρευστότητα πριν αγοράσω και τι μπορεί να συμβεί αν χρειαστεί να βγεις γρήγορα.",tier:'core'},
        'active:youtube':{ans:"Δύο βίντεο για την ίδια μετοχή. Ο ένας αγοράζει, ο άλλος πουλάει. Πόσο καιρό σκοπεύει να την κρατήσει ο καθένας; Μια τέτοια ερώτηση μπορεί να εξηγήσει τη διαφωνία.\n\nΣτο Core μπορείς να ρωτήσεις την ομάδα μου πώς επηρεάζει ο χρονικός ορίζοντας μια απόφαση. Αν θέλεις να συζητήσουμε ιδιωτικά ένα παράδειγμα συναλλαγής και να κάνεις συμπληρωματικές ερωτήσεις, αυτό γίνεται μόνο στο Elite.",tier:'core'},
        'active:free':{ans:"Αφού επενδύεις ήδη, έχεις μέτρο σύγκρισης. Δες ένα δωρεάν μάθημα με τη δική σου μέθοδο στο μυαλό. Πού συμφωνούμε; Πού θα έκανες κάτι διαφορετικά και γιατί; Έτσι μπορείς να με κρίνεις πριν πληρώσεις. Δεν χρειάζεσαι κάρτα.",tier:'free'},
      }
    },
    en:{
      ctaFree:'See the free lessons →',
      ctaCore:'See what’s in Core →',
      combos:{
        'zero:time':{ans:"How much time do you spend deciding which video is worth watching? I’ve done that part for you. I’ve put the lessons in order so you can start from zero. Even if you’ve only got fifteen minutes today, you’ll know exactly where to pick up tomorrow.",tier:'core'},
        'zero:budget':{ans:"How much money do you need to see how a stock moves? Nothing. Write down what you’d buy today, the price and your reason. Tomorrow, the market will show you what would have happened without putting a cent of your savings at risk.",tier:'free'},
        'zero:fear':{ans:"Of course you’re nervous. Would you take your first driving lesson in a Ferrari? I’d be nervous too.\n\nThat’s why I show you how to practise on paper with real market prices first. You see what a mistake would have cost without losing a cent. Once you use real money, even €10, there’s risk.",tier:'free'},
        'zero:youtube':{ans:"The best thing about YouTube is that you can find everything. The catch is that two people saying opposite things can sound equally convincing. It’s like putting together a huge puzzle without seeing the picture on the box.\n\nI’ll take you through it step by step, starting from zero. If a concept trips you up, you can ask my team of experts in Core. You’ll get one answer per question.",tier:'core'},
        'zero:free':{ans:"You should know whether the way I explain things works for you before you pay. Join Free without a card and watch a lesson. Could you explain it to a friend in your own words afterwards? That’s a good way to tell whether we’re a fit.",tier:'free'},

        'tried:time':{ans:"Checking a stock every five minutes can eat up an entire afternoon. What would actually have to change for you to make a decision? I’ll show you how I decide what to check and when it’s worth looking again.",tier:'core'},
        'tried:budget':{ans:"If you made €5 on a trade and paid €4 in fees, you kept €1 before tax. The smaller your account, the more that difference matters. I’ll show you how to do that calculation before you hit buy.",tier:'core'},
        'tried:fear':{ans:"If you’ve lost money before, I get why you’re hesitant. I’ve paid dearly for my mistakes too. Think back to one of your trades. When you bought, did you know what would make you sell? I’ll show you how to test an exit rule on paper without risking more money.",tier:'core'},
        'tried:youtube':{ans:"You can have plenty of good puzzle pieces and still struggle to see the picture. One person is talking about ten years of dividends. The other is trading tomorrow’s open. Of course they disagree. I’ll show you how the pieces fit together so you can tell which argument applies to you.",tier:'core'},
        'tried:free':{ans:"Think of a trade that left you confused. Watch a free lesson, then go back to that decision. Is there something you’d check today that you missed back then? That’s a fair test of whether I can teach you something new. No card needed.",tier:'free'},

        'active:time':{ans:"If you follow fifteen stocks, you know how easily an evening disappears. How many actually need your attention today? I’ll show you how I narrow the list down to the companies worth a closer look and which ones I leave for another day.",tier:'core'},
        'active:budget':{ans:"€100 might sound small. In a €500 portfolio, that’s a fifth of your money in one position. I’ll show you how I use percentages to see what each decision means for your whole portfolio.",tier:'core'},
        'active:fear':{ans:"Ever tried to sell and found no buyers at the price on your screen? On the Athens exchange, that can get expensive. I’ll show you how I check liquidity before I buy and what can happen if you need to get out quickly.",tier:'core'},
        'active:youtube':{ans:"Two videos, one stock. One person buys, the other sells. How long does each plan to hold it? That one question might explain the disagreement.\n\nWith Core, you can ask my team how time horizons affect a decision. If you want to discuss a trade example with me privately and ask follow-up questions, that’s exclusive to Elite.",tier:'core'},
        'active:free':{ans:"You already have something to compare my approach with. Watch a free lesson with your own method in mind. Where do we agree? What would you do differently, and why? You can judge my reasoning before you pay. No card needed.",tier:'free'},
      }
    }
  };

  // Each row can lead the visitor to a plan and relevant FAQs.
  // Keep both translations in sync so switching languages preserves the answer.
  const relatedQuestions = {
    time:    ['access','support'],
    budget:  ['lock','plans'],
    fear:    ['risk','advice'],
    youtube: ['support','personal'],
    free:    ['access','plans']
  };
  const tables = [...document.querySelectorAll('[data-quiz]')].map(table => ({
    table, lang:table.dataset.quiz,
    response:table.querySelector('.reply'),
    faq:table.querySelector('.faq'),
    rows:[...table.querySelectorAll('details')]
  }));
  function respond(level, concern) {
    for (const {lang, response, faq, rows} of tables) {
      const data=QUIZ_DATA[lang];
      const result=data.combos[level+':'+concern];
      response.querySelector('[data-q-ans]').textContent=result.ans;
      const cta=response.querySelector('[data-q-cta]');
      cta.textContent=result.tier==='free'?data.ctaFree:data.ctaCore;
      cta.href='#'+result.tier+'-'+lang;

      // Preserve all questions, placing the two closest matches first.
      const order=relatedQuestions[concern];
      const matches=order.map(id=>rows.find(row=>row.dataset.topic===id));
      for (const row of rows) {
        row._anim?.cancel();
        row.open=false;
        row.classList.remove('is-open','is-closing');
      }
      faq.append(...matches,...rows.filter(row=>!matches.includes(row)));
    }
  }

  let level;
  function stage(n, active){
    for(const {table} of tables){
      for(const panel of table.querySelectorAll('[data-step]')){
        panel.hidden=Number(panel.dataset.step)!==n;
      }
    }
    const panel=active.querySelector('[data-step="'+n+'"]');
    panel.querySelector('[tabindex]').focus({preventScroll:true});
    if(!reducedMotion.matches)panel.animate([{opacity:.45},{opacity:1}],{duration:230});
    active.scrollIntoView({block:'start',behavior:reducedMotion.matches?'instant':'smooth'});
  }
  for(const {table} of tables){
    table.querySelectorAll('[data-level]').forEach(button=>{
      button.onclick=()=>{
        level=button.dataset.level;
        stage(2,table);
      };
    });
    table.querySelector('.back-level').onclick=()=>stage(1,table);
    table.querySelectorAll('[data-s2]').forEach(button=>{
      button.onclick=()=>{
        respond(level,button.dataset.s2);
        stage(3,table);
      };
    });
    table.querySelector('[data-q-reset]').onclick=()=>stage(2,table);
  }

  const charts=[...document.querySelectorAll('.prices')];
  function compareWage(value) {
    const label=(value>0?'+':'')+value+'%';
    charts.forEach(chart=>{
      const slider=chart.querySelector('input');
      slider.value=value;
      slider.setAttribute('aria-valuetext',label);
      chart.querySelector('output').value=label;
      const lang=chart.closest('.lang').lang;
      const days=10*(850/450)/(1+value/100);
      chart.querySelector('[data-days]').textContent=days.toLocaleString(lang==='el'?'el-GR':'en-GB',{
        minimumFractionDigits:1,maximumFractionDigits:1
      });
      chart.style.setProperty('--salary',value/2+'%');
    });
  }
  charts.forEach(chart=>{
    const slider=chart.querySelector('input');
    slider.addEventListener('input',()=>compareWage(slider.valueAsNumber));
  });
  compareWage(0);
  // Draw the comparison once, when the chart is visible.
  const chartObserver=new IntersectionObserver(entries=>{
    entries.forEach(({target,isIntersecting})=>{
      if (!isIntersecting) return;
      target.classList.add('shown');
      chartObserver.unobserve(target);
    });
  },{threshold:.15});
  charts.forEach(chart=>chartObserver.observe(chart));

  /* Elite interactive eligibility & open-spots check -> then reveals Claim your spot button */
  function initEliteCheck(scope,lang){
    const btn=scope.querySelector('.check-elite'),el=lang==='el';
    const modal=document.createElement('dialog');
    modal.className='seat-modal';
    modal.setAttribute('aria-label',el?'Θέση Elite':'Elite availability');
    modal.innerHTML='<form method="dialog"><button aria-label="'+(el?'Κλείσιμο':'Close')+'">×</button></form><div class="spinner"></div><p role="status"></p><a class="btn btn--gold" data-cta="elite" target="_blank" rel="noopener"></a>';
    scope.append(modal);
    const status=modal.querySelector('p'),link=modal.querySelector('a'),spin=modal.querySelector('.spinner');
    let timer;
    modal.onclose=()=>clearTimeout(timer);
    btn.onclick=e=>{
      e.preventDefault();
      if (waiting) return;
      spin.hidden=false;link.hidden=true;
      status.textContent=el?'Έλεγχος διαθεσιμότητας…':'Checking availability…';
      modal.showModal();
      timer=setTimeout(()=>{
        const open=Number.isInteger(SMTM.seatsTaken)&&SMTM.seatsTaken>=0&&SMTM.seatsTaken<10;
        spin.hidden=true;
        status.textContent=open?(el?'Σου βρήκα θέση!':'I found you a seat!'):(el?'Δεν υπάρχει διαθέσιμη θέση.':'No seats available.');
        link.href=open?btn.dataset.destination:'mailto:'+mail;
        link.target=link.protocol==='mailto:'?'_self':'_blank';
        link.textContent=open?(el?'Κλείσε τη θέση σου →':'Claim your seat →'):(el?'Λίστα αναμονής':'Join waitlist');
        if(open&&link.protocol==='mailto:')link.textContent=el?'Ζήτησε σύνδεσμο →':'Request link →';
        link.hidden=false;
      },reducedMotion.matches?0:1050);
    };
  }

  function initScope(scope,lang){
    setupSmoothAccordions(scope.querySelectorAll('.faq details'),false);
    initEliteCheck(scope,lang);

    /* concise €10,000 inflation race slider */
    var race=scope.querySelector('.race');
    if(race){
      var S=race.querySelector('.race-slider'),T=RACE_STR[lang];
      var START=10000,INF=1.03,GROW=1.15,RENT=800,MAX=40;
      var el=function(c){return race.querySelector('.'+c)};
      // Ten coins per stack. Keep partial coins proportional.
      function makeStacks(container) {
        const stacks = Array.from({length: MAX / 10}, function() {
          const stack = document.createElement('span');
          stack.className = 'coins';
          container.appendChild(stack);
          return Array.from({length:10}, function(_,index) {
            const coin = document.createElement('span');
            coin.className = 'coin';
            coin.style.bottom = (index * 8) + '%';
            stack.appendChild(coin);
            return coin;
          });
        });
        return function(months) {
          stacks.forEach(function(stack, i) {
            stack.forEach(function(coin, j) {
              const fraction = Math.max(0, Math.min(1, months - (10*i + j)));
              coin.style.setProperty('--fill', fraction);
            });
          });
        };
      }
      const displayCash = makeStacks(el('cash-blocks'));
      const displayInvested = makeStacks(el('inv-blocks'));
      const locale = lang==='el' ? 'el-GR' : 'en-GB';
      const fmt = new Intl.NumberFormat(locale, {maximumFractionDigits:0, useGrouping:'always'});
      const tenths = new Intl.NumberFormat(locale, {minimumFractionDigits:1, maximumFractionDigits:1});
      function euros(n){return '€' + fmt.format(n)}
      function render(){
        var y=+S.value;S.style.setProperty('--fill',(y/30*100)+'%');
        el('race-yr').textContent=T.yr(y);
        const amount=scope.querySelector("[data-money=rent]").valueAsNumber;
        RENT=amount>0 && amount<=1000000 ? amount : 800;

        var infl=Math.pow(INF,y),rent=RENT*infl;
        var cashReal=START/infl,invNom=START*Math.pow(GROW,y);
        var investedReal=invNom/infl;
        var lost=START-cashReal;
        el('cash-n').textContent=euros(cashReal);
        el('cash-lost').textContent=lost>=1?('−'+euros(lost)):'€0';
        el('inv-n').textContent=euros(investedReal);
        el('inv-gain').textContent='+'+euros(investedReal-START);
        el('cash-months').textContent=tenths.format(START/rent);
        el('inv-months').textContent=tenths.format(invNom/rent);
        // One coin per month until the larger balance needs more than 40 coins.
        // Rescale both sides together to preserve the ratio at the selected year.
        const unit=Math.max(1, invNom/(rent*MAX));
        displayCash(START / rent / unit);
        displayInvested(invNom / rent / unit);
        // Both portfolios pay the same future rent. Comparing a nominal
        // investment to discounted cash would count inflation twice.
        el('race-verdict').innerHTML=y===0 ? T.zero : T.verdict(y,tenths.format(invNom/START));
      }
      const hint=S.parentElement;
      const observer=new IntersectionObserver(entries=>{
        if(entries.some(e=>e.isIntersecting)){
          hint.classList.add('demo');observer.disconnect();
        }
      });
      observer.observe(hint);
      const stop=()=>{observer.disconnect();hint.classList.remove('demo')};
      S.addEventListener('pointerdown',stop);
      S.addEventListener('input',e=>{if(e.isTrusted||+S.value)stop();render()});
      const note=document.createElement('small');
      note.textContent=lang==='el'?'Υποθετική απόδοση 15% με ετήσιο ανατοκισμό και πληθωρισμό 3%. Υπάρχει κίνδυνος απώλειας.':'Illustration with 15% compounded annually and 3% inflation. Losses are possible.';
      race.append(note);
      render();
    }

  }

  var enScope=document.querySelector('.lang-en'),elScope=document.querySelector('.lang-el');
  initScope(enScope,'en');initScope(elScope,'el');
})();
