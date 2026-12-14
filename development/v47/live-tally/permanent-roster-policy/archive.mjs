// Explicit authorization of immutable NPC roster evidence without a date end.
// This proof does not authorize an election, export a signer, or extend role keys.
const FORMAT='xile-npc-source-archive-noexpiry/1',H=/^[0-9a-f]{64}$/,S=/^[0-9a-f]{128}$/,ID=/^c38-ref-[0-9a-f-]{36}$/,K=/^[A-Za-z0-9_-]{1,64}$/;
const fields=['format','sourceId','manifest','authorityPin','stationSealRoot','sourceSignerKeyId','stationPublicKey','sourceEvidenceVersion','sourceValidUntilUtcMs','issuedAtUtcMs','archiveKeyId','validUntilUtcMs'];
const own=(x,ks)=>Object.fromEntries(ks.map(k=>[k,x?.[k]]));
const fit=(r,v)=>typeof v==='string'&&r.test(v);
const epoch=n=>Number.isSafeInteger(n)&&n>=1767225600000&&n<=253402271999999;
const enc=new TextEncoder();
const raw=s=>Uint8Array.from(s.match(/../g),p=>parseInt(p,16));
const need=(ok,why)=>{if(!ok)throw Error('permanent-roster:'+why);};
const exact=(x,ks)=>x&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
export function signableRosterArchiveClaim(p){
 need(exact(p,fields)&&p.format===FORMAT&&fit(ID,p.sourceId)&&[p.manifest,p.authorityPin,p.stationSealRoot,p.stationPublicKey].every(v=>fit(H,v))&&
   fit(K,p.sourceSignerKeyId)&&fit(K,p.archiveKeyId)&&p.sourceSignerKeyId!==p.archiveKeyId&&
   Number.isSafeInteger(p.sourceEvidenceVersion)&&p.sourceEvidenceVersion>=1&&p.validUntilUtcMs===null&&
   epoch(p.issuedAtUtcMs)&&epoch(p.sourceValidUntilUtcMs)&&p.issuedAtUtcMs<p.sourceValidUntilUtcMs,'invalid-claim');
 return enc.encode(JSON.stringify([FORMAT,'approve-exact-existing-source-without-date-end',own(p,fields)]));
}
export async function verifyRosterArchiveRecord({record,expected,key,sourceActive,now=Date.now()}){
 need(sourceActive===true&&epoch(now)&&record?.claim&&fit(S,record.signature)&&
   key?.active===true&&key.revokedAtUtcMs===null&&fit(H,key.publicKey)&&key.id===record.claim.archiveKeyId&&
   epoch(key.notBeforeUtcMs)&&record.claim.issuedAtUtcMs>=key.notBeforeUtcMs&&now>=record.claim.issuedAtUtcMs,'revoked-or-untrusted');
 const p=record.claim, fields=['sourceId','manifest','authorityPin','stationSealRoot','sourceSignerKeyId','stationPublicKey','sourceEvidenceVersion','sourceValidUntilUtcMs'];
 need(expected&&fields.every(k=>Object.hasOwn(expected,k)&&p[k]===expected[k]),'changed-immutable-source');
 const signingInput=signableRosterArchiveClaim(p);
 const pub=await crypto.subtle.importKey('raw',raw(key.publicKey),'Ed25519',false,['verify']);
 need(await crypto.subtle.verify('Ed25519',pub,raw(record.signature),signingInput),'invalid-proof-signature');
 return Object.freeze({verified:true,validUntilUtcMs:null,...own(p,fields)});
}
