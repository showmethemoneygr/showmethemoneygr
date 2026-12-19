import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sealReport,readReport} from './report-box.js';
import {readFileSync} from 'node:fs';

test('public reporting key never includes private fields',async()=>{
 const key=JSON.parse(readFileSync(new URL('recipient.json',import.meta.url)));
 assert.deepEqual(key.key_ops,['wrapKey']);
 assert.equal(key.d,undefined);
 assert.equal(Buffer.from(key.n,'base64url').length,384);
 assert.ok((await sealReport({periods:{}},key)).payload);
});

test('owner can open sealed summaries without sending a secret to the site',async()=>{
 const {subtle}=crypto;
 const keys=await subtle.generateKey({name:'RSA-OAEP',hash:'SHA-256',modulusLength:2048,
   publicExponent:new Uint8Array([1,0,1])},true,['wrapKey','unwrapKey']);
 const data={periods:{30:{campaigns:[{campaign:'Athens',visits:8}]}}};
 const box=await sealReport(data,await subtle.exportKey('jwk',keys.publicKey));
 const privateFile=await subtle.exportKey('jwk',keys.privateKey);
 assert.deepEqual(Object.keys(box).sort(),['iv','payload','version','wrapped']);
 assert.deepEqual(await readReport(box,privateFile),data);
 const altered={...box,payload:box.payload.slice(4)};
 await assert.rejects(readReport(altered,privateFile));
});
