// National C38 custody protocol. No application secrets or raw-message signing.
export const D='xile-c38-production-custody/2';
export const scopes=Object.freeze(['player','political-npc','certifier']);
export const roles=Object.freeze(['election-auditor','key-custodian']);
export const endpoint='https://custody.invalid/v2/prove';
export const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
export const contest=x=>typeof x==='string'&&/^c38-ref-[a-zA-Z0-9_-]{1,54}$/.test(x);
export const validName=x=>typeof x==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/.test(x);
export const epoch=x=>Number.isSafeInteger(x)&&x>=0&&x<=253402271999999;
export const need=(ok,code)=>{if(!ok)throw new Error('custody:'+code);};
export const raw=x=>Uint8Array.from(x.match(/../g),p=>parseInt(p,16));
export const hex=x=>Array.from(new Uint8Array(x),v=>v.toString(16).padStart(2,'0')).join('');
export const bytes=x=>new TextEncoder().encode(JSON.stringify(x));
export const digest=async data=>hex(await crypto.subtle.digest('SHA-256',data));
export const binding=scope=>'XILE_CUSTODY_'+scope.toUpperCase().replaceAll('-','_');
export const service=scope=>'xile-private-c38-'+scope;
export function challengeBytes(scope,keyId,trustRoot,id,commitment,keyHash,nonce){
 need(scopes.includes(scope)&&validName(keyId)&&contest(id)&&[trustRoot,commitment,keyHash,nonce].every(hash),'challenge');
 return bytes([D,'key-possession','production',scope,keyId,trustRoot,id,commitment,keyHash,nonce]);
}
