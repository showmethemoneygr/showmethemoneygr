import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {randomUUID,createHmac} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {fileURLToPath} from 'node:url';

test('private reporting and signed attribution',async t=>{
 const dir=mkdtempSync(tmpdir()+'/smtm-');
 const port=18000+Math.floor(Math.random()*26000);
 const origin='http://127.0.0.1:'+port;
 const token=randomUUID(),secret=randomUUID(),visit=randomUUID();
 const service=spawn(process.execPath,[fileURLToPath(new URL('./server.mjs',import.meta.url))],{
  env:{...process.env,SMTM_DIR:dir,SMTM_ADMIN_TOKEN:token,LEMON_WEBHOOK_SECRET:secret,PORT:String(port),SITE_ORIGIN:origin}
 });
 // Windows holds the temporary SQLite files until the server has exited.
 const stopped=new Promise(resolve=>service.once('close',resolve));
 t.after(async()=>{service.kill();await stopped;rmSync(dir,{recursive:true,force:true})});
 const api=origin+'/insights/';
 for(let i=0;i<60;i++){
  try{if((await fetch(api)).ok)break}catch{}
  await delay(50);
 }
 assert.equal(service.exitCode,null);
 assert.equal((await fetch(api+'report')).status,401);
 assert.equal((await fetch(origin+'/metrics.sqlite')).status,404);
 assert.match(await (await fetch(origin)).text(),/measure\.js/);
 assert.equal((await fetch(origin+'/assets/fonts/serif-display.ttf')).headers.get('content-type'),'font/ttf');
 const pack=await fetch(origin+'/assets/tools.pack');
 assert.equal(pack.headers.get('content-type'),'application/octet-stream');
 assert.equal(pack.headers.get('cache-control'),'no-cache');
 assert.equal((await fetch(origin+'/.tools-src/views.html')).status,404);
 const snapshot=await (await fetch(origin+'/assets/screener.json')).json();
 const stock=Object.values(snapshot.stocks)[0];
 assert.equal((await fetch(origin+'/assets/issuers/'+stock.logo)).status,200);
 assert.equal((await fetch(api+'editor.html')).status,200);
 assert.equal((await fetch(api+'screener')).status,401);
 const settings={isin:stock.isin,el:'δοκιμή',en:'Test',hidden:false,exclude:['growth']};
 const update=(data,key=token,source=origin)=>fetch(api+'screener',{method:'PUT',
  headers:{Authorization:'Bearer '+key,Origin:source,'Content-Type':'application/json'},body:JSON.stringify(data)});
 assert.equal((await update(settings,'wrong')).status,401);
 assert.equal((await update(settings,token,'https://example.org')).status,403);
 assert.equal((await update({...settings,exclude:['fake']})).status,400);
 assert.equal((await update({...settings,isin:'invalid'})).status,400);
 assert.equal((await update({...settings,en:'A'.repeat(501)})).status,400);
 assert.equal((await update(settings)).status,200);
 const published=await (await fetch(origin+'/assets/screener-settings.json')).json();
 assert.equal(published[stock.isin].el,settings.el);
 assert.deepEqual(published[stock.isin].exclude,['growth']);
 assert.equal((await fetch(api+'screener',{headers:{Authorization:'Bearer '+token}})).status,200);
 const stats=async()=> (await fetch(api+'report',{headers:{Authorization:'Bearer '+token}})).json();
 const send=(events,source=origin,tags)=>fetch(api+'events',{method:'POST',headers:{Origin:source,'Content-Type':'application/json'},body:JSON.stringify({visit,events,tags})});
 assert.equal((await send(['visit'],'https://example.org')).status,403);
 assert.equal((await send(['paid'])).status,400);
 for(const tags of [{email:'example'},{term:'test@example.com'},{content:'0123456789'},{campaign:'a'.repeat(61)}])
  assert.equal((await send(['visit'],origin,tags)).status,400);
 const tags={source:'instagram',medium:'reel',campaign:'Μετοχές ΧΑ',content:'intro',term:'athens'};
 assert.equal((await send(['visit','map.3','checkout','checkout'],origin,tags)).status,204);
 assert.equal((await send(['visit','discord.join','section.pricing'],origin,{source:'other'})).status,204);
 assert.deepEqual((await stats()).campaigns,[{...tags,visits:1,pricing:1,clicks:1,discord:1}]);
 const order={meta:{event_name:'order_created',custom_data:{visit}},data:{id:'123',type:'orders',attributes:{status:'paid',test_mode:true}}};
 function notify(key=secret){
  const body=JSON.stringify(order);
  return fetch(api+'lemon',{method:'POST',body,headers:{'X-Signature':createHmac('sha256',key).update(body).digest('hex')}});
 }
 assert.equal((await notify('wrong')).status,401);
 await notify();
 assert.equal((await stats()).orders,0);
 order.data.attributes.test_mode=false;
 order.meta.custom_data.visit=randomUUID();
 await notify();
 assert.equal((await stats()).orders,0);
 order.meta.custom_data.visit=visit;
 await notify();await notify();
 const report=await stats();
 assert.equal(report.orders,1);
 assert.deepEqual(report.rows.find(r=>r.event==='map.3'),{event:'map.3',visits:1,clicks:1,paid:1});
 assert.ok(!JSON.stringify(report).includes(visit));
});
