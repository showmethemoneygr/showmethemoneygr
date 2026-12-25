import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = file => readFileSync(new URL('../'+file, import.meta.url), 'utf8');
const origin = 'https://showmethemoney.gr/';
const locations = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);

test('Sitemap entries are canonical, indexable pages with distinct titles and descriptions', () => {
  assert.ok(locations.includes(origin));
  const titles = new Set(), descriptions = new Set();
  for (const url of locations) {
    assert.ok(url.startsWith(origin));
    const page = read(url.slice(origin.length) || 'index.html');
    assert.ok(page.includes('<link rel="canonical" href="'+url+'">'));
    assert.doesNotMatch(page, /<meta name="robots"[^>]*noindex/i);
    const title = page.match(/<title>([^<]+)<\/title>/)?.[1];
    const description = page.match(/<meta name="description" content="([^"]+)"/)?.[1];
    assert.ok(title && description, url);
    titles.add(title);
    descriptions.add(description);
  }
  assert.equal(titles.size,locations.length);
  assert.equal(descriptions.size,locations.length);
});

test('The public Greek investing guide and its sources are available before scripts run', () => {
  const file = 'xrimatistirio.html';
  const guide = read(file);
  const article = JSON.parse(guide.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
  assert.equal(article.mainEntityOfPage,origin+file);
  assert.ok(locations.includes(article.mainEntityOfPage));
  assert.equal(article.headline,guide.match(/<h1>([^<]+)<\/h1>/)[1]);
  assert.match(guide, /<h2>Πώς μπορώ να βγάλω χρήματα από μετοχές;/);
  assert.ok(guide.includes('https://athens.euronext.com/el/node/960864'));
  assert.ok(guide.includes('href="./#curriculum-el"'));
  for (const page of ['index.html','letter.html','tools.html']) {
    assert.ok(read(page).includes('href="./'+file+'"'), page);
  }
  assert.doesNotMatch(read('index.html'), /schema\.org\/OutOfStock/);
});

test('Course and guide previews use the current artwork and the right page URL', () => {
  for (const file of ['index.html','xrimatistirio.html']) {
    const page = read(file);
    const meta = key => page.match(new RegExp('<meta (?:name|property)="'+key+'" content="([^"]+)"'))?.[1];
    assert.equal(meta('og:url'),origin+(file==='index.html' ? '' : file));
    assert.match(meta('og:image'), /^https:\/\/showmethemoney\.gr\/og\.jpg\?v=[a-f0-9]{12}$/);
    assert.equal(meta('twitter:card'),'summary_large_image');
    for (const field of ['title','description','image','image:alt']) {
      assert.ok(meta('og:'+field));
      assert.equal(meta('twitter:'+field),meta('og:'+field));
    }
    if (file==='index.html') {
      const [modules, lessons] = page.match(/class="mods-meta">(\d+) modules, (\d+) lessons/).slice(1);
      assert.ok(meta('og:description').includes(lessons+' μαθήματα σε '+modules+' ενότητες'));
    }
  }
});
