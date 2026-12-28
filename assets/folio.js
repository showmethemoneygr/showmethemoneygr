/* Each language has its own copy of the course and checkout. Keep the current
   lesson and plan when the visitor switches languages. */
(() => {
  const scopes = [...document.querySelectorAll('body > .lang')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const wrap = (n, size) => (n % size + size) % size;
  let page = 0;
  let tier = 'core';
  const tiers = ['free','core','elite','standard','full'];
  let showingGoal = false;

  function course(scope) {
    const library = scope.querySelector('.module-cards');
    const deck = library.querySelector('.deck');
    const leaves = [...deck.querySelectorAll('.leaf')];
    const tabs = [...library.querySelectorAll('[data-page]')];
    const status = library.querySelector('[role=status]');
    const count = leaves.length;
    let drag;
    let cancelClick = false;

    // When opened near the bottom of the screen, bring the card and controls into view.
    const panel = library.closest('details');
    panel.querySelector('summary').addEventListener('click', () => {
      requestAnimationFrame(() => {
        if (!panel.open || library.getBoundingClientRect().bottom <= innerHeight) return;
        library.scrollIntoView({block:'nearest'});
      });
    });

    function turn(leaf, back, focus) {
      if (leaf.dataset.position === 'active') showingGoal = back;
      leaf.classList.toggle('turned', back);
      const frontFace = leaf.querySelector('.front');
      const backFace = leaf.querySelector('.reverse');
      frontFace.inert = back;
      backFace.inert = !back;
      if (focus) (back ? backFace : frontFace).querySelector('button').focus({preventScroll:true});
    }
    function select(n, announce = true) {
      page = wrap(n, count);
      const focusMoved = deck.contains(document.activeElement);
      if (focusMoved) library.focus({preventScroll:true});
      leaves.forEach((leaf, i) => {
        const delta = wrap(i - page + count / 2, count) - count / 2;
        leaf.style.setProperty('--offset', delta);
        leaf.style.setProperty('--distance', Math.abs(delta));
        // Keep the neighbouring covers clickable while their contents stay out of the tab order.
        leaf.querySelector('.paper').inert = delta !== 0;
        leaf.setAttribute('aria-hidden', String(delta !== 0));
        leaf.dataset.position = Math.abs(delta) > 1 ? 'off' : delta ? 'side' : 'active';
        tabs[i].setAttribute('aria-pressed', String(i === page));
        if (i === page || leaf.classList.contains('turned')) turn(leaf, false, i === page && focusMoved);
      });
      if (announce) status.textContent = leaves[page].getAttribute('aria-label');
    }
    library.addEventListener('click', e => {
      if (cancelClick && e.detail) { cancelClick = false; return; }
      const button = e.target.closest('button');
      if (!button) {
        const cover = e.target.closest('.leaf[data-position=side]');
        if (cover) select(Number(cover.dataset.index));
        else if (e.target.closest('.leaf[data-position=active]')) {
          const leaf = leaves[page];
          turn(leaf, !leaf.classList.contains('turned'), false);
        }
        return;
      }
      if (button.hasAttribute('data-page')) select(+button.dataset.page);
      if (button.hasAttribute('data-move')) select(page + Number(button.dataset.move));
      if (button.hasAttribute('data-turn')) {
        const leaf = leaves[page];
        turn(leaf, !leaf.classList.contains('turned'), true);
      }
    });
    library.addEventListener('keydown', e => {
      if (e.altKey || e.metaKey || e.ctrlKey) return;
      const dest = {ArrowLeft:page-1, ArrowRight:page+1, Home:0, End:count-1}[e.key];
      if (dest === undefined) return;
      e.preventDefault();
      select(dest);
      if (tabs.includes(e.target)) tabs[page].focus({preventScroll:true});
    });
    deck.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0) return;
      cancelClick = false;
      drag = {id:e.pointerId, x:e.clientX, y:e.clientY, start:e.timeStamp};
    });
    deck.addEventListener('pointermove', e => {
      if (!drag || drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.x;
      if (!drag.moving) {
        if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(e.clientY - drag.y)) return;
        drag.moving = true;
        deck.setPointerCapture(e.pointerId);
        deck.classList.add('dragging');
      }
      if (!reduced.matches) deck.style.setProperty('--drag', dx * .82 + 'px');
    });
    function finish(e) {
      if (!drag || drag.id !== e.pointerId) return;
      // The initial touch target releases its implicit capture when the deck
      // takes over. Its event bubbles before the swipe has finished.
      if (e.type === 'lostpointercapture' && e.target !== deck) return;
      const dx = e.clientX - drag.x;
      const speed = Math.abs(dx) / Math.max(1, e.timeStamp - drag.start);
      if (drag.moving) {
        cancelClick = true;
        setTimeout(() => { cancelClick = false; }, 80);
        deck.classList.remove('dragging');
        deck.style.removeProperty('--drag');
        if (e.type === 'pointerup' && (Math.abs(dx) > 55 || speed > .45))
          select(page + (dx < 0 ? 1 : -1));
      }
      drag = null;
    }
    ['pointerup','pointercancel','lostpointercapture'].forEach(name => deck.addEventListener(name, finish));
    document.addEventListener('languagechange', () => {
      if (!scope.offsetWidth) return;
      const back = showingGoal;
      select(page, false);
      if (back) turn(leaves[page], true, false);
    });
    select(0, false);
    library.classList.add('ready');
  }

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
    course(scope);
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
