import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = file => readFileSync(new URL('../'+file, import.meta.url), 'utf8');
const home = read('index.html');

test('Live checkout links are unique, keyed by euro amount, and free access stays on Discord', () => {
  const window = {};
  runInNewContext(home.match(/<script>\s*(window\.SMTM = [\s\S]*?)<\/script>/)[1], {window});
  assert.match(window.SMTM.free, /^https:\/\/discord\.gg\//);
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
    assert.doesNotMatch(page, /lemon\s?squeezy|test checkout|checkout is in test mode|δοκιμαστικές/i);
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
    assert.equal(visible?.[2].replaceAll('&amp;', '&'), q.acceptedAnswer.text);
  }
});
