const allowed=new Set(('visit checkout language.switch eligibility module.goal graph.wage graph.budget graph.future lock.compare action.hero action.final action.nav action.map film.play film.end film.error').split(' '));
for(const [type,labels] of Object.entries({
 discord:'register login join channel',tool:'calculator checklist dividends screener',access:'prompt unlocked',
 page:'index tools thankyou letter privacy terms 404',source:'direct search social video email other',
 device:'mobile desktop',language:'el en',season:'christmas newyear march25 easter summer autumn oxiday blackfriday weekend weekday',
 section:'top truth agitate alternatives curriculum anestis reviews pricing faq final',
 map:'1 2 3 4 5',module:'1 2 3 4 5 6 7 8',chapter:'0 24 170',watched:'25 50 75 90',
 plan:'free core elite standard full',link:'free core elite oto-standard oto-full free-final',
 faq:'advice risk support personal access cancel lock plans discord',concern:'time budget fear youtube free',seconds:'15 60 180 300'
})) for(const label of labels.split(' '))allowed.add(type+'.'+label);
export const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(v);

const keys=['source','medium','campaign','content','term'];
const label=/^[\p{L}\p{M}0-9 _-]{1,60}$/u;
export function validBatch(body) {
 if(!body || !uuid(body.visit) || !Array.isArray(body.events) || !body.events.length ||
    body.events.length>48 || body.events.some(event=>!allowed.has(event)))return false;
 const tags=body.tags;
 return tags===undefined || (tags && typeof tags==='object' && !Array.isArray(tags) &&
    Object.keys(tags).every(k=>keys.includes(k) && typeof tags[k]==='string' && label.test(tags[k]) && !/\d{7}/.test(tags[k])));
}

export const campaignsDDL='CREATE TABLE IF NOT EXISTS campaigns(visit TEXT PRIMARY KEY, source TEXT, medium TEXT, campaign TEXT, content TEXT, term TEXT, t INTEGER DEFAULT(unixepoch()))';
export function record(run,{visit,events,tags}){
 if(tags && Object.keys(tags).length)run('INSERT OR IGNORE INTO campaigns(visit,source,medium,campaign,content,term) VALUES (?,?,?,?,?,?)',visit,...keys.map(k=>tags[k]||''));
 for(const event of events)run('INSERT OR IGNORE INTO events(visit,event) VALUES (?,?)',visit,event);
}
export function attribution(query,since) {
 return query(`SELECT source,medium,campaign,content,term,count(*) visits,
   sum(pricing) pricing,sum(checkout) clicks,sum(discord) discord
   FROM campaigns JOIN (
     SELECT visit,max(event='section.pricing') pricing,max(event='checkout') checkout,max(event='discord.join') discord
     FROM events WHERE t>=? GROUP BY visit
   ) USING (visit) WHERE t>=?
   GROUP BY source,medium,campaign,content,term ORDER BY visits DESC,clicks DESC LIMIT 100`,since,since);
}
