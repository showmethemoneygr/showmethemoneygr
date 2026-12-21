(() => {
  const greekTitle = document.title;
  const buttons = document.querySelectorAll('[data-setlang]');
  const sliders = document.querySelectorAll('.trade input');
  function language(lang) {
    document.body.className = lang;
    document.documentElement.lang = lang;
    document.title = lang === 'el' ? greekTitle : 'How do I invest on the Athens Stock Exchange? | ShowMeTheMoney.gr';
    buttons.forEach(button => button.setAttribute('aria-pressed', button.dataset.setlang === lang));
  }
  let lang = 'el';
  try { if (sessionStorage.getItem('smtm-lang') === 'en') lang = 'en'; } catch {}
  language(lang);
  buttons.forEach(button => button.addEventListener('click', () => {
    language(button.dataset.setlang);
    try { sessionStorage.setItem('smtm-lang', button.dataset.setlang); } catch {}
  }));

  // Work in cents. Only the sale price moves in this illustration.
  const shares = 100, buy = 500, dividend = 20, fee = 600;
  const displays = Array.from(sliders, slider => {
    slider.disabled = false;
    const section = slider.closest('section');
    const locale = slider.closest('[lang]').lang === 'el' ? 'el-GR' : 'en-IE';
    const price = new Intl.NumberFormat(locale, {style:'currency', currency:'EUR'});
    const amount = new Intl.NumberFormat(locale, {
      style:'currency', currency:'EUR', signDisplay:'exceptZero', maximumFractionDigits:0
    });
    return sale => {
      slider.value = sale;
      const value = price.format(sale / 100);
      slider.setAttribute('aria-valuetext', value);
      section.querySelector('[data-price]').textContent = value;
      const change = shares * (sale - buy);
      section.querySelector('[data-change]').textContent = amount.format(change / 100);
      section.querySelector('output').value = amount.format((change + shares * dividend - 2 * fee) / 100);
    };
  });
  const update = slider => displays.forEach(render => render(slider.valueAsNumber));
  sliders.forEach(slider => slider.addEventListener('input', () => update(slider)));
  update(sliders[0]);
})();
