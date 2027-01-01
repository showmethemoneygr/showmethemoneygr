/* Calendar dates follow the market's local time, even for visitors abroad. */
const Campaigns = (() => {
  const artDir = new URL('./views/', document.currentScript.src);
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
  // Top and bottom of the focal subject as percentages of the full plate.
  // Both orientations keep the full height, including the dark sky.
  const bounds = {
    athens:[41,100], newyear:[38,72], easter:[36,82], summer:[35,81], autumn:[33,92],
    blackfriday:[31,85], christmas:[33,93], march25:[32,96], oxiday:[36,91], weekend:[36,95]
  };
  const portrait = matchMedia('(orientation:portrait) and (max-width:1200px)');
  const large = matchMedia('(min-width:2161px), (min-width:1081px) and (min-resolution:1.5dppx), (min-width:721px) and (min-resolution:2.5dppx)');
  const root = document.documentElement;
  let art = first.art;
  function setScene() {
    const phone = portrait.matches;
    const size = phone ? 'phone' : large.matches ? 'large' : 'wide';
    const src = new URL(art + '-' + size + '.webp?v=engraved2', artDir).href;
    const [top,bottom] = bounds[art];
    root.style.setProperty('--scene', 'url("' + src + '")');
    root.style.setProperty('--landmark', '-' + top + '%');
    root.style.setProperty('--subject-height', (bottom - top) / 100);
    root.style.setProperty('--plate-ratio', phone ? (art === 'autumn' ? 1.44 : .96) : 2.4);
    return src;
  }
  portrait.addEventListener('change', setScene);
  large.addEventListener('change', setScene);
  root.dataset.season = first.id;
  const preload = document.createElement('link');
  preload.rel = 'preload';
  preload.as = 'image';
  preload.fetchPriority = 'high';
  preload.href = setScene();
  document.head.append(preload);
  if ('IntersectionObserver' in window) document.documentElement.classList.add('defer-art');

  function watch(paint) {
    let current;
    function refresh() {
      const next = get(new Date(), preview);
      if (next.id === current) return;
      current = next.id;
      root.dataset.season = next.id;
      art = next.art;
      setScene();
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
