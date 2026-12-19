import {createServer} from 'node:http';
import {createHash,createHmac,timingSafeEqual} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {mkdirSync,readFileSync,statSync,createReadStream} from 'node:fs';
import {homedir} from 'node:os';
import {fileURLToPath} from 'node:url';

const {PORT=8899,SMTM_ADMIN_TOKEN:token,LEMON_WEBHOOK_SECRET:secret,
 SMTM_DIR:dir=homedir()+'/.local/share/smtm',SITE_ORIGIN:origin='http://127.0.0.1:'+PORT}=process.env;
if(!token||token.length<32) throw Error('Set a strong SMTM_ADMIN_TOKEN (32+ characters)');
process.umask(0o077);
mkdirSync(dir,{recursive:true,mode:0o700});
const db=new DatabaseSync(dir+'/metrics.sqlite');
db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS events(visit TEXT,event TEXT,t INTEGER DEFAULT(unixepoch()),PRIMARY KEY(visit,event)); CREATE INDEX IF NOT EXISTS dates ON events(t); CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY,visit TEXT,t INTEGER DEFAULT(unixepoch()))');
function prune(){
 for(const table of ['events','orders'])db.exec('DELETE FROM '+table+' WHERE t < unixepoch()-7776000');
}
prune();
setInterval(prune,3600000).unref();
const insert=db.prepare('INSERT OR IGNORE INTO events(visit,event) VALUES (?,?)');
const allowed=new Set(('visit checkout language.switch eligibility module.goal graph.wage graph.budget graph.future lock.compare action.hero action.final action.nav action.map film.play film.end film.error').split(' '));
for(const [type,labels] of Object.entries({
 page:'index tools thankyou letter privacy terms 404',source:'direct search social video email other',
 device:'mobile desktop',language:'el en',season:'christmas newyear march25 easter summer autumn oxiday blackfriday weekend weekday',
 section:'top truth agitate alternatives curriculum anestis reviews pricing faq final',
 map:'1 2 3 4 5',module:'1 2 3 4 5 6 7 8',chapter:'0 24 170',watched:'25 50 75 90',
 plan:'free core elite standard full',link:'free core elite oto-standard oto-full free-final',
 faq:'advice risk support personal access cancel lock plans',concern:'time budget fear youtube free',seconds:'15 60 180 300'
})) for(const label of labels.split(' '))allowed.add(type+'.'+label);
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(v);
const hash=s=>createHash('sha256').update(s).digest();
const equal=(a,b)=>timingSafeEqual(hash(a),hash(b));
const root=fileURLToPath(new URL('../',import.meta.url));
const mime={pack:'application/octet-stream',gif:'image/gif',json:'application/json',html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',svg:'image/svg+xml',jpg:'image/jpeg',png:'image/png',webp:'image/webp',ttf:'font/ttf',woff2:'font/woff2',mp4:'video/mp4',txt:'text/plain',xml:'application/xml'};
db.exec('CREATE TABLE IF NOT EXISTS screener(isin TEXT PRIMARY KEY, settings TEXT NOT NULL)');
function publishedSettings(){
 const settings=JSON.parse(readFileSync(root+'assets/screener-settings.json'));
 for(const row of db.prepare('SELECT * FROM screener').all())settings[row.isin]=JSON.parse(row.settings);
 return JSON.stringify(settings);
}
function site(req,res,path){
 if(path==='/assets/screener-settings.json'){
  res.setHeader('Content-Type',mime.json);
  return res.end(publishedSettings());
 }
 if(path==='/')path='/index.html';
 if(!/^\/(?:(?:assets\/(?:fonts\/|seasons\/|issuers\/)?)?[\w-]+\.(?:html|css|js|svg|jpg|png|gif|webp|ttf|woff2|mp4)|assets\/tools\.pack|assets\/(?:dividends|screener)\.json|robots\.txt|sitemap\.xml)$/.test(path))return res.writeHead(404).end();
 const file=root+path, size=statSync(file,{throwIfNoEntry:false})?.size;
 if(!size)return res.writeHead(404).end();
 const ext=path.split('.').pop();
 res.setHeader('Content-Type',mime[ext]);
 if(ext==='html')return res.end(readFileSync(file,'utf8').replace('</body>','<script defer src="/assets/measure.js"></script></body>'));
 res.setHeader('Cache-Control',ext==='pack'?'no-cache':'public,max-age=900');
 res.setHeader('Accept-Ranges','bytes');
 const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range);
 const start=range?+range[1]:0,end=range?.[2]?Math.min(size-1,+range[2]):size-1;
 if(start>end)return res.writeHead(416,{'Content-Range':'bytes */'+size}).end();
 if(range){res.statusCode=206;res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size)}
 res.setHeader('Content-Length',end-start+1);
 const stream=createReadStream(file,{start,end});
 res.on('close',()=>stream.destroy());
 stream.on('error',()=>res.destroy()).pipe(res);
}
function report(days){
 const since=Math.floor(Date.now()/1000)-days*86400;
 const rows=db.prepare("SELECT event,count(*) visits,count(c.visit) clicks,count(p.visit) paid FROM events e LEFT JOIN (SELECT visit FROM events WHERE event='checkout' AND t>=?) c USING(visit) LEFT JOIN (SELECT DISTINCT visit FROM orders WHERE t>=?) p USING(visit) WHERE e.t>=? GROUP BY event ORDER BY visits DESC,event").all(since,since,since);
 const daily=db.prepare("SELECT date(t,'unixepoch') day,count(*) visits FROM events WHERE event='visit' AND t>=? GROUP BY day ORDER BY day DESC").all(since);
 return {rows,daily,webhook:!!secret,orders:db.prepare('SELECT count(*) n FROM orders WHERE t>=?').get(since).n};
}
createServer(async(req,res)=>{
 const send=(status,value='')=>res.writeHead(status).end(value);
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Cache-Control','no-store');
 try{
  const url=new URL(req.url,'http://localhost'),path=url.pathname;
  if(!path.startsWith('/insights/'))return site(req,res,path);
  res.setHeader('X-Frame-Options','DENY');
  if(path==='/insights/') {
   res.setHeader('Content-Type',mime.html);
   return send(200,readFileSync(root+'metrics/panel.html'));
  }
  if(path==='/insights/editor.html'||path==='/insights/editor.js'){
   res.setHeader('Content-Type',path.endsWith('.js')?mime.js:mime.html);
   return send(200,readFileSync(root+'metrics/'+path.split('/').pop()));
  }
  if(path==='/insights/screener'){
   if(!equal(req.headers.authorization||'','Bearer '+token))return send(401);
   res.setHeader('Content-Type',mime.json);
   if(req.method==='GET')return send(200,publishedSettings());
   if(req.method!=='PUT')return send(405);
   if(req.headers.origin!==origin||req.headers['content-type']!=='application/json')return send(403);
   const chunks=[];let size=0;
   for await(const chunk of req){
    if((size+=chunk.length)>8192)return send(413);
    chunks.push(chunk);
   }
   const {isin,el,en,exclude,hidden}=JSON.parse(Buffer.concat(chunks));
   const {stocks}=JSON.parse(readFileSync(root+'assets/screener.json'));
   if(!Object.values(stocks).some(s=>s.isin===isin) || typeof hidden!=='boolean' ||
     ![el,en].every(text=>typeof text==='string'&&text.length<=500) ||
     !Array.isArray(exclude)||exclude.length>3||exclude.some(x=>!['growth','smaller','caution'].includes(x)))return send(400);
   db.prepare('INSERT OR REPLACE INTO screener VALUES (?,?)').run(isin,JSON.stringify({el,en,exclude,hidden}));
   return send(200,publishedSettings());
  }
  if(path==='/insights/report'){
   if(!equal(req.headers.authorization||'','Bearer '+token))return send(401);
   res.setHeader('Content-Type','application/json');
   const days=Number(url.searchParams.get('days'));
   return send(200,JSON.stringify(report([7,30,90].includes(days)?days:30)));
  }
  const webhook=path==='/insights/lemon';
  if(req.method!=='POST'||(!webhook&&path!=='/insights/events'))return send(404);
  if(!webhook&&(req.headers.origin!==origin||req.headers['content-type']!=='application/json'))return send(403);
  const parts=[];let length=0;
  for await(const chunk of req){
   if((length+=chunk.length)>(webhook?131072:2048))return send(413);
   parts.push(chunk);
  }
  const raw=Buffer.concat(parts);
  if(webhook&&(!secret||!equal(req.headers['x-signature']||'',createHmac('sha256',secret).update(raw).digest('hex'))))return send(401);
  const body=JSON.parse(raw);
  if(webhook){
   const {meta,data}=body,visit=meta?.custom_data?.visit;
   if(meta?.event_name==='order_created'&&!meta.test_mode&&data?.type==='orders'&&data.attributes?.test_mode===false&&data.attributes.status==='paid'&&uuid(visit)&&/^\d+$/.test(data.id)){
    db.prepare("INSERT OR IGNORE INTO orders(id,visit) SELECT ?,visit FROM events WHERE visit=? AND event='checkout'").run(hash(String(data.id)).toString('hex'),visit);
   }
  }else{
   const {visit,events}=body;
   if(!uuid(visit)||!Array.isArray(events)||!events.length||events.length>48||events.some(e=>!allowed.has(e)))return send(400);
   db.exec('BEGIN');
   try{for(const event of events)insert.run(visit,event);db.exec('COMMIT')}
   catch(err){db.exec('ROLLBACK');throw err}
  }
  send(204);
 }catch(error){send(error instanceof SyntaxError||error instanceof TypeError?400:500)}
}).listen(Number(PORT),'127.0.0.1');
