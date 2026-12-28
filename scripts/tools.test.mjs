import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {seal,parsePackage,memberKey} from '../assets/tool-lock.js';

const files=name=>readFileSync(new URL('../'+name,import.meta.url));
test('Tools uses the same bilingual navigation and menu order as the homepage',()=>{
  const [home,tools]=['index.html','tools.html'].map(name=>files(name).toString());
  for(const page of [home,tools]){
    assert.match(page,/href="\.\/assets\/nav\.css\?v=/);
    assert.match(page,/src="\.\/assets\/vibe\.js\?v=/);
  }
  for(const lang of ['el','en']){
    const menu=page=>page.split('id="nav-'+lang+'"')[1].split('</nav>')[0];
    const expected=menu(home).replaceAll('href="#','href="./#');
    assert.equal(menu(tools).replace(' aria-current="page"',''),expected);
    assert.match(menu(tools),/aria-current="page" href="\.\/tools\.html"/);
  }
});

test('The catalogue offers all tools without embedding any private controls',()=>{
  const page=files('tools.html').toString();
  for(const slug of ['calculator','checklist','dividends','screener']){
    assert.ok(page.includes('class="tool-entry" href="#'+slug+'"'));
    assert.ok(!page.includes('id="'+slug+'-view"'));
  }
  assert.doesNotMatch(page,/id="(?:fees|trade|xa-note|screener-app|dividend-app)"/);
  assert.doesNotThrow(()=>parsePackage(files('assets/tools.pack')));
  for(const path of ['index','letter','privacy','terms','thankyou','404','tools']){
    const footers=files(path+'.html').toString().match(/<nav class="foot-links">[\s\S]*?<\/nav>/g);
    assert.equal(footers?.length,2,path);
    for (const row of footers) {
      assert.equal((row.match(/tools\.html/g)||[]).length,1,path);
      assert.match(row,/tools\.html">(Tools|Εργαλεία)<\/a>/);
    }
  }
});

test('The same device key unlocks ordinary updates, but never a rotated or damaged package',async()=>{
  const example={demo:'sample only'};
  const code=crypto.randomUUID();
  const archive=parsePackage(await seal(example,code));
  const key=await memberKey(code.replaceAll('-',' ').toUpperCase(),archive.salt);
  assert.equal(key.extractable,false);
  assert.deepEqual(key.usages,['decrypt']);
  assert.deepEqual(await archive.open(key),example);
  const update=await seal({demo:'updated'},code,archive.salt);
  assert.equal((await parsePackage(update).open(key)).demo,'updated');
  const rotated=parsePackage(await seal(example,crypto.randomUUID()));
  assert.notEqual(rotated.id,archive.id);
  await assert.rejects(rotated.open(key));
  await assert.rejects(archive.open(await memberKey('incorrect',archive.salt)));
  update[update.length-1]^=1;
  await assert.rejects(parsePackage(update).open(key));
});
