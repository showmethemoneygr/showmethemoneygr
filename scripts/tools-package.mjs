// Offline only. Provide a private file path, never an access code on the command line.
import {existsSync,readFileSync,writeFileSync,mkdirSync,renameSync,realpathSync} from 'node:fs';
import {resolve,dirname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {memberKey,parsePackage,seal} from '../assets/tool-lock.js';

const root=fileURLToPath(new URL('../',import.meta.url));
const file=root+'assets/tools.pack';
const source=root+'.tools-src/';
const files=['views.html','checklist.js','screener.js','dividends.js'];
const [action,codePath,nextPath]=process.argv.slice(2);
if(!['create','unpack','pack','rotate'].includes(action)||!codePath||action==='rotate'&&!nextPath)
  throw Error('Use create|unpack|pack|rotate <private-code-file> [new-code-file]');
for(const path of [codePath,nextPath].filter(Boolean)){
  if((realpathSync(dirname(resolve(path)))+sep).startsWith(root))throw Error('Use a path outside the site');
}

function issue(path) {
  // Twenty characters drawn from a 32-symbol alphabet. Use four easy-to-copy groups.
  const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const code=Array.from(crypto.getRandomValues(new Uint8Array(20)),n=>alphabet[n%32]).join('').match(/.{5}/g).join('-');
  writeFileSync(path,code+'\n',{flag:'wx',mode:0o600});
  return code;
}
function readSources(){
  return Object.fromEntries(files.map(name=>[name,readFileSync(source+name,'utf8')]));
}
async function publish(data,code,salt) {
  const bytes=await seal(data,code,salt);
  const pkg=parsePackage(bytes);
  const copy=await pkg.open(await memberKey(code,pkg.salt));
  if(JSON.stringify(copy)!==JSON.stringify(data))throw Error('Tools verification failed');
  writeFileSync(file+'.new',bytes);
  renameSync(file+'.new',file);
}
if(action==='create'){
  if(existsSync(file))throw Error('Already created. Use pack or rotate.');
  await publish(readSources(),issue(codePath));
}else{
  const pkg=parsePackage(new Uint8Array(readFileSync(file)));
  const code=readFileSync(codePath,'utf8');
  const original=await pkg.open(await memberKey(code,pkg.salt));
  if(action==='unpack'){
    mkdirSync(source,{mode:0o700});
    for(const name of files)writeFileSync(source+name,original[name],{mode:0o600,flag:'wx'});
  }
  if(action==='pack')await publish(readSources(),code,pkg.salt);
  if(action==='rotate')await publish(original,issue(nextPath));
}
