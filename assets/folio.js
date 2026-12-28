/* Each language has its own copy of the course and checkout. Keep the current
   lesson and plan when the visitor switches languages. */
(() => {
  const scopes = [...document.querySelectorAll('body > .lang')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let tier = 'core';
  const tiers = ['free','core','elite','standard','full'];

  // Warm the hidden cards near pricing, without competing with the hero.
  const artDir = new URL('./seasons/', document.currentScript.src);
  function preparePasses() {
    const covers = {free:'summer', elite:'blackfriday', standard:'autumn', full:'weekend'};
    for (const [name, cover] of Object.entries(covers)) {
      const image = new Image();
      image.fetchPriority = name === tier ? 'high' : 'low';
      image.onload = async () => {
        if (image.decode) await image.decode().catch(() => {});
        for (const scope of scopes) {
          scope.querySelector('.plan--' + name).style.setProperty('--art', 'url("' + image.src + '")');
        }
      };
      image.src = new URL(cover + '.webp', artDir).href;
    }
  }
  if ('IntersectionObserver' in window) {
    const art = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('nearby');
        art.unobserve(entry.target);
      }
    }, {rootMargin:'1000px 0px'});
    document.querySelectorAll('.final').forEach(section => art.observe(section));
    const approaching = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      approaching.disconnect();
      document.querySelectorAll('[data-pricing-sec]').forEach(section => section.classList.add('nearby'));
      preparePasses();
    }, {rootMargin:'1500px 0px'});
    document.querySelectorAll('[data-pricing-sec]').forEach(section => approaching.observe(section));
  } else {
    preparePasses();
  }

  // Measure the stationary wrapper so the moving face can't steer its own tilt.
  let activePass, tiltFrame, pointerX, pointerY;
  function releasePass() {
    if (!activePass) return;
    cancelAnimationFrame(tiltFrame);
    tiltFrame = 0;
    activePass.removeAttribute('data-tilting');
    activePass.style.removeProperty('--px');
    activePass.style.removeProperty('--py');
    activePass = null;
  }
  function tiltPass() {
    tiltFrame = 0;
    const rect = activePass.getBoundingClientRect();
    if (!rect.width || !rect.height) return releasePass();
    const axis = fraction => Math.max(-1, Math.min(1, fraction * 2 - 1));
    activePass.style.setProperty('--px', axis((pointerX - rect.left) / rect.width));
    activePass.style.setProperty('--py', axis((pointerY - rect.top) / rect.height));
    activePass.toggleAttribute('data-tilting', true);
  }
  function trackPassPointer(event) {
    if (event.pointerType !== 'mouse' || reduced.matches) return;
    activePass = event.currentTarget;
    pointerX = event.clientX;
    pointerY = event.clientY;
    if (!tiltFrame) tiltFrame = requestAnimationFrame(tiltPass);
  }
  document.querySelectorAll('.plan .pass').forEach(pass => {
    pass.addEventListener('pointerenter', trackPassPointer);
    pass.addEventListener('pointermove', trackPassPointer);
    pass.addEventListener('pointerleave', releasePass);
    pass.addEventListener('pointercancel', releasePass);
  });
  window.addEventListener('blur', releasePass);
  document.addEventListener('languagechange', releasePass);
  reduced.addEventListener('change', releasePass);

  function choose(name, animate = true) {
    if (!tiers.includes(name)) return;
    if (tier !== name) releasePass();
    const previous = tier;
    tier = name;
    const oneTime = tier === 'standard' || tier === 'full';
    scopes.forEach(scope => {
      // Keep the last choice in each group, including when switching languages.
      const memberships = scope.querySelector('.member-options');
      const purchases = scope.querySelector('.purchase-options');
      memberships.hidden = oneTime;
      purchases.hidden = !oneTime;
      const other = oneTime ? memberships : purchases;
      other.querySelector('.payment-path').hash = tier + '-' + scope.lang;
      scope.querySelector('.core-value').hidden = tier !== 'core';
      scope.querySelectorAll('[data-tier]').forEach(button => {
        button.setAttribute('aria-pressed', String(button.dataset.tier === tier));
      });
      scope.querySelectorAll('.plan').forEach(plan => {
        plan.hidden = !plan.classList.contains('plan--' + tier);
        if (plan.hidden || previous === tier || !animate || reduced.matches) return;
        const direction = tiers.indexOf(tier) > tiers.indexOf(previous) ? 1 : -1;
        plan.querySelector('.pass').animate([
          {transform:'perspective(1200px) translateX('+direction*14+'px) rotateY('+direction*7+'deg)'},
          {transform:'none'}
        ], {duration:280,easing:'cubic-bezier(.18,.72,.2,1)'});
        plan.querySelector('.plan-details').animate([{opacity:.55},{opacity:1}],{duration:280});
      });
    });
  }
  function destination(hash) {
    const match = /^#(core|free|elite|standard|full|pricing|compare)-(el|en)$/.exec(hash);
    if (match) choose(['pricing','compare'].includes(match[1]) ? 'core' : match[1], false);
  }
  scopes.forEach(scope => {
    // Show the Discord guides in the current language.
    scope.querySelectorAll('.discord-benefit').forEach(button => {
      const guide = document.getElementById(button.getAttribute('aria-controls'));
      button.addEventListener('click', () => {
        guide.showModal();
        guide.scrollTop = 0;
      });
    });
    scope.querySelectorAll('.discord-guide').forEach(guide => {
      guide.addEventListener('click', event => {
        if (event.target === guide) guide.close();
      });
    });
    scope.querySelectorAll('[data-tier]').forEach(button => {
      button.addEventListener('click', () => {
        choose(button.dataset.tier);
        history.replaceState(null, '', '#' + button.id);
      });
    });
  });
  document.addEventListener('click', e => {
    const link = e.target.closest('a[href^="#"]');
    if (!link || e.defaultPrevented) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (!link.matches('.vault-player .btn:not(.try-example)')) return destination(link.hash);
    // The dialog has closed. Bring the selected plan’s checkout or countdown into view.
    e.preventDefault();
    const scope = link.closest('.lang');
    const button = document.getElementById(link.hash.slice(1));
    button.click();
    const plan = document.getElementById(button.getAttribute('aria-controls'));
    const checkout = plan.querySelector('.launch-clock,[data-cta]:not([hidden])');
    const price = plan.querySelector('.price-line');
    checkout.focus({preventScroll:true});
    const top = price.getBoundingClientRect().top;
    const bottom = checkout.getBoundingClientRect().bottom;
    const header = scope.querySelector('.nav').offsetHeight;
    if (top < header || bottom > innerHeight - 16) {
      if (bottom - top + header + 42 < innerHeight) price.scrollIntoView({block:'start'});
      else checkout.scrollIntoView({block:'center'});
    }
  });
  choose('core', false);
  destination(location.hash);
  addEventListener('hashchange', () => destination(location.hash));
})();
