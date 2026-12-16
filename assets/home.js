(function(){
  if(window.SMTM&&SMTM.showReviews)document.body.classList.add('reviews-on');

  /* wire every CTA from the config; unset links stay inert */
  var C=(window.SMTM&&SMTM.urls)||{};
  var MAP={free:C.free,core:C.core,elite:C.elite,'oto-standard':C.otoStandard,
           'oto-full':C.otoFull,'free-final':C.freeFinal||C.free};
  document.querySelectorAll('[data-cta]').forEach(function(a){
    var key=a.dataset.cta,u=MAP[key];
    if(a.classList.contains('check-elite'))return; /* wired after eligibility check */
    if(u){a.href=u;a.target='_blank';a.rel='noopener'}
    else{a.addEventListener('click',function(e){e.preventDefault();
      console.warn('[SMTM] No URL set for "'+key+'". Add it in the config block at the top of index.html.')})}
  });
  var mail=(window.SMTM&&SMTM.contactEmail)||'';
  document.querySelectorAll('[data-mailto]').forEach(function(a){if(mail)a.href='mailto:'+mail});

  Campaigns.watch(function(offer) {
    var PR={
      en:{
        disc:{core:{p:'€49',was:'€89',deal:'Save 45%'},elite:{p:'€199',was:'€299',deal:'Save 33%'},
              otoStd:{p:'€297',was:'€497',deal:'One-time offer'},otoFull:{p:'€327',was:'€597',deal:'Only €30 more'}},
        norm:{core:{p:'€89',was:'',deal:'Full membership'},elite:{p:'€299',was:'',deal:'Direct mentorship'},
              otoStd:{p:'€497',was:'',deal:'One-time payment'},otoFull:{p:'€597',was:'',deal:'Complete one-time bundle'}}
      },
      el:{
        disc:{core:{p:'€49',was:'€89',deal:'Κερδίζεις 45%'},elite:{p:'€199',was:'€299',deal:'Κερδίζεις 33%'},
              otoStd:{p:'€297',was:'€497',deal:'Εφάπαξ προσφορά'},otoFull:{p:'€327',was:'€597',deal:'Μόνο €30 παραπάνω'}},
        norm:{core:{p:'€89',was:'',deal:'Πλήρης συνδρομή'},elite:{p:'€299',was:'',deal:'Άμεση καθοδήγηση'},
              otoStd:{p:'€497',was:'',deal:'Εφάπαξ πληρωμή'},otoFull:{p:'€597',was:'',deal:'Πλήρες εφάπαξ πακέτο'}}
      }
    };
    ['en','el'].forEach(function(lang){
      var scope=document.querySelector('.lang-'+lang);if(!scope)return;
      var campaign=lang==='el' ? offer.heroEl : offer.heroEn;
      scope.querySelector('[data-hero-offer]').textContent=campaign;
      const closing=scope.querySelector('[data-closing]');
      if (offer.regularDate) {
        const when=offer.regularDate.toLocaleDateString(lang==='el'?'el-GR':'en-GB', {
          timeZone:'Europe/Athens',day:'numeric',month:'long',year:'numeric'
        });
        const price=PR[lang].norm.core.p;
        closing.textContent=lang==='el'
          ? 'Από '+when+' το Core επιστρέφει στα '+price+'/μήνα για νέες εγγραφές.'
          : 'Core returns to '+price+'/month for new members on '+when+'.';
      } else closing.textContent=campaign;
      var planOffer=scope.querySelector('[data-offer]');
      planOffer.textContent=offer[lang];
      planOffer.hidden=!offer.sale;
      var set=offer.sale ? PR[lang].disc : PR[lang].norm;
      Object.keys(set).forEach(function(k){
        var prices=scope.querySelectorAll('[data-price="'+k+'"]');
        var wEl=scope.querySelector('[data-was="'+k+'"]');
        var dEl=scope.querySelector('[data-deal="'+k+'"]');
        prices.forEach(function(price){price.textContent=set[k].p});
        if(wEl){wEl.textContent=set[k].was;wEl.style.display=set[k].was?'':'none'}
        if(dEl)dEl.textContent=set[k].deal;
      });
    });
    var json=document.querySelector('script[type="application/ld+json"]');
    var schema=JSON.parse(json.textContent);
    var course=schema['@graph'].find(item=>item['@type']==='Course');
    var prices=offer.sale?PR.en.disc:PR.en.norm;
    course.offers.forEach(function(item){
      var tier=prices[item.name.toLowerCase()];
      if (tier) item.price=tier.p.slice(1);
    });
    json.textContent=JSON.stringify(schema);
  });

  /* dev test checkout, obscurity only */
  document.querySelectorAll('.devt').forEach(function(b){
    b.addEventListener('click',function(){
      var pw=(window.SMTM&&SMTM.devPass)||'',u=(window.SMTM&&SMTM.devUrl)||'';
      if(!u)return;
      var a=prompt('');
      if(a===null)return;
      if(a===pw)window.open(u,'_blank','noopener');
    });
  });

  /* The video is fetched only when the visitor opens the player. */
  document.querySelectorAll('.lang').forEach(function(scope){
    var dialog=scope.querySelector('.cinema');
    var video=dialog.querySelector('video');
    scope.querySelector('.watch').addEventListener('click',function(){
      dialog.showModal();
      video.play().catch(function(){ /* Native controls remain available. */ });
    });
    dialog.addEventListener('close',function(){video.pause()});
    dialog.addEventListener('click',function(e){
      if(e.target===dialog||e.target.closest('a'))dialog.close();
    });
  });

  /* language */
  const greekTitle = document.title;
  function rememberPosition(from, to){
    const landmarks = 'section, .journey, .library, .syllabus, .prices, .model, .counsel, .reply, .tier-picker, .questions details, footer';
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
      const answers=from.querySelectorAll('.questions details');
      to.querySelectorAll('.questions details').forEach((detail,index)=>{
        detail.open=answers[index].open && !answers[index].classList.contains('is-closing');
        detail.classList.toggle('is-open',detail.open);
      });
    }
    document.body.classList.remove('en','el');document.body.classList.add(l);
    document.documentElement.lang=l==='el'?'el':'en';
    document.title=l==='el'?greekTitle:'The road towards €10,000 a month. | ShowMeTheMoney.gr';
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
  var targetLang=location.hash.match(/-(el|en)$/);
  if(targetLang)setLang(targetLang[1]);
  else try{if(sessionStorage.getItem('smtm-lang')==='en')setLang('en')}catch(e){}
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
    navs.forEach(function(n){n.classList.toggle('stuck',y>30)});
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
        show=(chart.top>innerHeight || chart.bottom<0) && (pricing.top>innerHeight || pricing.bottom<0) && closing.top>innerHeight;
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
        'zero:time':{ans:'Ξεκίνα με μία εταιρεία που ήδη ξέρεις. Στο δεκάλεπτο σκανάρισμα θα δεις ποια στοιχεία αξίζει να ελέγχεις πρώτα. Κράτησε τις απορίες σου για το εβδομαδιαίο live, για να μη χάνεις ώρες ψάχνοντας μόνος σου.',mods:'Ενότητα 3 (Το Στήσιμο) & Ενότητα 4 (Το Δεκάλεπτο Σκανάρισμα)',tier:'core'},
        'zero:budget':{ans:'Μπορείς να δεις τα πρώτα μαθήματα δωρεάν, χωρίς κάρτα. Για εξάσκηση αρκεί χαρτί και μολύβι. Σημείωσε μια υποθετική αγορά και υπολόγισε τι θα πλήρωνες σε προμήθειες πριν βάλεις δικά σου χρήματα.',mods:'Ενότητα 3 (Το Στήσιμο) & Ενότητα 6 (Τακτικές & Στρατηγική)',tier:'free'},
        'zero:fear':{ans:'Μπορείς να χάσεις χρήματα. Γι’ αυτό η πρώτη σου άσκηση γίνεται στο χαρτί. Πριν κοιτάξεις τι μπορεί να κερδίσεις, γράψε τι θα σε έκανε να αλλάξεις γνώμη και πόσο θα σου κόστιζε αν έπεφτες έξω.',mods:'Ενότητα 1 (Νοοτροπία & Προετοιμασία) & Ενότητα 6 (Τακτικές & Στρατηγική)',tier:'free'},
        'zero:youtube':{ans:'Πάρε την τελευταία μετοχή που είδες στο YouTube. Μπορείς να εξηγήσεις με δικά σου λόγια πώς βγάζει χρήματα η εταιρεία και τι πληρώνεις για να αγοράσεις ένα κομμάτι της; Στα μαθήματα δουλεύουμε πάνω σε τέτοια ερωτήματα με παραδείγματα από το ΧΑ.',mods:'Ενότητα 2 (Ο Χάρτης της Ελληνικής Αγοράς) & Ενότητα 3 (Το Στήσιμο)',tier:'core'},
        'zero:free':{ans:'Μπες στο Free χωρίς κάρτα και δες πώς εξηγώ τη διαδικασία. Αν μπορείς μετά να την περιγράψεις με δικά σου λόγια, θα ξέρεις αν σου ταιριάζει ο τρόπος που διδάσκω.',mods:'Δωρεάν μαθήματα + Ενότητα 1 (Νοοτροπία & Προετοιμασία)',tier:'free'},

        'tried:time':{ans:'Αν κάθε έρευνα καταλήγει σε είκοσι ανοιχτές καρτέλες, ξεκίνα από το δεκάλεπτο σκανάρισμα. Θα φτιάξεις μια μικρή λίστα εταιρειών και θα ορίσεις τι πρέπει να αλλάξει για να τις ξαναδείς.',mods:'Ενότητα 4 (Το Δεκάλεπτο Σκανάρισμα) & Ενότητα 6 (Τακτικές & Στρατηγική)',tier:'core'},
        'tried:budget':{ans:'Διάλεξε μια παλιά σου συναλλαγή και βάλε δίπλα δίπλα το ποσό, τις προμήθειες αγοράς και πώλησης και τη ζημιά που είχες υπολογίσει. Θα δεις πόσο βαραίνει κάθε χρέωση σε έναν μικρό λογαριασμό.',mods:'Ενότητα 3 (Το Στήσιμο) & Ενότητα 6 (Τακτικές & Στρατηγική)',tier:'core'},
        'tried:fear':{ans:'Φέρε στο μυαλό σου μια αγορά που μετάνιωσες. Είχες γράψει από πριν πότε θα έβγαινες; Θα δουλέψουμε πάνω σε κανόνες εξόδου και στο μέγεθος της θέσης. Οι κανόνες βοηθούν να σχεδιάσεις το ρίσκο, αλλά δεν εξαφανίζουν τις ζημιές.',mods:'Ενότητα 1 (Νοοτροπία & Προετοιμασία) & Ενότητα 6 (Τακτικές & Στρατηγική)',tier:'core'},
        'tried:youtube':{ans:'Πάρε δύο αντίθετες απόψεις για την ίδια μετοχή. Με το σκανάρισμα και το πλάνο της Ενότητας 6 μπορείς να ελέγξεις τις παραδοχές καθεμιάς. Στο live μπορείς να με ρωτήσεις πού διαφωνεί η δική σου ανάλυση με τη δική μου.',mods:'Ενότητα 4 (Το Δεκάλεπτο Σκανάρισμα) & Ενότητα 6 (Τακτικές & Στρατηγική)',tier:'core'},
        'tried:free':{ans:'Δες ένα δωρεάν μάθημα έχοντας μπροστά σου μια παλιά σου απόφαση. Τι θα ρωτούσες σήμερα πριν προχωρήσεις; Αν θες να συζητήσεις το σκεπτικό σου μαζί μου, το Core περιλαμβάνει το Ask Anesti.',mods:'Δωρεάν μαθήματα + Ενότητα 2 (Ο Χάρτης της Ελληνικής Αγοράς)',tier:'free'},

        'active:time':{ans:'Ξεκίνα από τη λίστα που ήδη παρακολουθείς. Στο δεκάλεπτο σκανάρισμα θα δεις πώς τη μικραίνω. Στα Daily Gems γράφω τι πρόσεξα στην αγορά της Αθήνας και γιατί το θεωρώ σημαντικό.',mods:'Ενότητα 4 (Το Δεκάλεπτο Σκανάρισμα) & Ενότητα 5 (Οι Κλάδοι του ΧΑ)',tier:'core'},
        'active:budget':{ans:'Μια θέση μπορεί να φαίνεται μικρή σε ευρώ και να είναι μεγάλη για το χαρτοφυλάκιό σου. Στις Ενότητες 6 και 7 θα δουλέψεις με ποσοστά, προμήθειες και υποθετικές ζημιές καθώς αλλάζει το κεφάλαιό σου.',mods:'Ενότητα 6 (Τακτικές & Στρατηγική) & Ενότητα 7 (Κλιμάκωση & Ο Δρόμος για τα €10k)',tier:'core'},
        'active:fear':{ans:'Σκέψου τι θα συνέβαινε αν ήθελες να πουλήσεις σε μια συνεδρίαση με ελάχιστες συναλλαγές. Δουλεύουμε πάνω στη ρευστότητα, στο μέγεθος της θέσης και στο πώς μια μεγάλη εντολή μπορεί να αλλάξει την τιμή εξόδου σου.',mods:'Ενότητα 6 (Τακτικές & Στρατηγική) & Ενότητα 8 (Το Playbook των Θεσμικών)',tier:'core'},
        'active:youtube':{ans:'Αν έχεις ήδη μέθοδο, σύγκρινέ τη με το πώς διαβάζω τις κινήσεις των θεσμικών στο ΧΑ. Στο εβδομαδιαίο live μπορείς να φέρεις μια συγκεκριμένη αντίρρηση και να τη συζητήσουμε πάνω στο γράφημα.',mods:'Ενότητα 5 (Οι Κλάδοι του ΧΑ) & Ενότητα 8 (Το Playbook των Θεσμικών)',tier:'core'},
        'active:free':{ans:'Δες τα δωρεάν μαθήματα και σύγκρινε τη διαδικασία με αυτή που ήδη ακολουθείς. Πριν αποφασίσεις, μπορείς να ανοίξεις εδώ και τους στόχους κάθε ενότητας για να δεις ποια κενά καλύπτει.',mods:'Δωρεάν μαθήματα + Ενότητα 5 (Οι Κλάδοι του ΧΑ)',tier:'free'}
      }
    },
    en:{
      ctaFree:'See the free lessons →',
      ctaCore:'See what’s in Core →',
      combos:{
        'zero:time':{ans:'Start with a company you recognise. The ten-minute scan shows you which figures to check first. Bring the bits that confuse you to the weekly live session instead of spending an evening searching for answers.',mods:'Module 3 (Getting Set Up) & Module 4 (The Ten-Minute Scan)',tier:'core'},
        'zero:budget':{ans:'The first lessons are free, with no card required. You can practise with a pen and paper. Write down a hypothetical purchase and work out what the broker would charge before you commit any money.',mods:'Module 3 (Getting Set Up) & Module 6 (Tactics & Strategy)',tier:'free'},
        'zero:fear':{ans:'You can lose money. Start on paper. Before you work out what you might earn, write down what would change your mind about the company and how much it could cost you to be wrong.',mods:'Module 1 (Mindset & Preparation) & Module 6 (Tactics & Strategy)',tier:'free'},
        'zero:youtube':{ans:'Think about the last stock you saw on YouTube. Could you explain how the company earns money and what you’d pay to own a piece of it? We work through those questions using companies listed in Athens.',mods:'Module 2 (The Greek Market Map) & Module 3 (Getting Set Up)',tier:'core'},
        'zero:free':{ans:'Join Free without a card and watch how I explain the process. See if you can describe it in your own words afterwards. That’s a good test of whether my teaching style suits you.',mods:'Free lessons + Module 1 (Mindset & Preparation)',tier:'free'},

        'tried:time':{ans:'If every search ends with twenty tabs open, try the ten-minute scan. You’ll narrow the market to a shortlist and decide what would need to change before each company deserves another look.',mods:'Module 4 (The Ten-Minute Scan) & Module 6 (Tactics & Strategy)',tier:'core'},
        'tried:budget':{ans:'Take an old trade and put the order size, both broker fees and your planned loss side by side. You’ll see how much of a small account those fees can eat up.',mods:'Module 3 (Getting Set Up) & Module 6 (Tactics & Strategy)',tier:'core'},
        'tried:fear':{ans:'Think of a trade you regret. Had you written down when you’d exit before you bought? We work through exit rules and position sizing. A plan helps you understand the risk, though losses are still possible.',mods:'Module 1 (Mindset & Preparation) & Module 6 (Tactics & Strategy)',tier:'core'},
        'tried:youtube':{ans:'Take two conflicting opinions about one stock. Use the scan and the Module 6 plan to check the assumptions behind each one. At the live session you can ask me where our analyses differ.',mods:'Module 4 (The Ten-Minute Scan) & Module 6 (Tactics & Strategy)',tier:'core'},
        'tried:free':{ans:'Watch a free lesson with one of your past decisions in front of you. What would you ask before making it today? If you’d like to talk through your reasoning with me, Core includes Ask Anesti.',mods:'Free lessons + Module 2 (The Greek Market Map)',tier:'free'},

        'active:time':{ans:'Bring your existing watchlist to the ten-minute scan and see how I narrow mine down. In Daily Gems I explain what caught my eye in Athens that day and why it matters.',mods:'Module 4 (The Ten-Minute Scan) & Module 5 (Greek Sectors)',tier:'core'},
        'active:budget':{ans:'A position can look small in euros and still take up a large share of your portfolio. Modules 6 and 7 cover percentages, fees and possible losses as the size of your account changes.',mods:'Module 6 (Tactics & Strategy) & Module 7 (Scaling & The €10k Roadmap)',tier:'core'},
        'active:fear':{ans:'Imagine trying to sell on a day when hardly anyone is trading. We look at liquidity, position size and how a large order can change the price you actually get when you sell.',mods:'Module 6 (Tactics & Strategy) & Module 8 (The Institutional Playbook)',tier:'core'},
        'active:youtube':{ans:'If you already have a method, compare it with how I read institutional trading in Athens. Bring a specific disagreement to the weekly live session and we can look at the chart together.',mods:'Module 5 (Greek Sectors) & Module 8 (The Institutional Playbook)',tier:'core'},
        'active:free':{ans:'Try the free lessons and compare the process with your own. You can also turn over the module notes on this page to check which gaps the full course would fill.',mods:'Free lessons + Module 5 (Greek Sectors)',tier:'free'}
      }
    }
  };

  // Each row can lead the visitor to a module, a plan and relevant FAQs.
  // Keep both translations in sync so switching languages preserves the answer.
  const relatedQuestions = {
    time:    ['access','support'],
    budget:  ['lock','plans'],
    fear:    ['risk','advice'],
    youtube: ['advice','support'],
    free:    ['access','plans']
  };
  const tables = [...document.querySelectorAll('[data-quiz]')].map(table => ({
    table, lang:table.dataset.quiz,
    experience:table.querySelector('[data-experience]'),
    concern:table.querySelector('[data-concern]'),
    response:table.querySelector('.reply'),
    faq:table.querySelector('.faq'),
    rows:[...table.querySelectorAll('details')]
  }));
  function respond(level, concern, animate=true) {
    for (const {table, lang, experience, response, faq, rows, concern:choice} of tables) {
      experience.value=level;
      choice.value=concern;
      table.querySelectorAll('[data-s2]').forEach(button=>{
        button.setAttribute('aria-pressed', String(button.dataset.s2===concern));
      });
      const data=QUIZ_DATA[lang];
      const result=data.combos[level+':'+concern];
      response.querySelector('[data-q-ans]').textContent=result.ans;
      const modules=response.querySelector('[data-q-mods]');
      modules.replaceChildren();
      const ref=lang==='el'?/Ενότητα (\d)/g:/Module (\d)/g;
      let start=0;
      for (const part of result.mods.matchAll(ref)) {
        const link=document.createElement('a');
        link.textContent=part[0];
        link.href='#lessons-'+lang;
        link.dataset.module=part[1];
        modules.append(result.mods.slice(start,part.index),link);
        start=part.index+part[0].length;
      }
      modules.append(result.mods.slice(start));
      const cta=response.querySelector('[data-q-cta]');
      cta.textContent=result.tier==='free'?data.ctaFree:data.ctaCore;
      cta.href='#'+result.tier+'-'+lang;

      // Preserve all six questions, placing the two closest matches first.
      const order=relatedQuestions[concern];
      const matches=order.map(id=>rows.find(row=>row.dataset.topic===id));
      for (const row of rows) {
        row._anim?.cancel();
        row.open=false;
        row.classList.remove('is-open','is-closing');
      }
      faq.append(...matches,...rows.filter(row=>!matches.includes(row)));
      if (animate && response.offsetWidth) {
        const top=response.getBoundingClientRect().top;
        const header=table.closest('.lang').querySelector('.nav');
        if (top<header.getBoundingClientRect().bottom || top>innerHeight-120) {
          table.scrollIntoView({block:'start'});
        }
      }
      if (animate && !reducedMotion.matches && response.offsetWidth) {
        response.animate([{opacity:.3,transform:'translateY(6px)'},{opacity:1,transform:'none'}],
                         {duration:270,easing:'ease-out'});
      }
    }
  }
  function stage(n,active){
    for(const {table} of tables){
      table.dataset.stage=n;
      if(table===active){
        const target=table.querySelector(n===3?'.reply':n===2?'[data-s2]':'.levels button');
        target.tabIndex=0;
        target.focus({preventScroll:true});
        table.scrollIntoView({block:'start',behavior:reducedMotion.matches?'instant':'smooth'});
      }
    }
  }
  for(const {table,experience,lang} of tables){
    const levels=document.createElement('div');
    levels.className='levels';
    experience.parentElement.after(levels);
    for(const option of experience.options){
      const button=document.createElement('button');
      button.textContent=option.textContent;
      button.onclick=()=>{
        for(const item of tables)item.experience.value=option.value;
        stage(2,table);
      };
      levels.append(button);
    }
    const back=document.createElement('button');
    back.className='quiz-reset back-level';
    back.textContent=lang==='el'?'← Πίσω':'← Back';
    back.onclick=()=>stage(1,table);
    table.querySelector('.concerns').append(back);
    table.querySelectorAll('[data-s2]').forEach(button=>{
      button.onclick=()=>{
        respond(experience.value,button.dataset.s2,false);
        stage(3,table);
      };
    });
    table.querySelector('[data-q-reset]').onclick=()=>stage(2,table);
  }
  stage(1);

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
      spin.hidden=false;link.hidden=true;
      status.textContent=el?'Έλεγχος διαθεσιμότητας…':'Checking availability…';
      modal.showModal();
      timer=setTimeout(()=>{
        const open=Number.isInteger(SMTM.seatsTaken)&&SMTM.seatsTaken>=0&&SMTM.seatsTaken<10&&MAP.elite;
        spin.hidden=true;
        status.textContent=open?(el?'Βρήκαμε θέση για σένα!':'We found you a seat!'):(el?'Δεν υπάρχει διαθέσιμη θέση.':'No seats available.');
        link.href=open?MAP.elite:'mailto:'+mail;
        link.textContent=open?(el?'Κλείσε τη θέση σου →':'Claim your seat →'):(el?'Λίστα αναμονής':'Join waitlist');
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
      var START=10000,INF=1.03,GROW=1.07,RENT=800,MAX=40;
      var el=function(c){return race.querySelector('.'+c)};
      // A stack represents ten months. Keep partial coins proportional.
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
        const unit=Math.max(1, START*Math.pow(GROW/INF,30)/(RENT*MAX));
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
      note.textContent=lang==='el'?'Υποθετική απόδοση 7% με ετήσιο ανατοκισμό και πληθωρισμό 3%. Υπάρχει κίνδυνος απώλειας.':'Illustration with 7% compounded annually and 3% inflation. Losses are possible.';
      race.append(note);
      render();
    }

  }

  var enScope=document.querySelector('.lang-en'),elScope=document.querySelector('.lang-el');
  initScope(enScope,'en');initScope(elScope,'el');
})();
