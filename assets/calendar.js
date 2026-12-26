/* Calendar dates follow the market's local time, even for visitors abroad. */
const Campaigns = (() => {
  const artDir = new URL('./seasons/', document.currentScript.src);
  const names = {
    christmas:   ['Χριστουγεννιάτικη προσφορά', 'Christmas offer'],
    newyear:     ['Πρωτοχρονιάτικη προσφορά', 'New Year offer'],
    march25:     ['Προσφορά 25ης Μαρτίου', '25th of March offer'],
    easter:      ['Πασχαλινή προσφορά', 'Easter offer'],
    summer:      ['Καλοκαιρινή προσφορά', 'Summer offer'],
    autumn:      ['Φθινοπωρινή προσφορά', 'Autumn offer'],
    oxiday:      ['Προσφορά 28ης Οκτωβρίου', 'Oxi Day offer'],
    blackfriday: ['Προσφορά Black Friday', 'Black Friday offer'],
    weekend:     ['Προσφορά Σαββατοκύριακου', 'Weekend offer']
  };
  const local = new Intl.DateTimeFormat('en-US', {
    timeZone:'Europe/Athens', year:'numeric', month:'numeric', day:'numeric', weekday:'short'
  });
  function inAthens(date) {
    return Object.fromEntries(local.formatToParts(date).map(p => [p.type, p.value]));
  }
  function forDate(parts) {
    switch (Number(parts.month)) {
      case 1: return 'newyear';
      case 3: return Number(parts.day) <= 25 ? 'march25' : 'easter';
      case 4: case 5: return 'easter';
      case 6: case 7: return 'summer';
      case 9: return 'autumn';
      case 10: return 'oxiday';
      case 11: return 'blackfriday';
      case 12: return 'christmas';
      case 2: case 8: return ['Sat','Sun'].includes(parts.weekday) ? 'weekend' : 'weekday';
    }
  }
  // A change of artwork does not necessarily mean a change of price. Walk
  // calendar days through the next February or August, including weekends.
  function nextRegularDay(parts) {
    const day = new Date(Date.UTC(+parts.year, +parts.month - 1, +parts.day, 12));
    for (let i = 0; i < 186; i++) {
      day.setUTCDate(day.getUTCDate()+1);
      if (forDate(inAthens(day)) === 'weekday') return day;
    }
    return null;
  }
  function get(date = new Date(), override) {
    const parts = inAthens(date);
    const actual = forDate(parts);
    const id = override === 'weekday' || Object.hasOwn(names, override) ? override : actual;
    const [el, en] = names[id] || [];
    const art = id === 'weekday' ? 'athens' : id;
    return {
      id, art, sale: !!el,
      regularDate: el && actual === id ? nextRegularDay(parts) : null,
      el: el ? el + ': Έως 45%' : '',
      en: en ? en + ': Save up to 45%' : '',
      heroEl: el ? el + ': έως 45%' : '',
      heroEn: en ? en + ': up to 45% off' : ''
    };
  }
  // Start fetching the hero in the head, before the rest of the page is parsed.
  // Only development hosts can preview a different campaign.
  const live = /(^|\.)showmethemoney\.gr$/i.test(location.hostname);
  const preview = live ? null : new URLSearchParams(location.search).get('promo');
  const first = get(new Date(), preview);
  const detail = first.art === 'christmas' && matchMedia('(min-width:901px)').matches;
  const preload = document.createElement('link');
  preload.rel = 'preload';
  preload.as = 'image';
  preload.fetchPriority = 'high';
  preload.href = new URL((detail ? 'christmas-detail' : first.art) + '.webp', artDir).href;
  document.head.append(preload);
  if ('IntersectionObserver' in window) document.documentElement.classList.add('defer-art');

  function watch(paint) {
    let current;
    function refresh() {
      const next = get(new Date(), preview);
      if (next.id === current) return;
      current = next.id;
      const root = document.documentElement;
      root.dataset.season = next.id;
      root.style.setProperty('--scene', 'url("' + new URL(next.art + '.webp', artDir).href + '")');
      paint(next);
      document.dispatchEvent(new CustomEvent('campaignchange', { detail: next }));
    }
    refresh();
    if (current === preview) return;
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('pageshow', refresh);
    // Athens midnight always falls on a UTC hour, including the DST changeover.
    function schedule() {
      setTimeout(() => { refresh(); schedule(); }, 3600000 - Date.now() % 3600000 + 50);
    }
    schedule();
  }
  return { get, watch };
})();
