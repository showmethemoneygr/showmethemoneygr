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
    timer.append(invite);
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
  if (/^#(faq|compare|curriculum|lessons|progress|discord|practice|anestis|free|core|elite|standard|full|pricing)-(el|en)$/.test(location.hash)) {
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
      ctaFree:'Μπες δωρεάν στο Discord →',
      ctaCore:'Δες τι περιλαμβάνει το Core →',
      combos:{
        'zero:time':{ans:"Κάθε πρωί βρίσκεις μία άσκηση που σου παίρνει λιγότερο από 30 λεπτά. Σήμερα μπορεί να εξηγήσεις τι άλλαξε σε ένα γράφημα. Αύριο δουλεύεις πάνω σε κάτι άλλο.",tier:'core'},
        'zero:budget':{ans:"Δοκίμασε πρώτα στο χαρτί. Γράψε ποια μετοχή θα διάλεγες, σε ποια τιμή και γιατί. Μετά δες τι θα είχε συμβεί χωρίς να έχεις ρισκάρει χρήματα.",tier:'free'},
        'zero:fear':{ans:"Ξεκίνα στο χαρτί με πραγματικές τιμές. Έτσι βλέπεις πόσο θα σου κόστιζε ένα λάθος. Με πραγματικά χρήματα υπάρχει πάντα ρίσκο.",tier:'free'},
        'zero:youtube':{ans:"Δύο άνθρωποι μιλούν για την ίδια μετοχή και διαφωνούν. Ποια στοιχεία στηρίζουν τη γνώμη του καθενός; Αυτό μαθαίνεις να ελέγχεις.",tier:'core'},
        'zero:free':{ans:"Μπες δωρεάν στο Discord, χωρίς κάρτα. Κάθε Κυριακή βρίσκεις στο Discord και τα σημαντικότερα νέα της εβδομάδας δωρεάν.",tier:'free'},

        'tried:time':{ans:"Μπορεί να κοιτάς το ίδιο γράφημα όλο το απόγευμα. Στην πρωινή άσκηση έχεις ένα συγκεκριμένο ερώτημα και τελειώνεις σε λιγότερο από 30 λεπτά.",tier:'core'},
        'tried:budget':{ans:"Αν κέρδισες €5 και πλήρωσες €4 σε προμήθειες, έμεινε €1 πριν από φόρους. Μάθε να υπολογίζεις το κόστος πριν δώσεις εντολή.",tier:'core'},
        'tried:fear':{ans:"Σκέψου μια αγορά που σου κόστισε. Ήξερες από πριν τι θα σε έκανε να πουλήσεις; Σου δείχνω πώς να δοκιμάσεις τον κανόνα σου στο χαρτί.",tier:'core'},
        'tried:youtube':{ans:"Ο ένας μιλάει για μερίσματα δεκαετίας κι ο άλλος για το αυριανό άνοιγμα. Μαθαίνεις να κρίνεις ποιο σκεπτικό ταιριάζει στον δικό σου στόχο.",tier:'core'},
        'tried:free':{ans:"Μπες δωρεάν στο Discord, χωρίς κάρτα, και ξανακοίτα μια αγορά που σε είχε μπερδέψει. Τι θα έλεγχνες σήμερα;",tier:'free'},

        'active:time':{ans:"Από τις μετοχές που παρακολουθείς, ποιες χρειάζονται την προσοχή σου σήμερα; Μάθε να μικραίνεις τη λίστα σου με κριτήρια που μπορείς να εξηγήσεις.",tier:'core'},
        'active:budget':{ans:"Τα €100 σε χαρτοφυλάκιο €500 είναι το 20%. Μαθαίνεις να βλέπεις πόσο επηρεάζει μια θέση το σύνολο.",tier:'core'},
        'active:fear':{ans:"Μπορείς να πουλήσεις στην τιμή που βλέπεις; Σου δείχνω πώς ελέγχω τη ρευστότητα μιας μετοχής στο ΧΑ.",tier:'core'},
        'active:youtube':{ans:"Δοκίμασε να στηρίξεις τη δική σου άποψη με ένα γράφημα. Στο Core και στο Elite ανεβάζεις την ανάλυσή σου στο Discord. Στο Elite μπορείς να τη συζητήσεις και ιδιωτικά μαζί μου.",tier:'core'},
        'active:free':{ans:"Μπες δωρεάν στο Discord, χωρίς κάρτα, και σύγκρινε τη μέθοδό μου με τη δική σου. Τι θα έκανες διαφορετικά;",tier:'free'},
      }
    },
    en:{
      ctaFree:'Join Discord for free →',
      ctaCore:'See what’s in Core →',
      combos:{
        'zero:time':{ans:"Each morning you get one exercise that takes under 30 minutes. Today you might explain a change on a chart. Tomorrow you try something different.",tier:'core'},
        'zero:budget':{ans:"Try it on paper first. Write down the stock, price and your reasoning. Then check what would have happened without risking money.",tier:'free'},
        'zero:fear':{ans:"Practise on paper with real prices. You’ll see what a mistake would have cost. Real money always carries risk.",tier:'free'},
        'zero:youtube':{ans:"Two people disagree about the same stock. What evidence does each have? That’s what you learn to check.",tier:'core'},
        'zero:free':{ans:"Join Discord for free, no card needed. You’ll also get the free Sunday recap of the week’s biggest market stories.",tier:'free'},

        'tried:time':{ans:"It’s easy to spend an afternoon staring at a chart. Each morning’s exercise gives you one thing to investigate in under 30 minutes.",tier:'core'},
        'tried:budget':{ans:"A €5 gain with €4 in fees leaves €1 before tax. Learn to work out the cost before placing an order.",tier:'core'},
        'tried:fear':{ans:"Think of a trade that cost you money. Had you decided what would make you sell? I’ll show you how to test that rule on paper.",tier:'core'},
        'tried:youtube':{ans:"One person talks about ten years of dividends. Another is looking at tomorrow’s open. Learn to tell which reasoning fits your goal.",tier:'core'},
        'tried:free':{ans:"Join Discord for free, no card needed, then revisit a trade that puzzled you. What would you check today?",tier:'free'},

        'active:time':{ans:"Which stocks on your watchlist need attention today? Learn how to narrow the list using criteria you can explain.",tier:'core'},
        'active:budget':{ans:"A €100 position is 20% of a €500 portfolio. Learn how to see the effect of one position on the whole.",tier:'core'},
        'active:fear':{ans:"Could you sell at the price you see? I’ll show you how I check liquidity on the Athens Exchange.",tier:'core'},
        'active:youtube':{ans:"Try backing up your view with a chart. Post your analysis on Discord in Core or Elite. Elite also lets you discuss it with me privately.",tier:'core'},
        'active:free':{ans:"Join Discord for free, no card needed, and compare my approach with yours. What would you do differently?",tier:'free'},
      }
    }
  };

  // Each row can lead the visitor to a plan and relevant FAQs.
  // Keep both translations in sync so switching languages preserves the answer.
  const relatedQuestions = {
    time:    ['discord','support'],
    budget:  ['lock','plans'],
    fear:    ['risk','advice'],
    youtube: ['support','personal'],
    free:    ['discord','access']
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
