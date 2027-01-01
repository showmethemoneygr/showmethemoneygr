// Run before publishing homepage assets, or use --check in CI.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

function refresh(name, pattern) {
  const file = new URL('../'+name, import.meta.url);
  const source = readFileSync(file, 'utf8');
  const updated = source.replace(pattern, (_,prefix,path) => {
    const bytes = readFileSync(new URL(path,file));
    const hash = createHash('sha256').update(bytes).digest('hex').slice(0,12);
    return prefix+path+'?v='+hash;
  });
  if (updated !== source) {
    if (process.argv.includes('--check')) throw Error('Run node scripts/version-home.mjs to refresh '+name);
    writeFileSync(file,updated);
  }
}

// Hash the lazy player before hashing its entry module in both pages.
refresh('assets/room-player.js', /(from ')(\.\/drive\.js)(?:\?v=[\da-f]+)?(?=')/g);
refresh('assets/vibe.js', /(import\(')(\.\/room-player\.js)(?:\?v=[\da-f]+)?(?=')/g);
const searchPages = ['index.html','xrimatistirio.html','letter.html','tools.html',
  'mathimata.html','course.html','ogkos-synallagon.html','trading-volume.html'];
for (const page of [...searchPages,'vibe.html','thankyou.html','photography.html','terms.html','privacy.html']) {
  refresh(page, /((?:href|src)=")(\.\/assets\/[\w-]+\.(?:js|css|mp4))(?:\?v=[\da-f]+)?(?=")/g);
}

// The error page uses root-relative links so that nested URLs work.
refresh('404.html', /((?:href|src)="\/)(assets\/[\w-]+\.(?:js|css))(?:\?v=[\da-f]+)?(?=")/g);

// Give link previews a fresh image URL whenever the shared artwork changes.
for (const page of searchPages) {
  refresh(page, /("https:\/\/showmethemoney\.gr\/)(og\.jpg|assets\/vault\.mp4)(?:\?v=[\da-f]+)?(?=")/g);
}
refresh('sitemap.xml', /(<video:content_loc>https:\/\/showmethemoney\.gr\/)(assets\/vault\.mp4)(?:\?v=[\da-f]+)?(?=<)/g);
