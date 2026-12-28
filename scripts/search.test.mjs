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
  for (const outline of ['mathimata.html', 'course.html']) {
    assert.ok(guide.includes('href="./'+outline+'"'));
  }
  for (const page of ['index.html','letter.html','tools.html']) {
    assert.ok(read(page).includes('href="./'+file+'"'), page);
  }
  assert.doesNotMatch(read('index.html'), /schema\.org\/OutOfStock/);
});

test('Course and guide previews use the current artwork and the right page URL', () => {
  for (const file of ['index.html','xrimatistirio.html','letter.html','tools.html','course.html','mathimata.html']) {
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

function entities(page) {
  return Array.from(page.matchAll(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/g), m => JSON.parse(m[1]));
}

test('Every sitemap entry is reachable through public links without JavaScript', () => {
  const seen = new Set([origin]);
  for (const url of seen) {
    const html = read(url.slice(origin.length) || 'index.html');
    assert.ok(entities(html).length, url);
    for (const [, href] of html.matchAll(/<a\s[^>]*?href="(\.\/[^"]*)"/g)) {
      const target = new URL(href,url);
      if (locations.includes(target.href)) seen.add(target.href);
    }
  }
  assert.deepEqual(seen,new Set(locations));
});

test('Greek and English course pages have reciprocal language links and match the actual modules', () => {
  const home = read('index.html');
  const curriculum = entities(home)[0]['@graph'].find(item => item['@type']==='Course');
  assert.deepEqual(curriculum.offers.map(offer=>offer.name),['Free','Core','Elite','Standard Access','Full Access']);
  for (const [lang,outline,lesson] of [
    ['el','mathimata.html','ogkos-synallagon.html'], ['en','course.html','trading-volume.html']
  ]) {
    for (const [file,el,en] of [[outline,'mathimata.html','course.html'],[lesson,'ogkos-synallagon.html','trading-volume.html']]) {
      const page = read(file);
      assert.ok(page.includes('<html lang="'+lang+'">'));
      for (const [code,alternate] of Object.entries({el,en,'x-default':el})) {
        assert.ok(page.includes('hreflang="'+code+'" href="'+origin+alternate+'"'));
      }
    }
    assert.ok(home.includes('href="./'+outline+'"'));
    const page = read(outline);
    assert.ok(page.includes('href="./'+lesson+'"'));
    const course = entities(page)[0].mainEntity;
    assert.equal(course['@id'],curriculum['@id']);
    const panel = home.split('id="lessons-'+lang+'"')[1].split('</details>')[0];
    const names = [...panel.matchAll(/class="face front">[\s\S]*?<h4>(.*?)<\/h4>/g)].map(m=>m[1].replaceAll('&amp;','&'));
    assert.equal(names.length,8);
    assert.deepEqual(course.hasPart.map(part=>part.name),names);
    for (const [index,part] of course.hasPart.entries()) {
      assert.equal(part.url,origin+outline+'#module-'+(index+1));
      assert.ok(page.includes('id="module-'+(index+1)+'"'));
    }
  }
});

test('The public watch pages describe the actual preview, chapter links and subtitles', () => {
  for (const file of ['ogkos-synallagon.html','trading-volume.html']) {
    const page = read(file);
    const video = entities(page)[0];
    assert.equal(video['@type'],'VideoObject');
    assert.equal(video.mainEntityOfPage,origin+file);
    assert.equal(video.name,page.match(/<h1[^>]*>(.*?)<\/h1>/)[1]);
    assert.equal(video.contentUrl,origin+page.match(/<video [^>]*src="\.\/([^"]+)"/)[1]);
    assert.equal(video.thumbnailUrl,origin+page.match(/poster="\.\/([^"]+)"/)[1]);
    assert.equal(video.isAccessibleForFree,true);
    for (const lang of video.subtitleLanguage) {
      assert.ok(page.includes('srclang="'+lang+'" src="./assets/vault-'+lang+'.vtt"'));
      assert.match(read('assets/vault-'+lang+'.vtt'),/^WEBVTT/);
    }
    for (const [index,clip] of video.hasPart.entries()) {
      assert.equal(clip.url,origin+file+'?t='+clip.startOffset);
      assert.ok(page.includes('href="?t='+clip.startOffset+'"'));
      assert.ok(page.includes('</span>'+clip.name+'</a>'));
      assert.equal(clip.endOffset,video.hasPart[index+1]?.startOffset ?? 131);
    }
  }
});

test('The video sitemap matches the Greek watch page and its source file', () => {
  const video = entities(read('ogkos-synallagon.html'))[0];
  const entry = read('sitemap.xml').split('<url>').find(row=>row.includes('<video:video>'));
  assert.ok(entry.includes('<loc>'+video.mainEntityOfPage+'</loc>'));
  for (const [key,value] of Object.entries({
    title:video.name, description:video.description, thumbnail_loc:video.thumbnailUrl,
    content_loc:video.contentUrl, publication_date:video.uploadDate, duration:131
  })) {
    assert.ok(entry.includes('<video:'+key+'>'+value+'</video:'+key+'>'), key);
  }
});

test('Course comparisons show regular and promotional fees from the matching homepage plan', () => {
  const home = read('index.html');
  for (const [lang, file] of [['el','mathimata.html'], ['en','course.html']]) {
    const html = read(file);
    const course = entities(html)[0].mainEntity;
    assert.equal(course.url, origin+file);
    assert.equal(course.inLanguage, 'el');
    assert.ok(course.hasCourseInstance.courseMode.includes('online'));
    assert.ok(course.hasCourseInstance.courseMode.includes('asynchronous'));
    assert.equal(course.hasCourseInstance.instructor['@id'], course.author['@id']);
    const watch = lang==='el' ? 'ogkos-synallagon.html' : 'trading-volume.html';
    assert.equal(course.video['@id'], entities(read(watch))[0]['@id']);
    const rows = [...html.matchAll(/<tr><th scope="row"><a href="\.\/#(\w+)-(\w+)".*?<td>€(\d+)<\/td><td>€(\d+)<\/td>/g)];
    assert.deepEqual(rows.map(row=>row[1]).sort(),['core','elite','full','standard']);
    for (const [,plan,locale,regular,sale] of rows) {
      assert.equal(locale,lang);
      const block = home.split('id="plan-'+plan+'-'+lang+'"')[1].split('</ul>')[0];
      assert.equal(block.match(/data-was="\w+">€(\d+)/)[1], regular);
      assert.equal(block.match(/data-price="\w+">€(\d+)/)[1], sale);
    }
  }
});
