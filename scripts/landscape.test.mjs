import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const read = path => readFileSync(new URL('../'+path, import.meta.url));
const script = read('assets/calendar.js').toString();
const seasons = ['newyear','weekday','weekend','march25','easter','summer','autumn','oxiday','blackfriday','christmas'];

function simulate(id, phone, large) {
  const values = {};
  const el = {dataset:{},style:{setProperty:(key,value)=>values[key]=value}};
  const head = {append:link=>values.preload=link.href};
  const document = {head, documentElement:el,createElement:()=>({}),currentScript:{src:'https://localhost/assets/calendar.js'}};
  const matchMedia = query => ({matches:query.includes('portrait')?phone:large,addEventListener(){}});
  runInNewContext(script,{document,matchMedia,URL,URLSearchParams,location:{hostname:'localhost',search:'?promo='+id},window:{}});
  assert.equal(el.dataset.season,id);
  assert.equal(values['--scene'],'url("'+values.preload+'")');
  assert.match(values['--landmark'],/^-[0-9]+%$/);
  const height=values['--subject-height'];
  assert.ok(height>0 && height-parseFloat(values['--landmark'])/100<=1,id);
  return {file:new URL(values.preload).pathname.slice(1),ratio:values['--plate-ratio']};
}

test('Every campaign preloads the right engraving for portrait, desktop and high-density layouts',()=>{
  for (const id of seasons) {
    const art = id==='weekday'?'athens':id;
    for (const [size,phone,large] of [['phone',true,true],['wide',false,false],['large',false,true]]) {
      const {file,ratio} = simulate(id,phone,large);
      assert.equal(file,'assets/views/'+art+'-'+size+'.webp');
      const bytes=read(file);
      assert.equal(bytes.toString('ascii',8,16),'WEBPVP8 ',file);
      const width=bytes.readUInt16LE(26)&0x3fff;
      const height=bytes.readUInt16LE(28)&0x3fff;
      assert.ok(width >= {phone:1440,wide:2160,large:4320}[size],file);
      assert.equal(width / height,ratio,file);
      assert.equal(phone && id!=='autumn',width<height,file);
    }
  }
});

test('Interior pages reuse the Acropolis engraving in all three sizes',()=>{
  const pages=read('assets/pages.css').toString();
  for(const size of ['phone','wide','large']){
    assert.ok(pages.includes('views/newyear-'+size+'.webp'));
  }
  for(const name of ['pages','home','guide','tools','fees','checklist','onboard']){
    assert.doesNotMatch(read('assets/'+name+'.css').toString(),/seasons\//);
  }
});
