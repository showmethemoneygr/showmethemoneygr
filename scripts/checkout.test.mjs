import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = file => readFileSync(new URL('../'+file, import.meta.url), 'utf8');
const home = read('index.html');

test('Live checkout links are unique, keyed by euro amount, and free access stays on Discord', () => {
  const window = {};
  runInNewContext(home.match(/<script>\s*(window\.SMTM = [\s\S]*?)<\/script>/)[1], {window});
  assert.equal(window.SMTM.free, 'https://discord.gg/fuRXzjDGcT');
  const invites = [...read('thankyou.html').matchAll(/href="(https:\/\/discord\.gg\/[^"]+)"/g)];
  assert.ok(invites.length);
  assert.ok(invites.every(([,url]) => url === window.SMTM.free));
  const urls = new Set();
  for (const [plan, price] of Object.entries({core:49, elite:199, otoStd:297, otoFull:327})) {
    const links = window.SMTM.checkout[plan];
    assert.ok(links[price]);
    for (const url of Object.values(links)) {
      assert.match(url, /^https:\/\/buy\.stripe\.com\/[A-Za-z0-9]+$/);
      assert.ok(!urls.has(url));
      urls.add(url);
    }
  }
  for (const page of [home, read('terms.html'), read('privacy.html'), read('thankyou.html')])
    assert.doesNotMatch(page, /onelink|lemon\s?squeezy|test checkout|checkout is in test mode|δοκιμαστικές/i);
});

test('Both homepages offer one action at a time and share the free lesson invite with the course and preview', () => {
  const window = {};
  runInNewContext(home.match(/<script>\s*(window\.SMTM = [\s\S]*?)<\/script>/)[1], {window});
  const invite = window.SMTM.free;
  for (const [lang, course, video] of [
    ['el','mathimata.html','ogkos-synallagon.html'],
    ['en','course.html','trading-volume.html']
  ]) {
    const page = home.split('<div class="lang lang-'+lang+'"')[1].split('</main>')[0];
    const lead = page.split('<div class="headline">')[1].split('</div>')[0];
    const actions = [...lead.matchAll(/<a ([^>]+)>/g)].map(m => m[1]);
    assert.equal(actions.length, 2);
    assert.ok(actions.some(a => a.includes('data-before-open') && a.includes('href="'+invite+'"')));
    assert.ok(actions.some(a => a.includes('data-when-open') && a.includes('href="#core-'+lang+'"')));
    assert.doesNotMatch(lead, /discord-path|rate-lock|data-plan-offer/);
    const free = page.split('id="plan-free-'+lang+'"')[1].split('id="plan-core-'+lang+'"')[0];
    for (const source of [free,read(course),read(video)]) {
      const join = source.match(/<a [^>]*data-discord="join"[^>]*>/)?.[0];
      assert.ok(join?.includes('href="'+invite+'"'));
      assert.match(join, /rel="noopener noreferrer"/);
      assert.doesNotMatch(source, /class="(?:discord|watch)-path"|#🎁δωρεάν-μαθήματα/);
    }
  }
});

test('Free previews Sunday news, Core lists the three member guides and Elite inherits them', () => {
  for (const lang of ['el','en']) {
    const pricing = home.split('id="pricing-'+lang+'"')[1].split('</section>')[0];
    const free = pricing.split('id="plan-free-'+lang+'"')[1].split('id="plan-core-'+lang+'"')[0];
    assert.match(free, lang === 'el' ? /Κυριακή/ : /Sunday/);
    assert.ok(free.includes('#📰εβδομαδιαία-νέα'));
    assert.ok(free.includes('href="#core-'+lang+'"'));
    for (const tier of ['free','core','elite','standard','full']) {
      const list = pricing.split('id="plan-'+tier+'-'+lang+'"')[1].split('</ul>')[0];
      const guides = [...list.matchAll(/aria-controls="((?:news|training|gems)-\w+)"/g)].map(m=>m[1]);
      assert.deepEqual(guides, tier === 'core' ? ['news-'+lang,'training-'+lang,'gems-'+lang] : []);
    }
    const guide = name => pricing.split('id="'+name+'-'+lang+'"')[1].split('</dialog>')[0];
    const news = guide('news');
    assert.ok(news.includes('#📰καθημερινά-νέα'));
    assert.match(news, /Core (?:and|και του) Elite/);
    assert.match(news, /morning from Monday to Friday|πρωί από Δευτέρα έως Παρασκευή/);
    assert.match(news, /plain Greek|απλά ελληνικά/);
    const training = guide('training');
    assert.ok(training.includes('#🎯καθημερινή-εξάσκηση'));
    assert.ok(training.includes('#📝υποβολή-ασκήσεων'));
    assert.match(training, /[Ee]very morning|κάθε πρωί/);
    assert.match(training, /under 30 minutes|λιγότερο από 30 λεπτά/);
    const gems = guide('gems');
    assert.ok(gems.includes('#💎διαμαντάκια'));
    assert.match(gems, /only when|μόνο όταν/);
    assert.match(gems, /no posting schedule|Δεν υπάρχει σταθερό πρόγραμμα/);
    const faq=home.split('id="faq-'+lang+'"')[1].split('</section>')[0];
    const answer=faq.split('data-topic="discord"')[1].split('</details>')[0];
    assert.match(answer, /Sunday|Κυριακής/);
    assert.match(answer, /Free.*Core.*Elite.*30/s);
    assert.ok(read(lang==='el'?'mathimata.html':'course.html').includes('href="./#discord-'+lang+'"'));
  }
});

test('Elite includes Core once and lists only its three additional benefits', () => {
  for (const lang of ['el','en']) {
    const elite = home.split('id="plan-elite-'+lang+'"')[1].split('id="plan-standard-'+lang+'"')[0];
    assert.equal(elite.split('href="#core-'+lang+'"').length-1, 1);
    assert.doesNotMatch(elite, /grading-link|advanced tools|προηγμένα εργαλεία|discord-benefit/);
    assert.equal(elite.match(/<li>/g).length, 3);
    assert.match(elite, /10 (?:μέλη|members)/);
    assert.match(elite, /Chat directly with Anestis|Μιλάς απευθείας με τον Ανέστη/);
    assert.match(elite, /no extra cost|χωρίς έξτρα χρέωση/);
    assert.match(elite, /Full monthly portfolio review|Πλήρης αξιολόγηση χαρτοφυλακίου/);
    assert.match(elite, /I personally review every holding|Κάθε μήνα εξετάζω ο ίδιος.*θέση προς θέση/);
    const faq = home.split('id="faq-'+lang+'"')[1].split('data-topic="personal"')[1].split('</details>')[0];
    assert.match(faq, /personally review your entire portfolio|αξιολογώ ο ίδιος ολόκληρο το χαρτοφυλάκιό σου/);
    assert.match(faq, /won’t tell you what to buy|Δεν θα σου πω τι να αγοράσεις/);
  }
});

test('Subscription links go directly to the same live Stripe login in both languages', () => {
  const destinations = new Set();
  for (const [file, count] of [['index.html', 4], ['thankyou.html', 2], ['terms.html', 2]]) {
    const page = read(file);
    const links = [...page.matchAll(/<a href="([^"]+)"[^>]*>(Manage subscription|Διαχείριση συνδρομής|Stripe Customer Portal)<\/a>/g)];
    assert.equal(links.length, count, file);
    for (const [,url] of links) {
      assert.match(url, /^https:\/\/billing\.stripe\.com\/p\/login\/[A-Za-z0-9]+$/);
      destinations.add(url);
    }
    assert.doesNotMatch(page, /terms\.html#cancel-/);
  }
  assert.equal(destinations.size, 1);
});

test('After payment both languages show one invite, private verification and a cancellation fallback', () => {
  for (const lang of ['el','en']) {
    const main = read('thankyou.html').split('<main class="lang lang-'+lang+'"')[1].split('</main>')[0];
    const steps = [...main.matchAll(/data-discord="(\w+)"/g)].map(m => m[1]);
    assert.deepEqual(steps, ['login','register','join','channel']);
    assert.match(main, /ιδιωτικά|private message/);
    assert.match(main, /24 (ώρες|hours)/);
    assert.match(main, /<summary>(Θέλεις να ακυρώσεις;|Want to cancel\?)<\/summary>/);
    assert.match(main, /<details>[\s\S]+mailto:info\.showmethemoneygr@gmail\.com\?subject=[^"]+&amp;body=[^"]+"[\s\S]+<\/details>/);
  }
});

test('All paid plans link to billing, withdrawal and privacy in both languages', () => {
  for (const lang of ['el', 'en']) {
    const groups = [...home.matchAll(/<p class="order-info">(.+?)<\/p>/g)].filter(m=>m[1].includes('#billing-'+lang));
    assert.equal(groups.length,4);
    for (const [,group] of groups) {
      for (const [file,id] of [['terms','billing'],['terms','withdraw'],['privacy','data']]) {
        assert.ok(group.includes('./'+file+'.html#'+id+'-'+lang));
        assert.ok(read(file+'.html').includes('id="'+id+'-'+lang+'"'));
      }
    }
  }
});

test('Greek FAQ answers match the public structured data', () => {
  const schema = JSON.parse(home.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
  const faq = schema['@graph'].find(item => item['@type']==='FAQPage').mainEntity;
  const answers = [...home.matchAll(/<details data-topic="[^"]+"><summary>(.*?)<\/summary>.*?<div class="faq-a">(.*?)<\/div>/g)];
  assert.equal(faq.length,answers.length/2);
  for (const q of faq) {
    const visible = answers.find(([,title]) => title===q.name);
    assert.equal(visible?.[2].replace(/<!--\/?email_off-->/g, '').replace(/<\/?a\b[^>]*>/g, '').replaceAll('&amp;', '&'), q.acceptedAnswer.text);
  }
});

test('Both menus go straight to the nine questions, outside the optional quiz steps', () => {
  for (const lang of ['el', 'en']) {
    const id = 'faq-'+lang;
    assert.equal(home.split('href="#'+id+'"').length-1, 2);
    const section = home.split('id="faq-section-'+lang+'"')[1].split('</section>')[0];
    const [intro, faq] = section.split('id="'+id+'"');
    assert.ok(faq);
    assert.match(intro, /data-step="3" hidden>/);
    const ancestors = [];
    for (const [tag] of intro.matchAll(/<\/?div\b[^>]*>/g)) {
      if (tag === '</div>') ancestors.pop();
      else ancestors.push(tag);
    }
    assert.ok(!ancestors.some(tag => /hidden|data-step/.test(tag)));
    assert.equal(faq.match(/<details data-topic=/g).length, 9);
    assert.match(faq, /Stripe Customer Portal/);
    assert.doesNotMatch(faq, /Onelink/i);
  }
});

test('Memberships come first, with a separate choice of one-time courses in each language', () => {
  for (const lang of ['el','en']) {
    const picker = home.split('id="plans-'+lang+'"')[1].split('id="plan-free-'+lang+'"')[0];
    const [members, once] = picker.split('<div class="purchase-options" hidden>');
    const tiers = group => [...group.matchAll(/data-tier="(\w+)"/g)].map(m=>m[1]);
    assert.deepEqual(tiers(members), ['free','core','elite']);
    assert.deepEqual(tiers(once), ['standard','full']);
    assert.ok(members.includes('href="#standard-'+lang+'"'));
    assert.ok(once.includes('href="#core-'+lang+'"'));
    for (const tier of ['standard','full']) {
      const summary = once.split('id="'+tier+'-'+lang+'"')[1].split('</button>')[0];
      const count = summary.match(/<small>(\d+) /)[1];
      const benefits = home.split('id="plan-'+tier+'-'+lang+'"')[1].split('</ul>')[0];
      assert.ok(benefits.includes(count+(lang==='el' ? ' μαθήματα' : ' lessons')));
    }
  }
});

test('One-time plan cards offer the Vault preview with a localized Full option', () => {
  for (const lang of ['el','en']) {
    const pricing = home.split('id="pricing-'+lang+'"')[1].split('</section>')[0];
    const previews = [...pricing.matchAll(/<div class="plan plan--(\w+)"[\s\S]*?(?=<div class="plan plan--|<dialog)/g)]
      .filter(([html]) => html.includes('aria-controls="vault-'+lang+'"'));
    assert.deepEqual(previews.map(([,tier]) => tier), ['standard','full']);
    assert.ok(previews[0][0].includes('data-vault-difference'));
    const dialog = pricing.split('id="vault-'+lang+'"')[1].split('</dialog>')[0];
    assert.match(dialog, /<video [^>]*preload="none"[^>]*src="\.\/assets\/vault\.mp4\?v=/);
    assert.ok(dialog.includes('href="#full-'+lang+'"'));
    assert.ok(dialog.includes('data-price="otoFull"'));
    assert.doesNotMatch(dialog, /buy\.stripe\.com/);
  }
});

test('Core compares four paid hours in each language and has its own preview action', () => {
  for (const lang of ['el','en']) {
    const pricing = home.split('id="pricing-'+lang+'"')[1].split('</section>')[0];
    const comparison = pricing.split('id="compare-'+lang+'"')[1];
    const monthly = Number(pricing.match(/class="plan-price" data-price="core">€(\d+)/)[1]);
    const rates = [...comparison.matchAll(/data-tuition>€(\d+)<\/span><small>4 (?:ώρες|h) × €(\d+)/g)];
    assert.equal(rates.length, 2);
    const differences = rates.map(([,total,hourly]) => {
      assert.equal(Number(total), 4 * Number(hourly));
      assert.ok(total > monthly);
      return '€'+(total-monthly);
    });
    assert.ok(comparison.includes('data-tuition-gap>'+differences.join('–')+'<'));
    assert.ok(comparison.includes('aria-controls="vault-'+lang+'"'));
    const dialog = pricing.split('id="vault-'+lang+'"')[1].split('</dialog>')[0];
    assert.ok(dialog.includes('href="#core-'+lang+'" hidden'));
  }
});

test('Both languages show the course, grading, tools, community and a volume exercise before pricing', () => {
  for (const lang of ['el','en']) {
    const section = home.split('id="curriculum-'+lang+'"')[1].split('</section>')[0];
    const video = lang === 'el' ? 'ogkos-synallagon' : 'trading-volume';
    assert.ok(section.includes('href="./'+video+'.html"'));
    assert.ok(section.includes('aria-controls="vault-'+lang+'"'));
    assert.equal(section.match(/<details\b/g).length,4);
    const modules = section.split('id="lessons-'+lang+'"')[1].split('</details>')[0];
    const counts = [...modules.matchAll(/class="lesson-count">(\d+) (?:μαθήματα|lessons)<\/span>/g)];
    assert.equal(counts.length,8);
    assert.equal(counts.reduce((n,m)=>n+Number(m[1]),0),44);
    assert.doesNotMatch(modules, /\d+:\d{2}|\d+\s*(?:hours?|minutes?|ώρες|λεπτά)/i);
    assert.equal(modules.match(/class="face reverse"/g).length,8);
    assert.equal(modules.match(/data-turn/g).length,16);
    assert.equal(modules.match(/class="engraving"/g).length,8);
    for (const attr of ['data-index','data-page']) {
      assert.deepEqual([...modules.matchAll(new RegExp(attr+'="(\\d+)"','g'))].map(m=>Number(m[1])),[0,1,2,3,4,5,6,7]);
    }
    const progress = section.split('id="progress-'+lang+'"')[1].split('</details>')[0];
    assert.match(progress, /Core (?:and|και το) Elite/);
    assert.ok(progress.includes('href="#practice-'+lang+'"'));
    assert.ok(section.includes('href="./tools.html"'));
    for (const guide of ['news','training','gems']) assert.ok(section.includes('aria-controls="'+guide+'-'+lang+'"'));
    const sample = section.split('id="practice-'+lang+'"')[1];
    assert.deepEqual([...sample.matchAll(/<dd>([\d.,]+)<\/dd>/g)].map(m=>m[1].replace(/[.,]/g,'')),['5000','50000']);
    assert.equal(sample.match(/data-feedback=/g).length,3);
    assert.equal(sample.match(/data-correct/g).length,1);
    assert.match(sample,/data-correct>[^<]*(δεκαπλάσιες|Ten times as many shares)/);
    for (const tier of ['free','core','elite','standard','full']) {
      const benefits = home.split('id="plan-'+tier+'-'+lang+'"')[1].split('</ul>')[0];
      assert.equal(benefits.includes('href="#progress-'+lang+'"'), tier === 'core');
      assert.equal(/without graded tests|χωρίς εξετάσεις/.test(benefits), ['standard','full'].includes(tier));
    }
  }
});
