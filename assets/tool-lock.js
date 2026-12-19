// Shared by the offline publisher and the static site. Only the derived,
// non-exportable decryption key is remembered on a member's device.
const encode = value => new TextEncoder().encode(value);
const header = encode('SMTM1');
const random = n => crypto.getRandomValues(new Uint8Array(n));

export function normalize(code) {
  return code.trim().toUpperCase().replace(/[\s–—-]/g,'');
}

export async function memberKey(code,salt,publishing=false) {
  const input = await crypto.subtle.importKey('raw',encode(normalize(code)),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},input,
    {name:'AES-GCM',length:256},false,publishing?['encrypt','decrypt']:['decrypt']);
}

export async function seal(content,code,salt=random(16)) {
  const iv=random(12);
  const key=await memberKey(code,salt,true);
  const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:header},key,encode(JSON.stringify(content)));
  const bytes=new Uint8Array(33+encrypted.byteLength);
  bytes.set(header);
  bytes.set(salt,5);
  bytes.set(iv,21);
  bytes.set(new Uint8Array(encrypted),33);
  return bytes;
}

export function parsePackage(bytes) {
  if(bytes.length<49||!header.every((b,i)=>bytes[i]===b))throw Error('Unexpected tools file');
  const salt=bytes.slice(5,21);
  return {
    salt,
    id:Array.from(salt).join('-'),
    async open(key) {
      const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(21,33),additionalData:header},key,bytes.slice(33));
      return JSON.parse(new TextDecoder().decode(plain));
    }
  };
}
