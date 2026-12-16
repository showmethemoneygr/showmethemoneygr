/* Each language has its own copy of the course and checkout. Keep the current
   lesson and plan when the visitor switches languages. */
(() => {
  const scopes = [...document.querySelectorAll('body > .lang')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const wrap = (n, size) => (n % size + size) % size;
  let page = 0;
  let tier = 'core';
  let showingGoal = false;

  function course(scope) {
    const library = scope.querySelector('.library');
    const deck = scope.querySelector('.deck');
    const leaves = [...deck.querySelectorAll('.leaf')];
    const tabs = [...library.querySelectorAll('[data-page]')];
    const status = library.querySelector('[role=status]');
    const count = leaves.length;
    let drag;
    let cancelClick = false;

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
    scope.addEventListener('click', e => {
      const link = e.target.closest('a[data-module]');
      if (!link) return;
      select(Number(link.dataset.module)-1);
      library.focus({preventScroll:true});
    });
    document.addEventListener('languagechange', () => {
      if (!library.offsetWidth) return;
      const back = showingGoal;
      select(page, false);
      if (back) turn(leaves[page], true, false);
    });
    select(0, false);
  }

  function choose(name, animate = true) {
    if (!['free','core','elite','standard','full'].includes(name)) return;
    const previous = tier;
    tier = name;
    scopes.forEach(scope => {
      const single = tier==='standard' || tier==='full';
      scope.querySelector('.one-time').hidden = !single;
      scope.querySelector('.lock-demo').hidden = tier !== 'core';
      scope.querySelector('.oto-modal-note').hidden = !single;
      scope.querySelector('.subscription-links').hidden = single;
      scope.querySelectorAll('[data-tier]').forEach(button => {
        button.setAttribute('aria-pressed', String(button.dataset.tier === tier));
      });
      scope.querySelectorAll('.plan').forEach(plan => {
        plan.hidden = !plan.classList.contains('plan--' + tier);
        if (plan.hidden || previous === tier || !animate || reduced.matches) return;
        plan.animate([{opacity:.4, transform:'translateY(8px)'},{opacity:1, transform:'none'}],
                     {duration:320, easing:'ease-out'});
      });
    });
  }
  function destination(hash) {
    const match = /^#(core|free|elite|standard|full|pricing)-(el|en)$/.exec(hash);
    if (match) choose(match[1] === 'pricing' ? 'core' : match[1], false);
  }
  scopes.forEach(scope => {
    course(scope);
    scope.querySelectorAll('[data-tier]').forEach(button => {
      button.addEventListener('click', () => {
        choose(button.dataset.tier);
        history.replaceState(null, '', '#' + button.id);
      });
    });
  });
  document.addEventListener('click', e => {
    const link = e.target.closest('a[href^="#"]');
    if (link) destination(link.hash);
  });
  choose('core', false);
  destination(location.hash);
  addEventListener('hashchange', () => destination(location.hash));
})();
