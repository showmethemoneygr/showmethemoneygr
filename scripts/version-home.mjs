// Run before publishing homepage assets, or use --check in CI.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const page = new URL('../index.html', import.meta.url);
const html = readFileSync(page, 'utf8');
const versions = new Map();
const updated = html.replace(/(href|src)="(\.\/assets\/[\w-]+\.(?:js|css|mp4))(?:\?v=[\da-f]+)?"/g, (_,attr,path) => {
  if (!versions.has(path)) {
    const bytes = readFileSync(new URL(path,page));
    versions.set(path,createHash('sha256').update(bytes).digest('hex').slice(0,12));
  }
  return attr+'="'+path+'?v='+versions.get(path)+'"';
});
if (updated !== html) {
  if (process.argv.includes('--check')) throw Error('Run node scripts/version-home.mjs to refresh homepage asset versions');
  writeFileSync(page,updated);
}
