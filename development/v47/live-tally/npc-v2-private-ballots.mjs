// Server-only encrypted index bitmap. No CID/vote pairs or publication routes.
const F='xile-npc-ordinal-ballot/1', HASH=/^[a-f0-9]{64}$/, ID=/^[A-Za-z0-9_-]{1,64}$/;
const n=(v,l,h)=>Number.isSafeInteger(v)&&v>=l&&v<=h;
const test=(r,x)=>typeof x==='string'&&r.test(x);
const need=(ok,e)=>{if(!ok)throw Error('npc-private-ballots:'+e);};
const e=new TextEncoder();
const hex=x=>Array.from(new Uint8Array(x),b=>b.toString(16).padStart(2,'0')).join('');
const unhex=s=>Uint8Array.from(s.match(/../g),x=>parseInt(x,16));
function context(receipt,count){
 const r=receipt,c=r?.counts;
 need(r?.source==='political-npc'&&test(ID,r.electionId)&&n(r.part,0,1999)
  &&[r.registry,r.commitment,r.ballotRoot].every(x=>test(HASH,x))&&n(count,1,50_000)
  &&n(c?.registered,0,count)&&n(c?.yes,0,c.registered)&&n(c?.no,0,c.registered-c.yes)&&c.invalid===0&&c.blank===0,'bad-receipt');
 return e.encode(JSON.stringify([F,r.electionId,r.source,r.part,r.registry,r.commitment,r.ballotRoot,count,c.registered,c.yes,c.no]));
}
function reconcile(packed,count,c){
 need(packed instanceof Uint8Array&&packed.byteLength===Math.ceil(count/4),'bad-bitmap-length');
 const seen=[0,0,0,0];
 for(let offset=0;offset<packed.length*4;offset++){
  const code=(packed[offset>>2]>>>((offset&3)*2))&3;
  if(offset>=count)need(code===0,'nonzero-padding');
  else seen[code]++;
 }
 need(seen[1]+seen[2]+seen[3]===c.registered&&seen[2]===c.yes&&seen[3]===c.no,'bitmap-count-mismatch');
}
export function newNpcV2PrivateBallotVault({key,keyId}={}){
 need(key?.type==='secret'&&key.extractable===false&&key.algorithm?.name==='AES-GCM'&&key.algorithm?.length===256
  &&key.usages?.includes('encrypt')&&key.usages?.includes('decrypt')&&test(ID,keyId),'dedicated-nonextractable-vault-required');
 async function seal({receipt,count,packed}){
  const aad=context(receipt,count);
  reconcile(packed,count,receipt.counts);
  const copy=Uint8Array.from(packed),nonce=crypto.getRandomValues(new Uint8Array(12));
  const [sha,cipher]=await Promise.all([crypto.subtle.digest('SHA-256',aad),
   crypto.subtle.encrypt({name:'AES-GCM',iv:nonce,additionalData:aad,tagLength:128},key,copy)]);
  copy.fill(0);
  return Object.freeze({format:F,keyId,first:receipt.part*50_000+1,count,contextDigest:hex(sha),nonce:hex(nonce),cipher:hex(cipher)});
 }
 async function open({receipt,count,archive}){
  const aad=context(receipt,count);
  need(archive?.format===F&&archive.keyId===keyId&&archive.count===count&&archive.first===receipt.part*50_000+1
    &&archive.contextDigest===hex(await crypto.subtle.digest('SHA-256',aad))&&test(/^[a-f0-9]{24}$/,archive.nonce)
    &&typeof archive.cipher==='string'&&archive.cipher.length===2*(Math.ceil(count/4)+16)&&/^[a-f0-9]+$/.test(archive.cipher),'invalid-archive-metadata');
  const bits=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:unhex(archive.nonce),additionalData:aad,tagLength:128},key,unhex(archive.cipher)));
  reconcile(bits,count,receipt.counts);
  return bits;
 }
 return Object.freeze({seal,open});
}
