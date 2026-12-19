import {DurableObject} from 'cloudflare:workers';
import {validBatch,record,attribution,campaignsDDL} from './events.mjs';
import {sealReport} from './report-box.js';
import recipient from './recipient.json';

const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex'};
const empty=status=>new Response(null,{status,headers});
export default {
 async fetch(req,env){
  const url=new URL(req.url);
  if(url.pathname==='/insights/bootstrap.js'&&req.method==='GET'){
   return new Response("import '/assets/measure.js?v=eff588b3391b';",{headers:{...headers,'Content-Type':'text/javascript; charset=utf-8'}});
  }
  if(url.pathname==='/insights/summary.json'&&req.method==='GET'){
   const service=env.VISITS.get(env.VISITS.idFromName('smtm'));
   return Response.json(await service.snapshot(),{headers});
  }
  if(url.pathname!=='/insights/events'||req.method!=='POST')return empty(404);
  if(req.headers.get('Origin')!==url.origin||req.headers.get('Content-Type')!=='application/json'||
     req.headers.get('Sec-GPC')==='1'||req.headers.get('DNT')==='1')return empty(403);
  if(!req.body||Number(req.headers.get('Content-Length'))>2048)return empty(413);
  let raw='',size=0;
  const decoder=new TextDecoder();
  for await(const chunk of req.body){
   if((size+=chunk.byteLength)>2048)return empty(413);
   raw+=decoder.decode(chunk,{stream:true});
  }
  let body;
  try{body=JSON.parse(raw+decoder.decode());}catch{return empty(400);}
  if(!validBatch(body))return empty(400);
  const service=env.VISITS.get(env.VISITS.idFromName('smtm'));
  await service.save({visit:body.visit,events:body.events,tags:body.tags});
  return empty(204);
 }
};

export class Visits extends DurableObject {
 constructor(ctx,env){
  super(ctx,env);
  this.db=ctx.storage.sql;
  this.db.exec('CREATE TABLE IF NOT EXISTS events(visit TEXT, event TEXT, t INTEGER DEFAULT(unixepoch()), PRIMARY KEY(visit,event))');
  this.db.exec('CREATE INDEX IF NOT EXISTS dates ON events(t)');
  this.db.exec(campaignsDDL);
  ctx.blockConcurrencyWhile(async()=>{
   if(await ctx.storage.getAlarm()===null)await ctx.storage.setAlarm(Date.now()+3600000);
  });
 }
 async alarm(){
  this.db.exec('DELETE FROM events WHERE t<=unixepoch()-7776000');
  this.db.exec('DELETE FROM campaigns WHERE t<=unixepoch()-7776000');
  await this.ctx.storage.setAlarm(Date.now()+3600000);
 }
 save(batch){
  this.ctx.storage.transactionSync(()=>record((q,...args)=>this.db.exec(q,...args),batch));
 }
 async snapshot(){
  if(!this.cached||this.next<Date.now()){
   this.next=Date.now()+900000;
   const query=(q,...args)=>this.db.exec(q,...args).toArray();
   const summary={created:new Date().toISOString(),periods:{}};
   for(const days of [7,30,90]){
    const since=Math.floor(Date.now()/1000)-days*86400;
    const rows=query(`SELECT e.event,count(*) visits,count(c.visit) clicks FROM events e
     LEFT JOIN events c ON e.visit=c.visit AND c.event='checkout' AND c.t>=?
     WHERE e.t>=? GROUP BY e.event ORDER BY visits DESC`,since,since);
    const daily=query("SELECT date(t,'unixepoch') day,count(*) visits FROM events WHERE event='visit' AND t>=? GROUP BY day ORDER BY day DESC",since);
    summary.periods[days]={rows,daily,campaigns:attribution(query,since),webhook:false};
   }
   // Coalesce concurrent requests and avoid running reports for every visitor.
   this.cached=sealReport(summary,recipient).catch(error=>{this.cached=null;throw error;});
  }
  return this.cached;
 }
}
