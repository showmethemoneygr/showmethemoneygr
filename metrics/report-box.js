// The public site can seal summaries. Only the owner has the private reporting file.
function encode(buffer){
 const data=new Uint8Array(buffer);
 let binary='';
 for(let i=0;i<data.length;i+=8192)binary+=String.fromCharCode(...data.subarray(i,i+8192));
 return btoa(binary);
}
const decode=text=>Uint8Array.from(atob(text),c=>c.charCodeAt(0));
const algorithm={name:'RSA-OAEP',hash:'SHA-256'};
export async function sealReport(summary,publicKey){
 const recipient=await crypto.subtle.importKey('jwk',publicKey,algorithm,false,['wrapKey']);
 const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},true,['encrypt']);
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(JSON.stringify(summary)));
 const wrapped=await crypto.subtle.wrapKey('raw',key,recipient,'RSA-OAEP');
 return {version:1,wrapped:encode(wrapped),iv:encode(iv),payload:encode(encrypted)};
}
export async function readReport(box,privateKey){
 const recipient=await crypto.subtle.importKey('jwk',privateKey,algorithm,false,['unwrapKey']);
 const key=await crypto.subtle.unwrapKey('raw',decode(box.wrapped),recipient,'RSA-OAEP','AES-GCM',false,['decrypt']);
 const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(box.iv)},key,decode(box.payload));
 return JSON.parse(new TextDecoder().decode(plain));
}
